# Hecate Code (Stack Code) format (v0.1, draft)

All coordinates are in *lens units*: the lattice edge length is 1. Axial lattice vectors `A=(1,0)`, `B=(-1/2, √3/2)`
(120° apart); a lattice point `(u,v)` sits at `uA+vB`. Triangles: `a(u,v) = {(u,v),(u+1,v),(u+1,v+1)}`,
`b(u,v) = {(u,v),(u,v+1),(u+1,v+1)}`.

## 1. The stack and its number
* Size `n` (hexagon side). A *stack* is `h[i][j] ∈ [0,n]`, non-increasing along rows and columns.
* **Numbering.** Rows are the non-increasing n-tuples over `0..n`, sorted in reverse lexicographic order. `F[k][r]` = number
  of ways to place `k` further rows each entrywise ≤ row `r`. Row 1 ranges over all rows; each next row ranges over rows
  entrywise ≤ the previous one, in the same order. `N` is the mixed-radix index obtained by summing `F` of skipped
  candidates (`cubestack.Codec.rank/unrank`). `0 ≤ N < P(n)` = MacMahon's product (`cubestack.macmahon`).
* **Picture.** Faces visible from `(1,1,1)`: one `z`-face per column `(i,j)` at height `h[i][j]`; one `x`-face per ray
  `(j,k)` at `x = #{i : h[i][j] > k}`; one `y`-face per ray `(i,k)` at `y = #{j : h[i][j] > k}`. Projection `(x,y,z)→(x−z, y−z)`
  in axial coordinates. The `3n²` lozenges tile the regular hexagon exactly once (`cubestack.tiling_ok`).
* **Lens.** Each lozenge carries one vesica lens: circle centres `c ∓ m·s/2`, radius `s`, where `m` is the unit vector along
  the lozenge's *short* diagonal (`z`: `A+B`, `x`: `A`, `y`: `B`); tips lie on the perpendicular. `s=1` touches the lozenge
  corners.

## 2. Face shading (geometry layer readout)
Face fill is a luminance fraction of paper→ink contrast: `z` 0.04, `x` 0.20, `y` 0.36 (hue is free art). A decoder
labels each unit triangle by the **median of its non-ink pixels** and finds the tiling as a minimum-cost perfect
matching between `a` and `b` triangles, where a pair sharing a diagonal / `e_x` / `e_y` edge has type `z` / `x` / `y` and
cost `(v_a−μ_t)²+(v_b−μ_t)²`. `μ_z>μ_x>μ_y` come from 3-means over all triangles.

## 3. Shell layer (payload)
* Lenses are ordered by (radius from hexagon centre rounded to 1e-3, polar angle). The first two are **calibration lenses**
  (shell levels `[3,2,1]` and `[0,0,0]`); the rest carry data. Each lens has `S=3` shell bands of scale
  `0.66·j/3 … 0.66·(j+1)/3`; a band is inked (1 bit/shell) or empty. (A 4-tone mode exists in the fixed-tiling codes.)
* Frame: `[len][payload][CRC16-CCITT-FALSE]`, Reed–Solomon over GF(256), `nsym = capacity − frame length`, codeword
  ≤ 255 bytes, bits MSB-first, remaining shells zero-filled **before** whitening.
* Whitening: `bit ^= SHA256("<N>|<passphrase>|" ‖ counter32)` stream, MSB-first.

## 4. Anchors
Three nested-vesica **eyes** (scale 1.40) with 1, 2, 3 ink rings at hexagon vertices 0, 2, 4, centred at radius `n+1.45`; three
small solid **beacons** (scale 0.38) at vertices 1, 3, 5, radius `n+1.0`. Vertices are numbered counter-clockwise every 60° in
physical coordinates, starting from vertex 0 at 180° for `n = 3` and `n = 8` and at −120° for every other `n` (the layout
version 0.1.0 printed). Ring counts identify eyes; beacons refine the
homography (searched over candidate combinations by reprojection residual).

## 5. Decoder outline
Threshold (Otsu / range / adaptive, normal and inverted) → contour hierarchy → eye triple → `n` from eye spacing →
homography (eyes + beacons) → canonical warp (60 px/unit) → paper-brightness surface fitted to the margin → triangle labels →
matching → `N` → refit geometry from lens blobs (up to 2 passes) → calibrate with the two lenses → shells → un-whiten → RS + CRC.

## 6. Rosetta rim and tiling redundancy
A ring at radius `R_m = n + 2.75` is flanked by an outer tick circle at `r0 = R_m + 0.17`. `K(n) = max(72, bit length of
M(n) − 1)` ticks sit at angles `-90° + 360°·(i+½)/K`, `i = 0 … K−1`, clockwise from 12 o'clock (canvas coordinates). That is 72 for
`n ≤ 7` and 73 for `n = 8`, because M(8) is larger than 2^72. Tick `i` is the `i`-th bit of the
tiling number `N`, most significant first, zero-padded to K bits: **long** (length 0.34, width 0.07) = 1, **short**
(length 0.12, width 0.05) = 0. A small dot just inside the ring marks 12 o'clock.

A reader with no software can rebuild the stack by unranking `N` (§1) and check it against the picture. A software decoder
reads the rim from a dedicated wide warp (the canonical frame is too small to contain it), thresholds the long-tick sample
between the 3rd and 97th percentile, and uses the result as a **second candidate** for `N`: the stack reading is tried first, the
rim value second, and the shell layer's Reed–Solomon + CRC acts as the validator for either. The rim has no checksum of its own.
