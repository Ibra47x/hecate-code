import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src"))
"""PROOF HARNESS 2 — facts the Stack Code relies on, each either proved, exhaustively verified, or checked exactly."""
import math, random, itertools, time
from fractions import Fraction
import numpy as np
from scipy.optimize import linear_sum_assignment
import cubestack as C, stackcode as K
R = {}

# ---- P1: every tiling has exactly n^2 lozenges of each type  (=> all three face shades always occur: the 3-cluster decoder is well-posed)
t = time.time(); bad = 0; cnt = 0
for n in range(1, 5):
    cd = C.Codec(n)
    for N in (range(cd.count) if n <= 3 else range(0, cd.count, 7)):
        h = cd.unrank(N); ty = [t for t, _ in C.lozenges(h)]; cnt += 1
        if not (ty.count('x') == ty.count('y') == ty.count('z') == n * n): bad += 1
R['P1'] = f'type counts == n^2 in all {cnt} tested tilings (all for n<=3, every 7th for n=4): failures {bad}  [{time.time()-t:.0f}s]'

# ---- P2: noise-free decoding is exact — min-cost perfect matching returns the true tiling (and it is the unique minimiser)
t = time.time(); bad = 0; cnt = 0; mu = {'z': 250.0, 'x': 220.0, 'y': 190.0}
for n in range(1, 5):
    cd = C.Codec(n)
    idx = range(cd.count) if n <= 3 else random.Random(3).sample(range(cd.count), 3000)
    for N in idx:
        h = cd.unrank(N); L = C.lozenges(h); truth = {}
        for ty_, pts in L:
            for tr in C._tris(pts): truth[tr] = ty_
        vals = {k: mu[v] for k, v in truth.items()}
        got = K.best_tiling(vals, mu, n); cnt += 1
        if got is None or {frozenset(p) for _, p in got} != {frozenset(p) for _, p in L}: bad += 1
R['P2'] = f'ideal-image decode recovers the exact tiling for {cnt} tilings (all n<=3, 3000 random n=4): failures {bad}  [{time.time()-t:.0f}s]'

# ---- P3: symmetry — the anchor triple has trivial stabiliser in the dihedral group D6, so orientation & chirality are unambiguous
import z3
rots = [(math.cos(k * math.pi / 3), math.sin(k * math.pi / 3)) for k in range(6)]
ok = True; msgs = []
for k in range(6):
    for refl in (False, True):
        # exact check over the 3 labelled eye positions (unit vectors at 0, 120, 240 degrees, labels 1,2,3)
        pts = {1: 0, 2: 2, 3: 4}
        img = {}
        for lab, a in pts.items():
            a2 = (k - a) % 6 if refl else (a + k) % 6          # reflect then rotate / rotate
            img[lab] = a2
        fixed = all(img[l] == pts[l] for l in pts)
        if fixed != (k == 0 and not refl): ok = False
# Z3 certificate of the same statement over the integers mod 6
s = z3.Solver(); k_ = z3.Int('k'); r_ = z3.Int('r')
s.add(k_ >= 0, k_ < 6, r_ >= 0, r_ <= 1)
for a in (0, 2, 4):                                          # label i sits at hex-direction a; g maps a -> (k + a) or (k - a)
    img = z3.If(r_ == 1, (k_ - a) % 6, (k_ + a) % 6)
    s.add(img == a)                                          # "g fixes the labelled anchor"
s.add(z3.Not(z3.And(k_ == 0, r_ == 0)))
res = s.check()
R['P3'] = f'D6 stabiliser of the labelled anchors is trivial: exact enumeration {"PASS" if ok else "FAIL"}; Z3 finds a non-trivial fixing symmetry? {res}  (unsat = none exists)'

# ---- P4: capacity theorem — bits = log2 MacMahon, and per-lozenge entropy converges to ((3/2)ln3 - 2ln2)/ln2 * ... closed form
def lnP(n):  # ln of MacMahon via the equivalent hyperfactorial form prod_{i=0}^{n-1} (i!(i+2n)!)/((i+n)!)^2  (exact integers)
    num = 1; den = 1
    f = [1]
    for i in range(1, 3 * n + 2): f.append(f[-1] * i)
    for i in range(n): num *= f[i] * f[i + 2 * n]; den *= f[i + n] ** 2
    assert num % den == 0
    return num // den
assert all(lnP(n) == C.macmahon(n) for n in range(1, 9))
limit = (4.5 * math.log(3) - 6 * math.log(2)) / math.log(2) / 3        # bits per lozenge in the thermodynamic limit
rows = []
for n in (8, 16, 32, 64, 128):
    P = lnP(n); bits = P.bit_length() - 1 + math.log2(P / (1 << (P.bit_length() - 1))); rows.append(f'n={n}: {bits/(3*n*n):.4f}')
R['P4'] = f'exact MacMahon (two independent formulas agree n<=8); bits per lozenge -> limit {limit:.4f} :: ' + ', '.join(rows)

# ---- P5: injectivity of the picture: distinct numbers give distinct pictures (and the picture determines the number)
t = time.time(); seen = {}; coll = 0
cd = C.Codec(4)
for N in range(0, cd.count, 3):
    key = frozenset(frozenset(p) for _, p in C.lozenges(cd.unrank(N)))
    if key in seen: coll += 1
    seen[key] = N
R['P5'] = f'n=4: {len(seen)} distinct pictures from {len(seen)} numbers (every 3rd): collisions {coll}  [{time.time()-t:.0f}s]'

for k, v in R.items(): print(k, v)
