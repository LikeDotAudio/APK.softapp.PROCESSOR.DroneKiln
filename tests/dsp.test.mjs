// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

// The kiln's numeric core, headless: the same kiln-dsp.js index.html loads.
const { FFT, Stretcher, keyOf, tempoOf, pcOfHz, DEMO_NOTES } = createRequire(import.meta.url)('../kiln-dsp.js');

/** A deterministic noise source, so a failure reproduces. */
function rng(seed = 1) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
}

/** What decodeAudioData hands the Stretcher, without Web Audio. */
const audioBuffer = (channels) => ({ numberOfChannels: channels.length, length: channels[0].length, getChannelData: (c) => channels[c] });

test('FFT forward then inverse gives the signal back', () => {
  for (const n of [256, 2048, 65536]) {
    const r = rng(n);
    const x = Float64Array.from({ length: n }, r);
    const re = Float64Array.from(x), im = new Float64Array(n);
    const fft = new FFT(n);
    fft.transform(re, im);
    fft.transform(im, re); // the swap trick the Stretcher uses: real part of the inverse lands in re
    let worst = 0;
    for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(re[i] / n - x[i]));
    assert.ok(worst < 1e-9, `n=${n}: worst error ${worst}`);
  }
});

test('FFT puts a sinusoid in its own bin', () => {
  const n = 1024, k = 37;
  const re = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * k * i) / n)), im = new Float64Array(n);
  new FFT(n).transform(re, im);
  const mag = (b) => Math.hypot(re[b], im[b]);
  assert.ok(Math.abs(mag(k) - n / 2) < 1e-6);
  assert.ok(mag(k + 3) < 1e-6);
});

test('the window is a power of two between 256 and 65 536 samples', () => {
  const s = new Stretcher(48000, audioBuffer([new Float32Array(48000)]));
  const at = (sec) => (s.setWindow(sec), s.N);
  assert.equal(at(0.25), 16384); // 12 000 samples → 2^round(13.55) = 2^14
  assert.equal(at(0.03), 1024); // 1 440 → 2^round(10.49)
  assert.equal(at(2.0), 65536); // 96 000 clamps to 65 536
  assert.equal(at(0.0001), 256); // 4.8 clamps to 256
  assert.equal(at(1e6), 65536);
  for (const sec of [0.03, 0.1, 0.5, 1, 2]) {
    const n = at(sec);
    assert.equal(n & (n - 1), 0, `${sec} s → ${n} is a power of two`);
    assert.ok(n >= 256 && n <= 65536);
    assert.equal(s.actualWindow(), n / 48000);
  }
});

test('the Stretcher pulls finite, non-silent audio of the length asked, both channels', () => {
  const sr = 8000, r = rng(7);
  const L = Float32Array.from({ length: sr }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / sr) + 0.05 * r());
  const s = new Stretcher(sr, audioBuffer([L, L]));
  s.setWindow(0.1);
  s.stretch = 8;
  const outs = [new Float32Array(4096), new Float32Array(4096)];
  s.pull(outs, 4096);
  for (const o of outs) {
    assert.ok(o.every(Number.isFinite));
    assert.ok(o.reduce((e, v) => e + v * v, 0) > 1e-3, 'energy');
  }
  assert.ok(s.pos > 0 && s.pos < sr, 'the read head moved through the source, slower than real time');
  assert.ok(s.pos < 4096 / 4, 'at 8× it has read about an eighth of what it wrote');
});

test('pitch classes: A440 is A, out-of-range frequencies are none', () => {
  assert.equal(pcOfHz(440), 9);
  assert.equal(pcOfHz(261.63), 0);
  assert.equal(pcOfHz(40), -1);
  assert.equal(pcOfHz(3000), -1);
});

test('the demo phrase reads as the key its notes are in (C major: the white-key collection under Dm9 → Cmaj7 → F)', () => {
  // Render the demo phrase headlessly (triangle fundamental approximated by sine, two overtones,
  // the page's envelope), then take the chroma exactly as the source assay does: 2048-point Hann
  // frames, half overlap, magnitude summed per pitch class.
  const sr = 22050, dur = 7, len = sr * dur;
  const x = new Float64Array(len);
  for (const [f0, t0, d] of DEMO_NOTES) {
    for (let h = 1; h <= 3; h++) {
      const f = f0 * h * (1 + (h - 1) * 0.0015), amp = 0.34 / (h * h);
      const a = Math.floor(t0 * sr), b = Math.min(len, Math.floor((t0 + d) * sr));
      for (let i = a; i < b; i++) {
        const t = (i - a) / sr;
        const env = t < 0.012 ? (amp * t) / 0.012 : amp * Math.pow(0.0007 / amp, (t - 0.012) / (d - 0.012));
        x[i] += env * Math.sin(2 * Math.PI * f * t);
      }
    }
  }
  const N = 2048, half = N / 2, fft = new FFT(N), re = new Float64Array(N), im = new Float64Array(N);
  const chroma = new Float64Array(12);
  for (let off = 0; off + N <= len; off += half) {
    for (let i = 0; i < N; i++) { re[i] = x[off + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
    fft.transform(re, im);
    for (let k = 1; k < half; k++) { const pc = pcOfHz((k * sr) / N); if (pc >= 0) chroma[pc] += Math.hypot(re[k], im[k]); }
  }
  // The phrase is labelled "D minor 9" after its first chord, but its eleven notes (D A F C E,
  // C G E B, F C) are all white keys, weighted to C: Krumhansl–Schmuckler answers C major, and the
  // headless render agrees with the note list itself.
  const key = keyOf(chroma);
  assert.equal(key.name, 'C major');
  assert.ok(key.conf > 0.5, `confidence ${key.conf}`);
  const fromNotes = new Array(12).fill(0);
  for (const [f, , d] of DEMO_NOTES) fromNotes[pcOfHz(f)] += d;
  assert.equal(keyOf(fromNotes).name, key.name);
});

test('key templates: a C major profile is C major, silence is no key', () => {
  const cMajor = [5, 0, 3, 0, 4, 3, 0, 5, 0, 3, 0, 1];
  assert.equal(keyOf(cMajor).name, 'C major');
  assert.equal(keyOf(new Array(12).fill(0)), null);
});

test('tempo: an onset every half second is 120 BPM', () => {
  const frameRate = 50, n = 600;
  const flux = Float32Array.from({ length: n }, (_, i) => (i % 25 === 0 ? 1 : 0));
  const t = tempoOf(flux, frameRate);
  assert.ok(Math.abs(t.bpm - 120) < 1, `${t.bpm}`);
  assert.equal(tempoOf(new Float32Array(10), frameRate), null);
});
