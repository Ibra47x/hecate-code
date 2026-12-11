# Claims ledger

Each claim is tagged **[P]** proved/derivable, **[E]** exhaustively verified by computer for the stated range,
**[S]** statistically tested on simulated photos, **[O]** observation only. Reproduce with `python tests/run_all.py`.

| # | claim | tag | evidence |
|---|---|---|---|
| 1 | #stacks in an n³ box = ∏(i+j+k−1)/(i+j+k−2) | [P] classical (MacMahon 1912) | `tests/prove1.py` agrees with brute force n≤4 |
| 2 | `rank∘unrank = id`, all distinct, all valid | [E] n≤4 all (232 848 at n=4); random 300 at n=5,6 | `prove1.py` |
| 3 | stack → picture tiles the hexagon exactly and picture → stack recovers it | [E] n≤3 all, n=4 every 37th, n=5,6 random | `prove1.py` |
| 4 | every tiling has exactly n² faces of each type | [E] 34 266 tilings | `proofs2.py` P1 |
| 5 | noise-free min-cost matching returns the true tiling | [E] 4 002 tilings; follows since wrong pairs have cost > 0 and the true tiling cost 0 when μ_z,μ_x,μ_y are distinct | `proofs2.py` P2 |
| 6 | anchor triple has trivial D6 stabiliser | [P] + Z3 certificate (unsat) | `proofs2.py` P3 |
| 7 | geometry capacity → 0.3774 bit/lozenge | [E] exact MacMahon to n=128, equals closed form (4.5 ln3 − 6 ln2)/(3 ln2); consistent with Cohn–Larsen–Propp (1998) entropy of lozenge tilings | `proofs2.py` P4 |
| 8 | distinct numbers → distinct pictures | [E] 77 616 numbers at n=4 | `proofs2.py` P5 |
| 9 | decode from simulated photos | [S] n=7, pearl/night/plum, 2 payloads: rotation 37°, upside-down, mirror, tilt 30°, blur 1.5 px, noise+JPEG q40, uneven light, tilt25+blur+noise+JPEG+light, 0.6× scale all pass; **fail**: only 0.45× scale (smudges pass via rim redundancy, row 13; 45° tilt passes via the perspective-tolerant eye search, see below). Full table: 66/72 for n=7 (was 54/72 before the rim-redundancy layer and the perspective-tolerant eye search; smudge 6/6, tilt45 6/6; only the 0.45× small-frame case fails) (3 palettes × 2 payloads × 12 cases); an n=8 run (`N=8 python tests/stkstress.py`) trades tilt tolerance for smudge tolerance | `tests/stkstress.py` |
| 11 | decoder uniqueness (zero-cost assignment is the true labelling, any number of triangles); enumerative-coding step is well defined and invertible for any list of counts; #plane partitions of the 2×2×2 box = 20 | [P] **machine-checked in Lean 4** (`formal/StackCode.lean`, axioms: propext, Quot.sound, Classical.choice only; no `sorry`) | `lean formal/StackCode.lean` |
| 12 | mirror-symmetric stacks: count = Macdonald/Andrews product (2, 10, 112, 2772, 151008, 18 076 916, 4 751 252 480 for n=1..7; 32.1 bits at n=7); DP count equals the product (n≤7) and brute force (n≤4); rank/unrank bijection exhaustive n≤4 | [E] | `src/cubestack.py` SymCodec, `tests/test_core.py` |
| 13 | redundancy: the Rosetta rim (72 ticks) spells N a second time; decoder tries the stack reading first, the rim value second, shell RS+CRC validates | [S] 3 large smudges, 2000×1500 frame, 8 trials n=7: 8/8 decoded (7 rescued by the rim; was ≈1/3); full table 54→60/72, no regressions | `src/stackcode.py::_read_rim`, `tests/stkstress.py` |
| 10 | shells are unreadable without the key; stack still readable | [E] by construction + `tests/test_core.py` | — |

## Not claimed
* Not cryptographically audited. SHA-256 counter-mode whitening keyed by a 55–72-bit public-by-picture number plus an
  optional passphrase is obfuscation: **the number N is visible in the image to anyone**; security rests on the passphrase.
* Robustness figures come from simulated camera distortions (listed below), a headless browser and an Android emulator. They are not a benchmark across devices.
* Nothing is claimed to be "first". Prior art found in two rounds of searching: MacMahon's formula and the stack↔tiling
  bijection (classical); *Lozenge tiling constrained codes* (Facta Universitatis 2014) computes capacities of lozenge-tiling
  constraints but is not a visual code; patents on periodic-tiling colour barcodes (US8100330B2, square tiles), isometric pattern
  sets with a 4-bit payload (US8262000, US8702010), artistic QR variants, and Aztec/Han Xin/circle codes. We found **no** visual code
  that carries data in the choice of lozenge tiling or uses the tiling as the key for a second layer, but a search by
  non-lawyers is not a freedom-to-operate or novelty opinion — a proper patent/literature review is still to do.
* Capacity per printed area is below QR's; decode takes seconds in Python.

## Known limits (measured)
* **Tilt:** decodes up to at least 50° in simulation (see the 45° section: the eye finder, not the homography, was the limit).
* **Small captures:** fail when the code spans fewer than roughly 14 px per lens-eye diameter.

## Lens distortion (simulated Brown–Conrady radial distortion, `tests/distort.py`, `tests/distortion_matrix.py`)
* **60/60** cases decode with the plain decoder: n=7, night/terraces and pearl/pyramid, tilt 0/20/30°, 2000×1500 frame,
  k1 ∈ {±0.1, ±0.2, ±0.3, ±0.35}, plus two second-order cases (k1,k2) = (0.2, 0.15), (−0.2, −0.1).
* **Test-design note (a mistake we caught):** a first run scored 50/60 because pincushion distortion (k1<0) stretches the edges
  outward and, at the framing used, pushed the anchors out of the photo. With the code smaller in the frame all pincushion cases pass.
  The real requirement is therefore *capture*, not the distortion model: **the whole outer ring (eyes and beacons) must be inside the photo.**
* `stackcode.decode_image_robust` retries with undistortion k1 ∈ {±0.1, ±0.2, ±0.3}. In an earlier 3-case test at a tighter framing
  (code filling the frame, 30° tilt, k1 = 0.2, 0.3, −0.2) the plain decoder failed and the retry passed; in the 60-case matrix it
  was never needed. Its benefit is therefore shown only at the edge of the frame and is not established more broadly.
* Simulated only; real lens profiles (and rolling-shutter, focus breathing, HDR halos) are untested.

## 45° tilt: diagnosed and fixed (simulation)
Ground-truth experiment (`oracle injected geometry`): feeding the decoder the *true* homography made 40° and 45° tilt decode at
2000×1500, so resolution and shading classification were never the limit. Measuring each stage showed the beacon-fit homography
was wrong by ~5 lattice units at 40–45° (vs 0.28 at 30°). The root cause was one stage earlier: **the eye finder** required the
three eyes to have similar areas (≤3.3×) and spacing (≤1.6×), which strong perspective violates, so it locked onto a regular
triple of *data lenses* (a lens with several inked shells looks like a nested-ring eye).
Fix: a perspective-tolerant second search (area ratio ≤10×, spacing ≤3.5×, reward larger blobs, try the best 4 triples and several n),
run only if the strict search fails; plus a beacon-size filter widened for perspective (kept) and an early return when the tiling number
agrees with the independently read rim number (geometry verified; a wrong passphrase then returns in 0.5 s).
Result (pearl/pyramid and night/terraces, 2000×1500, rot −20°): **30°, 40°, 45°, 50° all decode**; full stress table 54/72 → 66/72.
Cost: strongly tilted codes can take 2–25 s in the Python decoder (normal: 0.2–2.6 s).
Things tried that did *not* help (reverted): more refinement iterations; wider lens-blob filter; one-to-one lens↔blob matching with a spacing-scaled gate.
Caveat: simulated perspective only (the simulator shrinks the far edge; real homographies include roll/pitch combinations and lens effects).

## JavaScript core (`app/core/`, for web, desktop and mobile builds)
* `hecate-core.js`: exact BigInt MacMahon / symmetric counts, `Codec` and `SymCodec` rank/unrank, named stacks. Checked against Python vectors:
  counts n≤8 (general) and n≤7 (symmetric), 36 general and 24 symmetric unrank/rank round trips, named stacks (`app/test/core.test.mjs`).
* `sha256.js`, `rs.js`, `shells.js`: SHA-256, Reed–Solomon (wire-compatible with `reedsolo`), CRC-16, keystream and shell encode/decode. Checked
  against Python-built codes: bit-identical shell bits for 4 payloads (incl. Unicode and passphrases), decode, key lock (wrong key ⇒ nothing),
  and repair of 8 flipped shells (`app/test/shells.test.mjs`). * `geometry.js`, `encoder.js`, `render.js`, `palettes.js`: JS layout/anchors/lens geometry, encoder and SVG renderer. Checked: lens order, centres and
  orientations identical to Python for 6 stacks (`app/test/layout.test.mjs`); **end to end** — JS encode → SVG → headless-Chrome PNG → Python reference decoder
  recovers payload and stack number in all three palettes, including a Unicode payload and a passphrase (`app/test/render.mjs` + `app/test/e2e_js_to_python.py`).
  * `decoder.js`: camera decoder ported to JS on OpenCV.js (strict + perspective-tolerant eye finder, beacon homography scored by lens blobs, paper normalisation,
  Hungarian tiling, rank, Rosetta-rim second copy, shells, RS). **Tested on 9 simulated images** (3 JS-rendered, 6 Python-rendered: rotation 37°, tilt 30°, tilt 45°,
  smudge, mirror, heavy blur): **8/9 decode**; the 9th (blur 1.5 at 1100x820) also fails in the Python reference, so parity is 9/9. Speed in Node: 1-1.5 s typical,
  7.5 s at 45° tilt. This is parity on a small set, not a broad benchmark.
  **Also run inside real Chrome** (OpenCV.js wasm, `app/test/browser_scan.mjs`): pearl code read in 1.4 s, passphrase-locked night code in 2.4 s. **The web app's own Scan screen** (headless Chrome, photo upload) decoded the locked night code with passphrase and morphed the 3D cube to the scanned stack in 2.1 s;
  vault save works (1 item). Camera capture path not exercised (no camera here).
  (Bug found and fixed
  by this test: this OpenCV.js build is a thenable that must be awaited; the app's first loader polled for `cv.Mat` and never saw it.)


### Web app checks (headless Chrome, `app/test/browser_*.mjs`)
* Vault: three configurations saved, "Metamorphose through all" visited three distinct stacks (N values differ) without page errors.
* Not covered at that stage: Electron launch test, camera capture.

* Lean (v4.36, core only, no `sorry`): added rim round-trip for all k, 72-tick sufficiency for n=7, transpose involution. Still small next to the open items in formal/README.md (MacMahon formula, rank∘unrank for all n, stack→tiling bijection).

* Android: `app/android` builds a 4.9 MB debug APK (aapt2 badging OK: app.hecatecode, minSdk 26, CAMERA; apksigner verifies v2). **Not installed or run on any device yet** — so camera, WebGL and ES-module serving inside the WebView are untested.
* Electron (Windows): app launches, window renders the full UI and the 3D cube (screenshot captured, 1280x820 window); cube was slightly cropped at that size -> default camera distance increased (not re-screenshotted). Not packaged into an .exe yet.
* Windows desktop package: `HecateCode.exe` (Electron 33.4.11) assembled and launched from dist; UI and 3D render, cube no longer cropped. Unsigned. 113.6 MB zip.
* Lean: `rank_unrank` — for any tree and any depth, rank (unrank N) = N for all N < count (no sorry, no warnings). Not yet instantiated for the plane-partition tree and only one direction; `unrank∘rank` and the MacMahon formula remain open.

### Layers (multi-payload codes) — JS extension
* K independent payloads (K = 1..4) share one code: data lens d belongs to layer d mod K; each layer has its own Reed–Solomon block and keystream `<N>#k/K|<passphrase>`; K = 1 is the ordinary format.
  Tested (`app/test/layers.test.mjs`, 10 checks): each passphrase opens only its own layer; wrong passphrase or wrong N reveals nothing (it does not even reveal that layers exist);
  K=3 and K=4 round trip; 3 flipped shells repaired in both layers.
  **End to end in real Chrome**: a 2-layer night-palette code rendered by the JS encoder → PNG → JS decoder: `lotus,moon` opens both, `lotus` or `moon` opens one, `wrong` opens none, in about 2.4 s each; the app's Create and Scan screens drive it.
* **Cost** (honest): per-layer capacity at n=7 is 45 / 18 / 9 / 4 bytes for K = 1 / 2 / 3 / 4, and a near-full layer keeps only ~3 correctable bytes (9 flipped shells broke it in the test).
* The Python reference decoder does **not** read layered codes (it reads K = 1 only).
* **Bug found and fixed while building this**: the encoder accepted payloads leaving 6-7 Reed–Solomon check bytes but both decoders (Python and JS) only tried 8 or more, so payloads within 1-2 bytes of the maximum (e.g. 44-45 bytes at n=7) could not be read back. Both decoders now try 6+; Python round trip of 44 and 45 byte payloads re-checked after the fix (pre-fix failure inferred from the code mismatch, not re-run).
* Rebuilt after layers + decoder fix: APK (4.7 MB, signature verified, contains decodeLayers) and Windows package (113.6 MB, relaunched, renders). Both still unsigned for distribution / not run on a phone.
* Art pass 1 on the 3D view (face colours = the code's three shades, iridescent glass, stardust motes, gold halo rings, flower-of-life floor that ripples on every morph). Tour test still passes (3 distinct configurations, no page errors). APK/Windows packages predate this art change.

### Android, run on an emulator
* Installed the debug APK on an Android 14 x86_64 emulator (Google APIs image, WHPX-accelerated; **not a real phone**). The app loads from bundled assets over the private https origin; ES modules, WebGL (software rendering) and the full UI work.
* **The real scan path ran inside the Android WebView**: a 2-layer code image → OpenCV.js (wasm) → decoder → both layers opened with `lotus, moon` in 2.3 s (`app/test/android_webview_scan.mjs`, screenshot `docs/android-scan-emulator.png`).
* Found and fixed from screenshots: cube cropped in portrait and low-contrast glass panel on phones (camera distance now depends on aspect; darker panel on narrow screens; cube lifted above the panel).
* Not covered by the emulator run: camera capture, touch drag/pinch, device performance.

### Linux and macOS desktop builds (not run by the author)
* The Linux and macOS desktop apps are built from source by the CI workflow (`npm run pack:linux`, `pack:mac` in `app/desktop`). The author has no Linux or macOS machine, so these builds have **not been run**, and no prebuilt Linux/macOS binaries are shipped until someone confirms them.
  Windows x64 builds and launches (unsigned). Expect on macOS: Gatekeeper blocks the unsigned app (right-click Open, or `xattr -dr com.apple.quarantine`); on some Linux systems Electron needs `chmod +x` or `--no-sandbox`.

* Prior art, second round (3 more searches, incl. patents): no rhombus/lozenge-tiling data code found (CORRECTION, third round: an isometric-cube-looking data code, TLcube, does exist; it stores data per cell in the luminance order of three rhombic faces, a different mechanism - see PRIOR_ART.md and NOVELTY.md); closest relatives are 1988 hexagonal-honeycomb label patents and patents on circular / aesthetic machine-readable codes (see PRIOR_ART.md). Claims in those patents were not analysed. Novelty is still *not established*.
* Lean: the real plane-partition tree is now defined in Lean (`ppChildren`); leaf counts 20 (n=2) and 980 (n=3) and `rank (unrank N) = N` for all 980 values of n=3 are kernel-checked (no `native_decide`, no `sorry`, ~7 s). Only n=2,3 — the general-n MacMahon formula and the stack→tiling bijection remain open.
* Minimum size (simulated, blur 1.0): Hecate n=7 decodes down to ~675 px across and fails at 600 px; QR-M decodes at 120 px (smallest tested). 2x upscaling before detection does not help. See COMPARISON.md.
* Minimum size vs n (simulated, 2 seeds): n=5 525 px, n=6 600 px, n=7 675 px; smaller n helps only ~22% for 60% less payload. Gap to QR (<=120 px) stays large. See COMPARISON.md.
* Diagnosis: the minimum-size limit is the three-ring eye (0 three-ring candidates at 525 px; 1 at 675 px). v2 idea in ROADMAP.md; expected gain ~20-25%, estimate only.
* Procedural README banner: tools/make_banner.mjs renders docs/banner.svg/png from the code renderer + flower-of-life field (no hand-drawn assets).
* v2 prototype (eyes x1.25, Python only, scratch): stress table 72/72 vs 66/72 shipped; min size 675->525 px. Not adopted: JS port, vectors, distortion matrix, Lean, and a finer f sweep still needed. See ROADMAP.md.
* v2 eye-scale sweep (3 seeds): 1.15-1.20 -> 600 px; 1.22-1.28 -> 525 px; >=1.30 breaks. Conservative pick would be 1.20. Cliff cause undiagnosed.
* CORRECTION: the 525 px / 72-of-72 v2-eye results came from eyes overlapping the rim and canvas edge (invalid). Fair test: eyes x1.2 with rim+canvas enlarged -> 600 px vs 675 px (about 11% gain). v2 not adopted; repo files are still v1 (port reverted, tests pass).
* Camera path (observed, headless Chrome): Scan screen getUserMedia -> Capture & decode, fed by Chrome fake-camera video (code 700 px tall in 1280x720, rotated 8 deg, blur 0.8): read correctly in ~0.9 s, no page errors. Test: app/test/camera_fake.mjs (needs a y4m made from a frame). NOT a real camera: no autofocus, exposure, motion, rolling shutter, or real lens.
* Android emulator camera (observed): inside the APK WebView, Scan -> camera opens a live 720x1280 getUserMedia stream from the emulated back camera (virtual scene). Decoding a code through it was NOT demonstrated: the virtual scene could not be aimed at a poster showing the code (orientation sensor sweep did not move the view), so every capture correctly said "No Hecate Code found". This shows camera permission and stream plumbing only.
* App UI v2 (observed, headless Chrome 390x844 mobile viewport): lens symbols (the three shell rings) drawn on every visible cube face and on the back-wall tiles, as children of the cubes so they move with every morph; scan rebuilds the photographed code (cube dissolves, rebuilds as the scanned stack from the raw ring bits the camera read, symbols fade in, message appears), compact result card on phones, calm dimmed/non-rotating cube while waiting for a photo. decodeGray now also returns shellBits. Rendering checked by screenshots only; iPhone Safari/WebGL not yet tested. Symbols look correct but their one-to-one match with the printed lenses has not been programmatically verified.
* UI v3: auto-rotation now OFF by default (Spin toggle), Hide/Show panel + "See it in 3D (full screen)" button, on-screen error/WebGL diagnostic banner (so a failure on a phone shows its message). Checked in 390x844 headless Chrome only.
* Scan view (observed): toggle shows the flat code (pearl palette) centred and as large as the viewport allows, opacity-fade over the 3D view; measured offset 0.00 px from viewport centre at 390x844 and 1280x800; screenshots of it decode with the Python decoder at both sizes. The 3D cube itself is NOT scannable (no anchors/rim). Also: 3D model is now truly centred on desktop when the panel is hidden.
* 3D scan view (observed): isometric orthographic camera, flat palette colours, closed cube gaps, anchor layer placed with the print projection; centred at 0.00 px offset; screenshots of the real three.js scene decode with the Python decoder at 390x844 and 1280x800 (correct message and N). A manual phone test of this view was reported as passing (details not logged). The hosted preview sandbox cannot use getUserMedia; live camera needs a normal https page.
* Center & scan (observed, headless Chrome): button flies the camera (dolly-zoom, perspective flattening) into the exact isometric pose, glossy lit cubes with edges, anchors layer in the scene; centred 0.00 px; decodes at 390x844 and 1280x800 (gloss look; "glass" look failed on desktop). Drag tilts the model (real depth, anchors tilt with it), springs back to the exact pose on release; while held tilted only the tiling reads (message not), at rest it decodes.
* Lean (added 2026-12-11): `unrank_rank` (unrank (rank p) = p for every valid path), `rank_lt` (rank < count), `sel_eq`; with `rank_unrank` rank/unrank are mutually inverse on valid paths for any tree and depth. File compiles with Lean 4.36.0, no sorry/native_decide/axioms. These check the encoding design only; nothing new about plane partitions; Python/JS implementation not formally verified.
* Lean (added 2026-12-11): `pp_count_eq` — for **every n** the codec's tree has exactly one leaf per plane partition of the n-box and `count` is their number (membership iff + Nodup + length). Upgrades claim 2 (rank/unrank hits exactly the real plane partitions) from exhaustive n<=4 to proved for all n, for the Lean model of the codec. Not proved: MacMahon's closed formula (classical, cited), that the Python/JS DP equals this model for all n, the stack-to-lozenge-tiling bijection.
* App (observed, headless Chrome): "Weave a set" saves the same message in many piles (pyramid/staircase/terraces/derived/random x n/mirror x n; duplicates skipped) to the vault; the metamorphosis tour has a Stop button (also in the toolbar and Esc), style (ripple, wave, rise, fall, spiral, scatter, dissolve), order (as saved, reverse, shuffle, back-and-forth, plus up/down reorder), transition time, hold time, loop; settings persist. 8 configs tour cycled all 8, stop verified, no page errors. Removed the in-app "Honest status" paragraph (limits stay in README/CLAIMS/COMPARISON).
* Vault naming (observed): items are named by pile kind and numbered per message ("Pyramid", "Random 2", "Mirror 3"), subtitle = message without https://, palette, N prefix (locked messages show "locked message" instead of the text); rename inline with the pencil button (Enter saves, Esc cancels). Tested in headless Chrome: auto names, duplicates numbered, rename works, no page errors.
* Lean (added 2026-12-11): `top_faces_determine_pp` / `zpos_injective` — for **every n**, the set of top-face positions `(i-h, j-h)` determines the stack, and for the codec's leaves it determines the leaf, hence N (so: picture -> stack is well defined). Axioms used: propext, Classical.choice, Quot.sound only; no sorry. Upgrades the 'picture -> stack recovers it' half of claim 3 from exhaustive n<=3 to proved for all n (top-face channel). NOT proved: that the picture of every stack tiles the hexagon exactly (no gaps/overlaps) and that every tiling comes from a stack; those stay [E] exhaustive (n<=3 all, random to n=6).
* Prior art, third round (4 more searches + reading the TLcube README, 2026-12-11): found TLcube (Apache-2.0), US8948445 (tiling pattern per block as a bit), HCCB and JAB Code (colour modules). None stores data in the choice of a global lozenge tiling or uses the tiling number as a key. Brightness-order decoding is shared with TLcube, so it is not claimed as ours. Not a patent or legal review.
* Release builds rebuilt 2026-12-11 from the current app (observed): dist/HecateCode-win32-x64.zip (119 MB, official Electron 33.4.11 files + staged app; the packaged HecateCode.exe launched and rendered; unsigned; SHA-256 CA94C1B543AB363CED9A9C5F0336372119053CAEAC510D6050A5A28D13B57D5F) and dist/HecateCode-debug.apk (5.0 MB, debug-signed, v2 signature verifies, assets contain the current app; SHA-256 97447386f72dbf46cd34bdae323121d0fb7e03a5c08d8908ed834530b665a4f0). The new APK was not re-run on the emulator. Linux and macOS builds are not shipped (see above). Older builds kept in dist/old_builds/.
