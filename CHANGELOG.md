# Changelog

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
* Windows desktop build (Electron 33, unsigned) and Android debug APK (WebView).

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
