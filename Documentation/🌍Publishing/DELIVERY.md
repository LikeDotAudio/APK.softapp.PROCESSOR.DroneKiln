# Delivery — PROCESSOR.DroneKiln

← [Wiki home](../README.md)

- **Built:** nothing to build — `index.html` and `display.json` ship as committed.
- **The bench:** the repo is a submodule at `PODS/POD.THIN/Softapps/PROCESSOR/PROCESSOR.DroneKiln`.
  The whole `PODS/POD.THIN/Softapps` tree is copied into the **web-static** image
  (`PODS/POD.THIN/WEB.Frontend-Assets/Docker/Dockerfile`, served at `/APK:Softapps/…`);
  Storage-Portal (:8080) proxies `/APK:Softapps/` to it. After an edit:
  `up-stack.sh WEB.Frontend-Assets`. `PODS/POD.THIN/OS/system/project-apps.json` also lists it.
- **The public site:** a push of the APK.audio monorepo runs its `.github/workflows/ci.yml`,
  which FTPS-uploads the Softapps tree through `PODS/POD.THIN/WEB.Frontend-Assets/.apk.scripts/deploy.py`.
  The kiln lands at https://apk.audio/APK:Softapps/PROCESSOR/PROCESSOR.DroneKiln/index.html
  (`.md` files are left out by `deploy_excludes.py`).
- **Tests:** none. The monorepo smoke result is in
  [SMOKE](../%F0%9F%A7%A9Manual%20and%20Artifacts/SMOKE.md).

## Not automated

- No CI in this repo, no test of the stretcher or the assay.
- The claude.ai artifact copy (where **Record take** works) is published by hand; it is not
  updated from this repo.
