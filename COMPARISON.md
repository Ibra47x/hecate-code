# Hecate Code vs QR — measured, both directions

Same payload (`https://example.org/hecate-demo`), same printed size, same simulated-camera distortions
(`tests/compare_qr.py`; QR made with `qrcode`, read with OpenCV's `QRCodeDetector`; Hecate read with `stackcode.decode_image`).

| case | QR-M (37×37) | QR-H (41×41) | Hecate n=7 |
|---|---|---|---|
| clean, rot 37°, upside-down, mirrored, noise+JPEG | ok | ok | ok |
| rot 143° | FAIL | ok | ok |
| tilt 30°, tilt 45° | ok | ok | FAIL |
| blur σ=2 | ok | ok | FAIL |
| 3 smudges | ok | ok | FAIL |
| phone-like combo, small in frame | ok | ok | FAIL |
| uneven light | ok | FAIL | ok |
| **total** | **12/13** | **12/13** | **7/13** |

Caveat: `tests/stkstress.py` uses slightly different parameters (e.g. blur 1.5, tilt 30 with a different rotation) and
scores the Hecate Code 54/72 over 3 palettes × 2 payloads; the harnesses disagree on borderline cases, which itself shows
how close to the edge those cases are. Results are from simulated photos.

## Where QR is better (measured or well known)
* **Robustness**: clearly, in the table above. QR has decades of detector tuning, finder patterns designed for perspective, and tiny modules.
* **Universality**: every phone camera reads QR natively; the Hecate Code needs our decoder (Python/OpenCV today).
* **Speed**: milliseconds vs 0.2–2.6 s.
* **Density**: QR holds far more bytes per printed area; our shells at n=7 hold a short URL.
* **Maturity/standardisation**: ISO/IEC 18004, a huge ecosystem. We have a draft spec.

## Where the Hecate Code differs (the candidate novelties — not claims of "first")
* **The arrangement is the key.** The tiling number (exact bijection with 0…MacMahon(n)−1, 55.1 bits at n=7) both stores data and keys the shells' keystream. QR has no analogue.
* **Capacity of the geometry layer is exactly known and provably optimal-rate** (→ 0.3774 bit per lozenge) and its decoder is a minimum-cost perfect matching, with a Lean-checked uniqueness core.
* **Art is the payload**: three palettes, mirror-symmetric stacks (32.1 bits at n=7, counted by the Macdonald/Andrews product and matched to brute force), Rosetta rim spelling N in binary for software-free verification.
* **Layered access**: the stack is readable by anyone; the shells need the passphrase.

**Verdict:** as a link carrier, QR is better. The Hecate Code is a research/art format whose interest is structural, not practical.

## Resolution is the dominant factor (measured)
The 7/13 above uses a small 1100×820 frame with the code spanning ~500 px. Re-running selected cases (pearl pyramid, n=7)
at larger frames (`stress.sim(out=…)`):

| frame | blur σ=2 | tilt 30° | 3 smudges |
|---|---|---|---|
| 1100×820 | FAIL | FAIL | FAIL |
| 1600×1200 | FAIL | ok | FAIL |
| 2000×1500 | ok | ok | FAIL |
| 3000×2250 | ok | ok | FAIL |

So the Hecate Code needs roughly 4× more pixels across than a QR of similar payload to survive blur/tilt (QR decodes at ~500 px
here). Typical phone photos are ≥3000 px wide, so this is a real but not fatal limit.
Smudge tolerance at n=7 remains a genuine weakness (more Reed–Solomon parity or n=8 helps; see CLAIMS.md).

## Smudge tolerance (2000×1500 frame, 3 large smudges, night/terraces, 3 random smudge placements)
| n | payload | RS parity bytes | decoded |
|---|---|---|---|
| 7 | 31 B URL | 20 | 1/3 |
| 7 | 12 B | 39 | 1/3 |
| 8 | 31 B URL | 37 | 3/3 |

More parity does **not** rescue n=7: the damage is to reading the stack (the tiling layer), which has no redundancy
beyond the matching step, not to the shell layer. n=8 survived all three; small sample, simulated smudges only.
A redundancy layer for the tiling itself is the main open engineering item.

**Update:** the rim-redundancy layer (SPEC §6) fixed this at n=7: 8/8 smudge trials decode at 2000×1500, and the full stress table went from 54/72 to 60/72. Remaining failures: tilt 45° and the smallest frame.

## Current head-to-head (after the rim-redundancy layer; 2000×1500 frame; `tests/compare_qr.py`)
| | QR-M | QR-H | Hecate n=7 |
|---|---|---|---|
| decoded | **13/13** | **13/13** | **12/13** |
| failures | – | – | small-in-frame (scale 0.35) + blur 1 (tilt 45° fixed by the relaxed eye finder) |

The 7/13 earlier in this file was at a 1100×820 frame, before the rim layer. At realistic phone resolution the gap is one
case, not six (re-run after the tilt fix). QR remains better: it passes everything here, decodes at a quarter of the pixel count, reads in milliseconds,
and is natively supported. One sample per case, simulated photos only.

## Minimum size in frame (measured, simulated)
Same simulated camera (1500 px-tall frame, blur 1.0, 10° rotation, 3 random seeds per size), same payload:

| | smallest size decoded 3/3 | failed at |
|---|---|---|
| QR-M (37 modules) | **≤ 120 px** across (smallest tested) | — |
| Hecate n=7 | **≈ 675 px** across | 600 px (0/3) |

So Hecate needs at least about **5.6× the linear size, ~30× the pixel area** of a QR code in this model. Upscaling the image 2× before detection did not rescue the failing case, so the loss is real information (the fine shells and 3-ring eyes blur out), not a detector quirk. In practice this means a Hecate Code must fill a good part of the camera frame, which is acceptable for a poster or a printed card but not for QR's typical use of a small code at a distance. This is the main honest weakness; it has not been measured with real cameras.

### Does a smaller code help? (same simulated camera, payload "hecate", 2 seeds per size, pearl palette)
| n | stack bits | payload room | smallest size decoded 2/2 | failed at |
|---|---|---|---|---|
| 5 | ~27 | 18 B | **525 px** | 450 px |
| 6 | ~40 | 30 B | 600 px | 525 px |
| 7 | ~55 | 45 B | 675 px | 600 px |

Dropping from n=7 to n=5 buys only about 22 % in linear size (525 vs 675 px) and costs 60 % of the payload room and half the stack bits. It does not close the gap to QR (≤ 120 px). Two seeds per cell: indicative, not a benchmark.
