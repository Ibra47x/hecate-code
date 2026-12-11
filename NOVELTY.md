# What is different about Hecate Code — and what is not

This page is written to be checked. Every statement is either something you can run in this repository or something we looked for and did not find. It is **not** a literature review, a patent search or legal advice (see "Limits of this page").

## One sentence

Most 2D codes store data **locally**: each module or cell holds some bits. Hecate stores the main payload **globally**: in *which* lozenge tiling of a hexagon is drawn (a plane partition, numbered exactly), and then reuses that number as the **key** for a second, hidden layer drawn in the same picture.

## Comparison

| | QR / Data Matrix / Aztec | Colour codes (HCCB, JAB Code) | Hexagonal-label patents (1980s) | TLcube (isometric-cube look) | **Hecate Code** |
|---|---|---|---|---|---|
| Where the main data lives | module on/off | module colour | per-cell optical property | per-cell luminance order of 3 faces | **the global arrangement: which tiling / which stack** |
| Capacity model | roughly proportional to area | proportional to area × colours | proportional to cell count | proportional to cell count (log2 6 bits per cell) | **log2 MacMahon(n)** bits, tending to 0.3774 bits per lozenge (n=7: 55 bits) |
| Colour/decoration carries data | no (but constrained) | **yes** | yes | no (order only) | **no, colour is free art** |
| Error correction | Reed–Solomon | varies (JAB Code: LDPC) | varies | Reed–Solomon | Reed–Solomon on the shells; the **stack itself is protected by exact matching** plus a second copy of N on the rim |
| Second layer keyed by the first | no | no | no | not described | **yes**: the stack number seeds the keystream of the shell layer; up to 4 passphrase layers |
| Orientation | finder squares | finder patterns | varies | finders | three eyes (1, 2, 3 nested rings) with a trivial dihedral stabiliser (Z3-certified) |
| Phone-native scanning | **yes** | partly | no | no (own app) | **no** (own app / Python) |
| Density, robustness, speed | **much better** | — | — | — | **much worse** (see COMPARISON.md) |

Sources and caveats for the other columns are in [PRIOR_ART.md](PRIOR_ART.md). Facts about other projects come from their public descriptions; we did not test their software.

## What we think is new (narrowly)

1. **Using the plane-partition / lozenge-tiling correspondence itself as a camera-readable data channel**, with exact rank/unrank (a bijection between numbers and stacks). *Not found in ten web and patent searches.*
2. **The dual-channel design**: the same number is the public geometry *and* the key seed of the hidden layer; a wrong passphrase still reveals the geometry but not the message, and extra layers are invisible without their passphrase. *Not found elsewhere.*
3. **A second copy of the number on a 72-tick rim**, which measurably rescues smudged tilings (8/8 versus about 1/3 in our simulated smudge trials).
4. **Machine-checked foundations** (Lean 4, core library only): rank/unrank are inverse bijections on any tree; for every n the codec's tree has exactly one leaf per plane partition; for every n the top-face picture determines the stack. See [formal/](formal/).
5. **Colour is data-free by construction**: the decoder trusts only brightness ordering, so palettes and ornament are unconstrained.

## What is *not* new (please do not credit us for it)

* MacMahon's formula, plane partitions, lozenge tilings and their entropy are classical mathematics.
* Enumerative (rank/unrank) coding is a classical technique.
* Reed–Solomon coding, homographies, Hungarian matching and SHA-256 are standard parts.
* **Decoding faces by brightness *order* so the code survives tone changes is also used by TLcube**, an open-source hexagonal 2.5D code. TLcube stores one base-6 digit per cell in the luminance order of three rhombic faces; Hecate stores data in the global tiling. They look related at a glance and are different mechanisms. We do not know which project is older.
* Sacred-geometry art (vesica piscis, flower of life) is traditional; our contribution is only the drawing and the rule that the art never carries data.

## Where Hecate loses

Lower capacity per area than QR, a minimum readable size of about 5–6× the linear size of a comparable QR code in our model, no native phone support, slower decoding, and a keyed layer that is obfuscation rather than audited cryptography. See [COMPARISON.md](COMPARISON.md) and [SECURITY.md](SECURITY.md).

## Limits of this page

Ten web searches on 2026-12-11 plus the references in PRIOR_ART.md. We did not read patent claims and did not analyse freedom to operate. If you know of earlier work that overlaps with items 1–3 above, please open an issue: we will add it here and correct the claims.
