# PROCESSOR.DroneKiln

> 🔥 **Drone Kiln** — a browser Paulstretch: it stretches a sound 2× to 128× into a drone, and measures the source and the drone with the same code so you can see what the stretch did.

---

## 🧩 Architectural Role
* **Family**: Soft App (`kind: web`, `class: execution`)
* **Category**: `PROCESSOR` — audio processing / transformation
* **Launcher group**: `Generators` › `Audio Signal & Drone Generator`
* **Pipeline Stage**: process — takes one audio sample in, plays (and optionally records) a stretched drone out

---

## ⚙️ Repository Overview
Two files and no build: `index.html` (HTML, CSS and the UI script) and `kiln-dsp.js` (the FFT, the stretcher and the assay math — a classic script, so the page still opens from disk), plus `display.json`, the launcher manifest. No dependencies, no server. It is a standalone Git repository mounted as a submodule at `PODS/POD.THIN/Softapps/PROCESSOR/PROCESSOR.DroneKiln`.

What the page does, all in the browser:
- **Load**: pick or drop one audio file (anything `decodeAudioData` reads — WAV, MP3, M4A, FLAC, OGG), or press **Use the demo phrase** for a 7-second Dm9 figure rendered in an `OfflineAudioContext`.
- **Stretch** (`Stretcher`): Paulstretch overlap-add. Each grain is windowed with the Paulstretch bell `(1−x²)^1.25`, FFT'd, its magnitudes kept and its phases scattered (fully random at Smear = 1, partly at lower settings), inverse-FFT'd and overlapped by half a window. Window size is 0.03 s – 2.0 s (rounded to a power of two between 256 and 65 536 samples); stretch is 2× – 128×; the source loops. Up to two channels.
- **Play**: the stretcher runs in an `AudioWorklet` built from the same `FFT`/`Stretcher` source; where AudioWorklet is unavailable (plain http off localhost) it falls back to a `ScriptProcessor`. Output goes through a gain and a brick-wall `DynamicsCompressor` limiter (−2 dB, 20:1).
- **Assay**: the source is measured once on load and the drone live while it plays, with the same 2048-point Hann FFT path — peak, RMS, crest factor, spectral centroid, spectral flatness, stereo correlation, tempo and key (Krumhansl–Schmuckler profiles) — and each row gets a verdict chip (held / flattened / brighter / darker / noisier / widened / dissolved / drifted). A waveform, spectrogram and pitch-class profile are drawn alongside.
- **Record take**: appears only inside the claude.ai artifact runtime (gated on `window.claude.use("downloads")`); records the limiter output with `MediaRecorder` and saves `drone-<stretch>x.<ext>`, stopping itself at ~15.4 MB. Opened from disk, everything else works and the button stays hidden.

---

## 🚀 Usage & Integration
* **Run**: open `index.html` in a browser (from disk works; serve it over `localhost` or https to get the AudioWorklet path).
* **Web Portal Entry**: `display.json` → `APK:Softapps/PROCESSOR/PROCESSOR.DroneKiln/index.html` (id `DroneKiln`, autostart off)
* **Declared channels**: none — the page has no MQTT client and publishes nothing, so `display.json` declares no `dataChannels`.
* **Network**: the Google Fonts stylesheet, and inside APK:OS the suite palette (`/FrontEnd/shared/apk-palette.css`, for the brand accent); audio is never uploaded.
* **Tests**: `npm test` — headless `node:test` of `kiln-dsp.js` (FFT round trip, window rounding, stretcher output, key, tempo).
* **Remote Repository**: `https://github.com/LikeDotAudio/APK.softapp.PROCESSOR.DroneKiln.git`

---

## 🏛 Philosophy
The principles the code follows, and where it shows them:

- **Measure both ends the same way.** Source and drone pass through the same analysis code, so the two assay columns differ only by the kiln. — `index.html` (header comment; `startAssay`, `meter`)
- **One kiln, not two.** The AudioWorklet module is generated from the very `FFT` and `Stretcher` source the page uses (`kiln-dsp.js`), rather than a second copy. — `index.html` (`kilnModule`)
- **Keep going on an error.** No AudioWorklet → fall back to a ScriptProcessor rather than make no sound; an undecodable file gets a plain message and the previous sound stays loaded; a failed save says why (declined, too large, other). — `index.html` (`kilnModule` comment, `loadFile`, `toggleRec`)
- **The audio never leaves the page.** Every transform is local; no upload path exists. — `index.html` (header `MUST NOT`)
- **No machinery.** No build, no framework. — `index.html`, `kiln-dsp.js`
- **Where it does not hold:** the record button exists only inside the claude.ai artifact runtime.

Each principle with its line numbers: [PRINCIPLES](Documentation/%F0%9F%8F%9BPhilosophy/PRINCIPLES.md). How it works: [ARCHITECTURE](Documentation/%F0%9F%A7%A9Manual%20and%20Artifacts/ARCHITECTURE.md). How it ships: [DELIVERY](Documentation/%F0%9F%8C%8DPublishing/DELIVERY.md). The wiki home: [Documentation/README.md](Documentation/README.md).

<!-- wiki:smoke -->
**Smoke test** — ✅ PASS 3/3 since 2026-11-12 00:40 EST — [results](Documentation/%F0%9F%A7%A9Manual%20and%20Artifacts/SMOKE.md)
<!-- /wiki:smoke -->

## Documentation

- [Manual](Documentation/🧩Manual%20and%20Artifacts/MANUAL.md)
- [Contracts](Documentation/🤝Standards%20and%20Protocols/CONTRACTS.md)
- [Character](Documentation/🏛Philosophy/CHARACTER.md)
- [Development ideas](Documentation/💡Notes%20and%20Ideas/DEVELOPMENT-IDEAS.md)
