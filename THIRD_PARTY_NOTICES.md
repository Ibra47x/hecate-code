# Third-party notices

Hecate Code itself is MIT licensed ([LICENSE](LICENSE)). It bundles or depends on the following.

## Bundled in the repository (`app/web/vendor/`, `viewer/`)

| component | version | licence | where | licence text |
|---|---|---|---|---|
| three.js (`three.module.js`, `three.core.js`, `RoomEnvironment.js`) | r187 | MIT, © 2010-2026 three.js authors | `app/web/vendor/`, `viewer/` | [licenses/three.js-MIT.txt](licenses/three.js-MIT.txt); each file also carries its SPDX header |
| OpenCV.js (`opencv.js`, WebAssembly build of OpenCV) | 5.0.0 | Apache License 2.0 | `app/web/vendor/opencv.js` | [licenses/OpenCV-Apache-2.0.txt](licenses/OpenCV-Apache-2.0.txt) |

These files are unmodified copies of the upstream builds. If you redistribute Hecate Code, keep the files in `licenses/` with it.

## Used when building the desktop apps (not stored in the repository)

* **Electron** (MIT, © Electron contributors; includes Chromium and other components under their own licences). Electron's own `LICENSE` and `LICENSES.chromium.html` are included in every packaged build.
* `@electron/packager` (BSD-2-Clause), used only at build time.

## Python dependencies (installed by `pip install -r requirements.txt`, not redistributed here)

| package | licence |
|---|---|
| numpy | BSD-3-Clause |
| scipy | BSD-3-Clause |
| pillow | MIT-CMU (HPND) |
| opencv-python-headless | MIT (wrapper) and Apache-2.0 (OpenCV), with further third-party components listed in the wheel |
| reedsolo | MIT / public-domain style (see the package) |
| z3-solver | MIT |

## Proof tooling

Lean 4 (Apache-2.0) is needed only to check `formal/StackCode.lean`; it is not distributed here.

## Ideas, not code

Plane partitions, MacMahon's formula, lozenge tilings, enumerative coding, Reed–Solomon codes, the Hungarian algorithm and SHA-256 are standard published mathematics and standards. The vesica piscis and flower-of-life patterns are traditional geometry. See [NOVELTY.md](NOVELTY.md) and [PRIOR_ART.md](PRIOR_ART.md) for related work.

If a notice is missing or wrong, please open an issue.
