# 🔍 Architecture audit — PROCESSOR.DroneKiln (2026-10-30)

Audited against the APK.audio multi-repo architecture standard: coupling, boundaries, duplication, contracts.
← [Audits](INDEX.md) · Improvements: [🛣Roadmap/IMPROVEMENTS.md](../%F0%9F%9B%A3Roadmap/IMPROVEMENTS.md)

## Bounded context
Browser Paulstretch drone generator and source/drone spectral assay: one self-contained `index.html` (~1,550 lines: HTML, CSS, one script with its own FFT, Stretcher, AudioWorklet and assay) plus `display.json`. All read.

## Context map
| Talks to | How (topic / endpoint / file / import) | Relationship |
|---|---|---|
| APK:OS Launch Pad (WEB.OsApi walker, WEB.Frontend-Assets snapshot) | `display.json` manifest | Published Language (manifest) — Conformist |
| WEB.Frontend-Assets (web-static image) | the whole Softapps tree is `COPY`d into the image by the parent | Customer–Supplier (by design: Softapps are baked into one image) |
| Google Fonts | `<link>` to fonts.googleapis.com | Conformist (external CDN) |
| claude.ai artifact runtime | `window.claude.use("downloads")`, feature-detected | Optional host capability |

**Remediated 2026-10-30:** every improvement delivered — see [🌍Publishing/DELIVERY.md](../%F0%9F%8C%8DPublishing/DELIVERY.md#delivered-from-the-2026-10-30-audit).

## Scorecard
| Category | Score (0–3) | Finding |
|---|---|---|
| Coupling & Cohesion | 3 | No imports, no sibling paths, no bus; runs from disk. Inside APK:OS it optionally reads the suite palette. |
| Boundary Integrity | 3 | Browser APIs (Web Audio, MediaRecorder) are used directly but feature-detected; the numeric core (`kiln-dsp.js`) touches none of them. |
| Duplication Control | 2 | Its own FFT: there is still no shared JS DSP module in the suite to reuse (a cross-suite gap, not a copy). The accent now comes from the shared palette. |
| Testing & Contracts | 3 | `npm test`: 8 headless tests of the FFT, the stretcher and the assay math. Smoke still checks HTTP 200 only. |
| Change management | 3 | `display.json` declares only what exists. |
Score key: 3 meets the standard · 2 minor gaps · 1 significant gaps · 0 absent / violated.

## Findings
1. GOOD — self-contained: no build, no dependencies, no server; the worklet is built from the same `FFT`/`Stretcher` source as the fallback path and the tests, so there is one implementation of the DSP.
2. GOOD — the host capability is optional and detected: `index.html` checks `window.claude.use` before showing Record.
3. GOOD — the numeric core is tested headless (`tests/dsp.test.mjs`).
