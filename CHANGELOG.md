# Changelog

## Unreleased (0.1.1)

Fixes from two outside audits of 0.1.0, a security update for the desktop build, and new README GIFs. Codes printed by 0.1.0 still scan.

### Code format
* **Rosetta rim sized to the stack count.** At n=8 there are more piles than 72 bits can hold, so 6.6% of n=8 numbers lost their top bit on the rim. The rim now has 73 ticks at n=8 and stays at 72 for n≤7. Readers fall back to the 72-tick rim, so smudged n=8 codes from 0.1.0 can still be rescued by it. *(SPEC §6; Lean `stacks8_need_73_ticks`.)*
* **Hexagon vertex 0 is pinned by angle**, so the JS and Python tools agree on the anchor frame at every n. Before, JS read n=5 and n=6 codes made by Python rotated by 60°. *(SPEC §4.)*

### Decoders and core
* `rank` (Python and JS, plain and symmetric) rejects stacks that are not plane partitions instead of returning a wrong number.
* Renderers check `0 ≤ N < count(n)` with a real error, not an `assert` that `python -O` strips.
* Python `decode_image_robust` returns a clean first read at once instead of six retries (about 6.5 minutes) when only the shells stay locked, as with a wrong passphrase. A missing file raises `FileNotFoundError`, and `_load` accepts `os.PathLike`.
* The JS core is marked as ES modules, so the tests run on Node 18 and 20 as well as 22.

### Web app
* Scanning an n=5, 6 or 8 code shows its number and message and clears the 7×7×7 stack instead of leaving the previous pile behind.
* Scan tries a passphrase exactly as typed before splitting on commas, so `a, b` or a leading space opens what Create made.
* Uploaded photos and SVG previews release their object URLs.
* Dropdowns use the app's dark style with a gold arrow. In Safari and other WebKit browsers they showed as light boxes with unreadable light text.
* The offline cache is versioned, so installed copies pick up new releases. Cache activation now removes only older Hecate caches and fetches from the current Hecate cache.
* The live camera can be stopped from Scan; leaving Scan or the page stops active streams, and late permission responses are discarded. A preview failure releases the stream.

### Dev server (`app/web/serve.mjs`)
* Exact root check: `/../app-secret/…` can no longer reach a sibling folder whose name starts with `app`.
* Malformed percent-escapes and null bytes get a 400 instead of crashing the server.

### Desktop build
* Electron 33.4.11 → **45.8.0** and `@electron/packager` 18 → **20.3.1**. This clears every `npm audit` finding in `app/desktop` (7 before, 3 of them high: Electron's ASAR integrity bypass, AppleScript injection, service-worker IPC spoofing and iframe permission origin, plus `extract-zip`, `glob` and `minimatch`). Building now needs Node 22.12 or later.

* Updated Electron to 45.8.3 and refreshed compatible minimatch and glob-matching dependencies. Remaining upstream glob advisories affect the build-time packager; no forced major downgrade is applied.

### Continuous integration
* The workflow file did not parse (a `${{ }}` expression inside a one-line YAML mapping), so CI had never run, on 0.1.0 either, and every push sent a failed-run email.
* CI is now three workflows: `ci` (Python and JS tests) and `lean` (the proofs) run only when their own files change, and `desktop` (Windows, Linux and macOS packages) runs only for a release tag or by hand. Changes to docs, pictures and Markdown start no runs. A newer push cancels the run it replaces, every job has a time limit, and pushes to branches other than `main` run nothing until they are in a pull request. Run the tests locally before pushing (see the README's Testing section).
* Camera lifecycle and offline cache regressions are included in CI, including changes to the web app.
* The Lean job installs the release named in `lean-toolchain` directly; `lean-action` needs a Lake project, which `formal/` is not.
* Actions updated to their Node 24 versions (`checkout`, `setup-node`, `setup-python`, `upload-artifact` v6).

### Docs
* README: a quick start, GIFs of the metamorphosis tour, three morph styles and a scan rebuilding its pile, fresh desktop and phone screenshots, and a testing section.

## 0.1.0 — first public release

Format: what exists, and how each item was checked (proved / tested / observed). See [CLAIMS.md](CLAIMS.md) for the full ledger.

### The code
* Cube-stack (plane partition) number `N` as the data channel: exact rank/unrank over the codec tree, drawn as a lozenge tiling of a hexagon. *(Lean-proved design; exhaustive and randomised tests.)*
* Keyed layer: vesica-lens "shells", Reed–Solomon + CRC, whitened with a SHA-256 keystream seeded by `N` and an optional passphrase; up to four passphrase layers. *(Tested, Python and JS agree on shared vectors.)*
* Three nested-ring eyes, three beacons and a 72-tick Rosetta rim that spells `N` a second time. *(Rim rescue measured on simulated smudges.)*
* Decoder: homography from the eyes, Hungarian matching of lozenges, brightness-order faces so colour carries no data. *(Simulated camera distortions: blur, noise, tilt, perspective, JPEG; headless Chrome; Android emulator.)*

### Apps
* Web app (Create, Scan, Vault, About) with a real 3D cube-stack model, **Center & scan** (dolly-zoom into the exact scan pose), drag-to-tilt, glossy lit cubes.
* **Metamorphosis tour** through saved codes with Stop button, seven animation styles, order (sequence / reverse / shuffle / ping-pong), transition time, hold time, loop; settings persist.
* **Weave a set**: one message in many piles (pyramid, staircase, terraces, random, mirror), saved to the vault in one click.
* Named vault: automatic names ("Pyramid", "Random 2", "Mirror"), inline rename, reorder, per-item passphrase layers.
* Windows desktop build (Electron 33 at release; 45 from 0.1.1; unsigned) and Android debug APK (WebView).

### Proofs (`formal/`, Lean 4.36, core library only, no `sorry`, no `native_decide`)
* Decoder uniqueness; `rank` and `unrank` are mutual inverses on any tree.
* For every `n`, the codec tree has exactly one leaf per plane partition (`pp_count_eq`).
* For every `n`, the top-face picture determines the stack (`top_faces_determine_pp`).
* Open: tiling coverage of the hexagon, DP-table equality with the Lean count, MacMahon's closed formula (classical, cited).

### Known limits
* Lower density and a larger minimum size than QR; no native phone-camera integration.
* The keyed layer is obfuscation, not audited cryptography ([SECURITY.md](SECURITY.md)).
* Linux and macOS desktop builds come from CI and have not been run by the author.
* Related work, including the closest relative TLcube: [NOVELTY.md](NOVELTY.md), [PRIOR_ART.md](PRIOR_ART.md).
