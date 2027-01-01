# Hecate Code — desktop shell

Electron wrapper around the web app (`../web`) and the JS core (`../core`).

```bash
cd app/desktop
npm install          # (npm ci in CI)
npm start            # run from the repository layout
npm run pack:win     # also pack:linux, pack:mac: stages web/ + core/ into ./stage, then packages ./stage into ./dist
```

* Windows: the 0.1.0 package launched on Windows 11; the Electron 45 build passed CI but has not been launched by hand (unsigned; SmartScreen may warn).
* Linux / macOS: built by the CI workflow (`.github/workflows/desktop.yml`); **the author has not run these builds on those systems**, so treat them as unverified until you confirm. macOS builds are unsigned and un-notarised (right-click → Open, or remove the quarantine flag). On Linux you may need `chmod +x HecateCode` or `--no-sandbox`.
* The window loads local files only and grants camera permission to the page for the scan feature.
