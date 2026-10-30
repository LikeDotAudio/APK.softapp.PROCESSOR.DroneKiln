# Architecture — PROCESSOR.DroneKiln

← [Wiki home](../README.md)

## Using it

Open `index.html` — from the APK.audio launcher (`display.json`, id `DroneKiln`, group
`Generators` › `Audio Signal & Drone Generator`), from disk, or from any static server. Load a
sound (pick, drop, or **Use the demo phrase**), set **Stretch** (2×–128×), **Window**
(0.03–2.0 s) and **Smear**, press play. Serve it over `localhost` or https to get the
AudioWorklet path; plain http elsewhere uses the ScriptProcessor fallback.

## How it works — one file, `index.html` (1552 lines)

| Stage | Code | What it does |
|---|---|---|
| Decode | `loadFile` (line 1018) | `decodeAudioData` on the dropped file; the demo is a 7 s Dm9 figure rendered in an `OfflineAudioContext` (line 1052). |
| Stretch | `FFT` (line 552), `Stretcher` (line 578) | Paulstretch overlap-add: each grain windowed with `(1−x²)^1.25` (line 601), FFT'd, magnitudes kept, phases scattered by Smear, inverse-FFT'd, overlapped by half a window. `setWindow` rounds to a power of two in 256…65 536 samples (line 593). Source loops; up to two channels. |
| Play | `kilnModule` (line 877), `start` (line 938), `makeScriptNode` (line 929) | The stretcher runs in an `AudioWorkletNode` named `drone-kiln`, built from the same source; the fallback is a 4096-frame ScriptProcessor. |
| Limit | line 852 | `DynamicsCompressor` at −2 dB, 20:1, before the destination. |
| Assay | `startAssay` (line 1257), `meter` (line 1360) | Peak, RMS, crest, spectral centroid and flatness, stereo correlation, tempo and key (Krumhansl–Schmuckler, line 1199) for source and drone, each with a verdict chip; waveform, spectrogram, pitch-class profile. |
| Record | `toggleRec` (line 1103) | Only where `window.claude.use("downloads")` exists (line 1089): `MediaRecorder` on the limiter output, stops at 15.4 MB (`MAX_BYTES`, line 1087), saves `drone-<stretch>x.<ext>`. |

Nothing goes over the network except the Google Fonts stylesheet.
