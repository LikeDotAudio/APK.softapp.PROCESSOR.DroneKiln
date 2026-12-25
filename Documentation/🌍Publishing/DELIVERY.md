# Delivery — PROCESSOR.DroneKiln

← [Wiki home](../README.md)

- **Built:** nothing to build — `index.html`, `style.css`, `js/`, `kiln-dsp.js`, `kiln-table.js` and `display.json` ship as committed.
- **The bench:** the repo is a submodule at `PODS/POD.THIN/Softapps/PROCESSOR/PROCESSOR.DroneKiln`.
  The whole `PODS/POD.THIN/Softapps` tree is copied into the **web-static** image
  (`PODS/POD.THIN/WEB.Frontend-Assets/Docker/Dockerfile`, served at `/APK:Softapps/…`);
  Storage-Portal (:8080) proxies `/APK:Softapps/` to it. After an edit:
  `up-stack.sh WEB.Frontend-Assets`. `PODS/POD.THIN/OS/system/project-apps.json` also lists it.
- **The public site:** `.apk.scripts/deploy_all.py` (root `.apk.deploy.ini`, site apk.audio)
  uploads the Softapps tree through `.apk.scripts/deploy.py`.
  The kiln lands at https://apk.audio/APK:Softapps/PROCESSOR/PROCESSOR.DroneKiln/index.html
  (`.md` files are left out by `deploy_excludes.py`).
- **Tested:** `npm test` (`node --test tests/*.test.mjs`, no install) — 10 headless tests of the numeric core and table. Run by hand before pushing. The monorepo smoke result is in
  [SMOKE](../%F0%9F%A7%A9Manual%20and%20Artifacts/SMOKE.md).

## Not automated

- No CI in this repo (house rule: checks run by hand); `npm test` covers the stretcher and the assay math, not the page.
- The claude.ai artifact copy (where **Record take** works) is published by hand; it is not
  updated from this repo. Since 2026-10-30 the page needs `kiln-dsp.js` beside it: publish it as a supporting file (or inline it) with the next artifact copy.

## Delivered from the 2026-10-30 audit

- **Numeric core extracted, with headless tests** — `FFT`, `Stretcher`, the Krumhansl–Schmuckler profiles and `keyOf`, `tempoOf`, `pcOfHz` and the demo phrase's notes moved from the inline script to `kiln-dsp.js` (a classic script, so `index.html` still runs from disk; `window.KilnDSP` in the page, `module.exports` under node). The AudioWorklet is still built from those same functions by `kilnModule`. `tests/dsp.test.mjs` (`npm test`): FFT round trip at 256/2048/65 536, a sinusoid in its bin, window rounding and clamping 256–65 536, finite non-silent Stretcher output on both channels, pitch classes, the demo phrase's key from a headless render (C major — the phrase is labelled "Dm9" after its first chord, its notes are the white-key collection), C-major profile and silence, 120 BPM tempo. Verified: `npm test` 8/8; the inline script passes `node --check`.
- **Unused display topic removed** — `display.json` no longer declares `topic: APK.audio/Gui/Display/DroneKiln`; the page has no MQTT client. The OS launcher does not need the field.
- **Brand accent from the suite palette** — `index.html` links W09's `/FrontEnd/shared/apk-palette.css` before its own style; `--rose`, `--rose-soft`, `--rose-wash` are now `var(--accent / --accent-hover / --accent-tint, <own rose>)`, so inside APK:OS the kiln wears the brand accent and from disk or another host it keeps its own. The kiln's other tokens stay local (they win by order). Part of the APK:OS Softapps tile (Generators › Audio Signal & Drone Generator).

## Delivered 2026-11-11 – 2026-11-12

From this repository's own commits (the commit message is the record):

- vendor: apk-contracts web bundle refreshed from contracts/generated/web (report.ts: LogLine + ProblemRecord, System/Problems family) (`0f5e9e6`)
- vendor/apk-softapp: re-vendored — every problem card is reported through the SDK (ROAD-3695 step 2) (`942b419`)
- vendor: apk-contracts web bundle refreshed from contracts/generated/web (five report codes, ROAD-3695; unit-gate, ROAD-3684) (`6c430ff`)
- re-vendor apk-contracts web bundle: contracts 2.4.0 retires APK.audio/Tests/{suite} (ROAD-3729) (`488d33c`)
- wiki: lanes, README and smoke result refreshed (wiki.py + smoke.py) (`71e690e`)
- docs(smoke): pass — results in the wiki (`829fc5c`)
- vendor: apk-contracts re-vendored (contracts gained the youtube_audio problem codes, root f013ba68a) (`b4efa99`)
- vendor/apk-contracts: refresh to contracts/generated/web after ROAD-3759 (contracts split; CHAT_TOPIC origin note) (`1dfc265`)
- ROAD-3765: DroneKiln index.html split into style.css and js/kiln-page.js (`6545a34`)
- vendor: apk-softapp / apk-table re-joined from their parts (one GENERATED banner line; ROAD-3762) (`904b502`)

## Releases
- **Released `2.0.0`, tag `v2.0.0`** (2026-11-01, ROAD-3452, the owner's V2) — no SDK pin; every manifest says 2.0.0; GitHub release `v2.0.0`.
