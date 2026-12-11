"""Thorough lens-distortion test: python tests/distortion_matrix.py   (prints one line per case, then a summary)."""
import sys, os, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hexcode as H, stackcode as K, stress
from distort import barrel
PL = "https://example.org/hecate-demo"
CASES = [(k1, k2) for k1 in (-0.3, -0.2, -0.1, 0.1, 0.2, 0.3) for k2 in (0.0,)] + [(0.2, 0.15), (-0.2, -0.1), (0.35, 0.0), (-0.35, 0.0)]
tot = {'plain': 0, 'robust': 0}; n = 0
for kind, st in (('terraces', 'night'), ('pyramid', 'pearl')):
    c = K.build(PL, N=K.named_stack(7, kind), n=7); cv, _ = K.style(c, st); im = H.raster(cv, 1400, 2).convert('RGB')
    for tilt, scale0 in ((0, 0.8), (20, 0.9), (30, 0.9)):
        for k1, k2 in CASES:
            # pincushion (k1<0) stretches the edges outward; shrink the code so its anchors stay inside the frame (else the test crops them)
            scale = scale0 if k1 + k2 >= 0 else min(scale0, 0.62)
            base = stress.sim(im, random.Random(3), out=(2000, 1500), scale=scale, tilt=tilt, rot=15)
            d = barrel(base, k1, k2)
            p = K.decode_image(d); p_ok = bool(p and p.get('payload') == PL.encode())
            r = K.decode_image_robust(d); r_ok = bool(r and r.get('payload') == PL.encode())
            tot['plain'] += p_ok; tot['robust'] += r_ok; n += 1
            print(f'{st:6s} tilt {tilt:2d} scale {scale} k1 {k1:+.2f} k2 {k2:+.2f}  plain {"ok " if p_ok else "FAIL"}  robust {"ok " if r_ok else "FAIL"}  k1_found {r.get("k1") if r else None}', flush=True)
print('SUMMARY', n, 'cases:', tot, flush=True)
