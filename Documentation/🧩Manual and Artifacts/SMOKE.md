# Smoke test — PROCESSOR.DroneKiln

Is `PROCESSOR.DroneKiln` deployed? Written by `.apk.scripts/smoke.py` from the module's own shape; what each check means is in that script's header.

← [Wiki home](../README.md)

**❌ FAIL** — 2/3 checks, since 2026-11-12 00:16 EST

| Check | Target | Result | Detail |
|---|---|---|---|
| pushed | [APK.softapp.PROCESSOR.DroneKiln](https://github.com/LikeDotAudio/APK.softapp.PROCESSOR.DroneKiln.git) | ❌ | 1 commit(s) not pushed |
| web | [index.html](https://apk.audio/APK%3ASoftapps/PROCESSOR/PROCESSOR.DroneKiln/index.html) | ✅ | HTTP 200 |
| app | `OS/Drone Kiln` → `PODS/POD.THIN/Softapps/PROCESSOR/PROCESSOR.DroneKiln/index.html` | ✅ | present |

Re-run: `python3 .apk.scripts/smoke.py PODS/POD.THIN/Softapps/PROCESSOR/PROCESSOR.DroneKiln`

<!-- smoke:sig 80b6e4db632c since 2026-11-12 00:16 EST -->
