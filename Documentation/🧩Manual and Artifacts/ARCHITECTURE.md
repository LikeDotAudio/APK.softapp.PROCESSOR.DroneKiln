# Architecture — PROCESSOR.DroneKiln

← [Wiki home](../README.md)

## Using it

Open `index.html` — from the APK.audio launcher (`display.json`, id `DroneKiln`, group
`Generators` › `Audio Signal & Drone Generator`), from disk, or from any static server. Load a
sound (pick, drop, or **Use the demo phrase**), set **Stretch** (2×–128×), **Window**
(0.03–2.0 s) and **Smear**, press play. Serve it over `localhost` or https to get the
AudioWorklet path; plain http elsewhere uses the ScriptProcessor fallback.

## How it works — `index.html` (the page) and `kiln-dsp.js` (the numeric core)

| Stage | Code | What it does |
|---|---|---|
| Decode | `loadFile` (`js/kiln-page.js`) | `decodeAudioData` on the dropped file; the demo is a 7 s figure (`DEMO_NOTES` in `kiln-dsp.js`, labelled Dm9 after its first chord; it assays as C major) rendered in an `OfflineAudioContext`. |
| Stretch | `FFT`, `Stretcher` (`kiln-dsp.js`) | Paulstretch overlap-add: each grain windowed with `(1−x²)^1.25`, FFT'd, magnitudes kept, phases scattered by Smear, inverse-FFT'd, overlapped by half a window. `setWindow` rounds to a power of two in 256…65 536 samples. Source loops; up to two channels. |
| Play | `kilnModule`, `start`, `makeScriptNode` (`js/kiln-page.js`) | The stretcher runs in an `AudioWorkletNode` named `drone-kiln`, built with `toString()` from the very `FFT`/`Stretcher` that `kiln-dsp.js` gives the page; the fallback is a 4096-frame ScriptProcessor. |
| Limit | `js/kiln-page.js` line 219 | `DynamicsCompressor` at −2 dB, 20:1, before the destination. |
| Assay | `startAssay`, `meter` (`js/kiln-page.js`); `keyOf`, `tempoOf`, `pcOfHz` (`kiln-dsp.js`) | Peak, RMS, crest, spectral centroid and flatness, stereo correlation, tempo and key (Krumhansl–Schmuckler) for source and drone, each with a verdict chip; waveform, spectrogram, pitch-class profile. |
| Record | `toggleRec` (`js/kiln-page.js` line 471) | Only where `window.claude.use("downloads")` exists (line 457): `MediaRecorder` on the limiter output, stops at 15.4 MB (`MAX_BYTES`, line 455), saves `drone-<stretch>x.<ext>`. |

Nothing goes over the network except the Google Fonts stylesheet and, inside APK:OS, the suite palette `/FrontEnd/shared/apk-palette.css` (its `--accent` family becomes the kiln's `--rose`; elsewhere it 404s and the kiln keeps its own rose).

`kiln-dsp.js` is a classic script, not an ES module, so the page still opens from disk; it sets `window.KilnDSP` and, under node, `module.exports`. `npm test` (`tests/dsp.test.mjs`) runs it headless: FFT round trip, a sinusoid in its bin, window rounding 256–65 536, the Stretcher's output, pitch classes, key on the demo phrase, tempo.
