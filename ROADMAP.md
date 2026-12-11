# Hecate Code — roadmap

Goal: a complete, beautiful, working system for mathematicians, coders, and sacred-geometry / visionary-art people.

## Milestones
| # | milestone | status |
|---|---|---|
| 1 | Math core + proofs + Python reference codec, honest claims ledger | done (66/72 simulated, Lean + Z3 + exhaustive checks) |
| 2 | **JS core** (BigInt codec, symmetric codec, SHA-256, RS, shells) bit-identical to Python | done (`app/core`, `app/test`) |
| 3 | JS camera decoder (DONE: `app/core/decoder.js`, 8/9 on test set = parity with Python): eye finder (strict + perspective-tolerant), homography, lens-blob refinement, Hungarian tiling match, rim reader | next |
| 4 | JS encoder/renderer (SVG), all palettes, symmetric & named stacks, Rosetta rim | done for SVG; verified end-to-end against the Python decoder |
| 5 | **Web app (PWA)**: scan / create / vault; **3D rotating cube** whose layers hold several payloads (tiers/keys) and metamorphoses between configurations; WebXR/three.js liquid-glass art | | first version works (create/scan/vault + morphing 3D cube); art pass pending |
| 6 | Advanced features: multi-payload tiers with separate keys, symmetric-class layers, Rosetta tier, link/web3 handlers, export (SVG/PNG/PDF/3D glTF), camera guide that keeps the whole outer ring in frame | |
| 7 | Desktop apps: Windows (buildable here), Linux, macOS (need CI runners / the target OS) | | Windows package built + launched (unsigned); Linux x64 + macOS arm64/x64 packages assembled, checksum-verified base, never run; CI matrix written, not run |
| 8 | Android APK (needs JDK 17 + Android SDK 34) | **APK builds** (app/android, 4.7 MB, debug-signed v2); runs on an emulator, incl. scan inside the WebView |
| 9 | Docs, gallery, write-up, open-source release | in progress |

## Notes
* One shared core (`app/core`) is used by web, desktop shells and the Android wrapper, so all platforms decode identically.
* Every number in README/CLAIMS is reproduced by a script in `tests/` or `app/test/`.

## v2 candidates (a new format version; not started)
**1. Coarser anchors (evidence-based).** Diagnosis of the minimum-size limit (simulated, blur 1.0, n=7, pearl, rot 10°): below ~600 px the decoder fails *at the first stage*, before the tiling or shells.
Counting nested-ring candidates after thresholding: 675 px → 1 three-ring and 8 two-ring eyes; 525 px → **0 three-ring**, 1 two-ring. The three-ring eye (five equal 0.23-unit elements) is the finest feature and sets the minimum size.
Idea: distinguish the three anchors with at most two rings (e.g. ring / ring + disc / disc + a size or notch cue), keeping the trivial dihedral stabiliser (re-certify with Z3). Expected gain: the 2-ring eye survives to about 525 px, so perhaps 20-25 % smaller
(estimate, not measured; no benefit expected on blur/tilt). That would still be ~4x QR's minimum size, so it narrows the gap rather than closing it.
**2. Bigger eyes** (radius 1.4 → 1.7 units): ring elements about 17 % larger in pixels, at the cost of a ~3 % larger overall code. Combine with 1.
Any v2 change needs: Python + JS renderer/decoder changes, the 72-case stress table, the distortion matrix, layouts vectors, and the Lean uniqueness statement re-checked.

**v2 experiment 1 — bigger eyes (scratch prototype, not adopted):** scaling eye bands by f and moving the eye centre to radius n + 0.75 + 0.7 f (outer edge stays inside the rim for f ≤ ~1.3; code size unchanged).
Minimum size (n=7, "hecate", blur 1.0, rot 10°, 2 seeds): f=1.00 → 675 px; **f=1.25 → 525 px**; f=1.30 → 600 px; f=1.35 → fails at every size tested (even 750 px).
So the gain is real but **non-monotonic and fragile** (1.35 breaks something geometric — likely eye extent vs neighbouring features — not yet diagnosed). Not adopted until the full 72-case stress table, the distortion matrix and tilt cases pass for the chosen f.

**v2 experiment 1, stress result:** eyes scaled by f=1.25 (scratch prototype `stackcode_f.py`, Python only) → full 72-case stress table **72/72** (the shipped format scores 66/72 on that table after the tilt fix) *and* the minimum size drops 675 → 525 px. Caveats: Python only; JS decoder/renderer, layout vectors, Lean uniqueness statement and the distortion matrix not yet re-run; f is fragile (1.30 and 1.35 were worse), so f=1.25 may sit on a narrow sweet spot; one 2-seed size sweep. Adopt only after those checks.

**v2 experiment 1, finer sweep (3 seeds, n=7, blur 1.0, rot 10°):** f=1.15 and 1.20 → 600 px ok, 525 px fail; **f=1.22, 1.25, 1.28 → 525 px ok**; f=1.30 → 525 fail (earlier run); f=1.35 → fails everywhere. So there is a plateau at roughly 1.22–1.28 for 525 px, a safe improvement to 600 px for f ≥ 1.15, and a cliff above ~1.3. If adopted, f=1.20 is the conservative choice (600 px, far from the cliff); f=1.25 is the aggressive one. The cliff is not yet diagnosed.

**CORRECTION to the three v2-experiment notes above (found 2026-12-11).** The scratch prototype enlarged the eyes *without* enlarging the rim ring (n+2.75) or the canvas (n+3.3). With f=1.2 the eye tip reaches n+3.27, so the eyes crossed the rim and were nearly clipped by the canvas edge. That explains the "plateau/cliff" (f≥1.3 clips the eyes) and the clean-render failure at f=1.20 on one payload. The 525 px and 72/72 results are therefore **not valid evidence** for a real v2.
Fair test (rim and canvas moved outward by the same amount so margins match v1; 3 seeds; n=7, blur 1.0, rot 10°): f=1.00 → 675 px; f=1.20 → **600 px**; f=1.25 → 600 px. Honest gain ≈ **11 %**, not 22 %. A v1→v2 format change for ~11 % smaller minimum size (still ~5x QR's) is probably not worth breaking the format; the full stress table has not been re-run for the fair variant. Attempted port to the repo was reverted (v1 files restored; tests pass 6/6, layout OK).
