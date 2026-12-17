"""Stack Code: the ARRANGEMENT of a cube stack is data, and also the key to the vesica shells inside it.

  number N --unrank--> plane partition (stack of cubes) --> isometric lozenge tiling of a hexagon
  each lozenge = one vesica lens carrying 3 nested shells of data, whitened with a keystream derived from N.
  The three cube faces are shaded (light / mid / dark) so the tiling can be read even from a blurry photo.
Reading the tiling from the picture gives N; N unlocks the shells.  The geometry *is* the key.
"""
import math, binascii, hashlib, argparse, sys, os
import numpy as np, cv2, reedsolo
import hexcode as H
import vesica as V
import cubestack as C

SQ3 = math.sqrt(3)
A, B = (1.0, 0.0), (-0.5, SQ3 / 2)                     # axial lattice vectors, 120 degrees apart
SHORT = {'z': (A[0] + B[0], A[1] + B[1]), 'x': A, 'y': B}   # short diagonal (= shared triangle edge) of each lozenge type
SHADE = {'z': 0.04, 'x': 0.20, 'y': 0.36}              # face tone as a fraction of ink contrast (light -> dark)
INKIDX = {'z': 0, 'x': 1, 'y': 2}
S, SHELL = 3, 0.66
EYE_R, BEACON_R = 1.40, 0.38
_codec = {}
DBG = False


def rim_ticks(n):
    """Ticks on the Rosetta rim: 72, or more when the stack count needs more bits (73 at n=8). SPEC §6."""
    return max(72, (codec(n).count - 1).bit_length())


def codec(n):
    if n not in _codec:
        _codec[n] = C.Codec(n)
    return _codec[n]


def P(u, v):
    return (u * A[0] + v * B[0], u * A[1] + v * B[1])


# Angle (degrees, physical coordinates) of hexagon vertex 0 for each n; other vertices follow counter-clockwise every 60.
# These freeze the layout that Hecate Code 0.1.0 printed, so existing codes keep decoding.
VERTEX0_DEG = {3: 180, 8: 180}


def hexagon_info(n):
    z = tuple(tuple([0] * n) for _ in range(n))
    pts = {p for _, ps in C.lozenges(z) for p in ps}
    xy = {p: P(*p) for p in pts}
    cen = np.mean([xy[p] for p in pts], axis=0)
    verts = sorted([tuple(np.array(xy[p]) - cen) for p in pts if abs(math.hypot(*(np.array(xy[p]) - cen)) - n) < 1e-6],
                   key=lambda q: math.atan2(q[1], q[0]))
    # Vertex 0 is pinned by angle (SPEC §4), not by where floating-point noise puts the 180-degree vertex in the sort.
    a0 = math.radians(VERTEX0_DEG.get(n, -120))
    k0 = min(range(len(verts)), key=lambda k: abs(math.remainder(math.atan2(verts[k][1], verts[k][0]) - a0, math.tau)))
    verts = verts[k0:] + verts[:k0]
    return cen, verts, C.hexagon_triangles(n)


def anchors(n):
    cen, verts, _ = hexagon_info(n)
    assert len(verts) == 6
    unit = lambda q: np.array(q) / math.hypot(*q)
    eyes = {c: dict(c=tuple(unit(verts[k]) * (n + 1.45)), m=tuple((-unit(verts[k])[1], unit(verts[k])[0])))
            for c, k in ((1, 0), (2, 2), (3, 4))}
    beacons = [dict(c=tuple(unit(verts[k]) * (n + 1.0)), m=tuple((-unit(verts[k])[1], unit(verts[k])[0]))) for k in (1, 3, 5)]
    return eyes, beacons


def layout(h):
    """Lenses of a stack: one per lozenge, canonical order (radius, angle). The first two are calibration lenses."""
    n = len(h); L = C.lozenges(h)
    cs = []
    for t, pts in L:
        xy = np.array([P(*p) for p in pts]); cs.append((t, xy.mean(0), pts))
    cen = np.mean([c for _, c, _ in cs], axis=0)
    lenses = []
    for t, c, pts in cs:
        c = c - cen; lenses.append(dict(t=t, c=tuple(c), m=tuple(np.array(SHORT[t]) / math.hypot(*SHORT[t])), pts=pts))
    lenses.sort(key=lambda q: (round(math.hypot(*q['c']), 3), math.atan2(q['c'][1], q['c'][0])))
    return lenses


def keystream(count, bpc, key):
    """SHA-256 in counter mode, `bpc` bits per symbol.  The key string is '<N>|<passphrase>'."""
    need = count * bpc; stream = bytearray(); ctr = 0
    while len(stream) * 8 < need:
        stream += hashlib.sha256(key.encode() + b'|' + ctr.to_bytes(4, 'big')).digest(); ctr += 1
    bits = np.unpackbits(np.frombuffer(bytes(stream), dtype=np.uint8))[:need].tolist()
    return [int(''.join(map(str, bits[i * bpc:(i + 1) * bpc])), 2) for i in range(count)]


def capacity(n, bpc=1):
    return min(255, (3 * n * n - 2) * S * bpc // 8)


def symmetric_stack(n, sym_id):
    """The `sym_id`-th mirror-symmetric stack (h[i][j] == h[j][i]); returns the general tiling number N.
    There are SymCodec(n).count of them (4 751 252 480 at n=7, 32.1 bits)."""
    from functools import lru_cache
    h = sym_codec(n).unrank(sym_id)
    return codec(n).rank(h)


_sym = {}


def sym_codec(n):
    if n not in _sym:
        _sym[n] = C.SymCodec(n)
    return _sym[n]


def named_stack(n, kind):
    """A chosen, artful tiling instead of a hashed one; returns its number N (so the arrangement itself is the key)."""
    f = {'pyramid': lambda i, j: max(0, n - i - j - (0 if n % 2 else 0) - 0),
         'cube': lambda i, j: n,
         'steps': lambda i, j: max(0, n - max(i, j)),
         'terraces': lambda i, j: max(0, (n - i - j + 1) // 2 * 2 - (1 if (i + j) % 2 else 0)),
         'valley': lambda i, j: max(0, n - 1 - (i + j) // 2 * 1) if (i + j) < n else 0}[kind]
    h = tuple(tuple(min(n, f(i, j)) for j in range(n)) for i in range(n))
    for i in range(n):                                              # make it a legal plane partition
        for j in range(n):
            if i and h[i][j] > h[i - 1][j]:
                h = tuple(tuple(h[a][b] if (a, b) != (i, j) else h[i - 1][j] for b in range(n)) for a in range(n))
            if j and h[i][j] > h[i][j - 1]:
                h = tuple(tuple(h[a][b] if (a, b) != (i, j) else h[i][j - 1] for b in range(n)) for a in range(n))
    assert C.is_plane_partition(h, n), kind
    return codec(n).rank(h)


class SCode:
    pass


def build(payload, N=None, n=7, bpc=1, passphrase=''):
    payload = payload.encode() if isinstance(payload, str) else payload
    cd = codec(n)
    N = (int.from_bytes(hashlib.sha256(payload + b'seed').digest(), 'big') % cd.count) if N is None else N
    h = cd.unrank(N); lay = layout(h)
    m = bytes([len(payload)]) + payload; m += binascii.crc_hqx(m, 0xFFFF).to_bytes(2, 'big')
    nsyms = (len(lay) - 2) * S; nb = min(255, nsyms * bpc // 8)
    if nb < len(m) + 6:
        raise ValueError('payload too large for n=%d' % n)
    cw = bytes(reedsolo.RSCodec(nb - len(m)).encode(m))
    bits = np.unpackbits(np.frombuffer(cw, dtype=np.uint8)).tolist(); bits += [0] * (nsyms * bpc - len(bits))
    w = keystream(nsyms, bpc, '%d|%s' % (N, passphrase)); levels = {}
    levels[0] = [3, 2, 1]; levels[1] = [0, 0, 0]
    for d in range(len(lay) - 2):
        lv = []
        for j in range(S):
            q = d * S + j; v = 0
            for b in range(bpc):
                v = (v << 1) | bits[q * bpc + b]
            v ^= w[q]; lv.append((3 if v else 0) if bpc == 1 else H.GRAY2LEVEL[v])
        levels[d + 2] = lv
    s = SCode(); s.n, s.N, s.h, s.lay, s.levels, s.bpc, s.payload = n, N, h, lay, levels, bpc, payload
    s.symmetric = all(h[i][j] == h[j][i] for i in range(n) for j in range(n))
    return s


# ------------------------------------------------------------------ art
def style(code, pal_name='pearl', faces=None):
    pal = H.PALS[pal_name]; n, lay = code.n, code.lay
    ext = n + 3.3; Rm = n + 2.75
    cv = H.Canvas(ext, pal.paper)
    inks = V.zone_inks(pal, pal_name); gold = pal.deco(pal.named['gold'])
    tint_names = V.TINTS[pal_name]
    cen = hexagon_info(n)[0]
    for L in lay:
        pts = [tuple(np.array(P(*p)) - cen) for p in L['pts']]
        order = sorted(pts, key=lambda q: math.atan2(q[1] - L['c'][1], q[0] - L['c'][0]))
        base = pal.named[tint_names[INKIDX[L['t']]]]
        f = SHADE[L['t']]
        col = H.mix(pal.paper, base, 1.0); col = H.mix(pal.paper, inks[INKIDX[L['t']]], f * 0.0 + f)  # luminance-controlled by ink fraction
        hue = H.mix(col, base, 0.55); hue = _match_fraction(pal, hue, f)
        cv.poly(order, fill=hue, a=1.0)
    for a in range(-n - 4, n + 5):                          # flower of life circles on the same lattice
        for b in range(-n - 4, n + 5):
            x, y = P(a, b); x, y = x - cen[0], y - cen[1]
            if math.hypot(x, y) > n + 3.2:
                continue
            for run in H.clip_runs(H._circle_pts(x, y, 1.0, 120), Rm - 0.05):
                if len(run) > 1:
                    far = sum(math.hypot(*p) for p in run) / len(run) > n + 0.2
                    cv.line(run, gold, 0.02, 0.35 if far else 0.8)
    tone = lambda l, t: H.mix(pal.paper, inks[INKIDX[t]], H.TONE[l])
    for d, L in enumerate(lay):
        for j, l in enumerate(code.levels[d]):
            if l:
                s0, s1 = SHELL * j / S, SHELL * (j + 1) / S
                cv.shape(V.lens_poly(L['c'], L['m'], s1), [V.lens_poly(L['c'], L['m'], s0)] if j else [], tone(l, L['t']))
    eyes, beac = anchors(n)
    for t, e in eyes.items():
        for b0, b1 in V.EYE_BANDS[t]:
            cv.shape(V.lens_poly(e['c'], e['m'], b1), [V.lens_poly(e['c'], e['m'], b0)] if b0 > 0 else [], pal.ink)
    for e in beac:
        cv.shape(V.lens_poly(e['c'], e['m'], BEACON_R), [], pal.ink)
    _, verts, _ = hexagon_info(n)
    cv.poly(verts, stroke=gold, sw=0.025)
    # --- Rosetta ring: the stack's own number N spelled in binary (rim_ticks(n) ticks: 72, or 73 at n=8; MSB first from 12 o'clock, clockwise;
    #     long tick = 1, short tick = 0) so a reader with no software can verify the picture by re-deriving the stack.
    cv.poly(H._circle_pts(0, 0, Rm, 288), stroke=gold, sw=0.05)
    cv.poly(H._circle_pts(0, 0, Rm - 0.11, 288), stroke=gold, sw=0.02)
    r0 = Rm + 0.17
    cv.poly(H._circle_pts(0, 0, r0, 288), stroke=gold, sw=0.02)
    K = rim_ticks(n)
    if code.N < 0 or code.N >= codec(n).count:
        raise ValueError('stack number does not fit the rim')
    bits = bin(code.N)[2:].zfill(K)
    if len(bits) != K:
        raise ValueError('stack number does not fit the rim')
    for i, b in enumerate(bits):
        a = -math.pi / 2 + 2 * math.pi * (i + 0.5) / K; L = 0.34 if b == '1' else 0.12
        cv.line([(r0 * math.cos(a), r0 * math.sin(a)), ((r0 + L) * math.cos(a), (r0 + L) * math.sin(a))], gold, 0.07 if b == '1' else 0.05)
    cv.circle(0.0, -(Rm - 0.05), 0.05, fill=gold)                     # start marker (12 o'clock), just inside the ring
    return cv, pal


def _match_fraction(pal, col, f):
    """Return `col` adjusted so its brightness sits at fraction f of the paper->ink contrast."""
    gp, gi = H.gray(pal.paper), H.gray(pal.ink); target = gp + (gi - gp) * f; gc = H.gray(col)
    if abs(gc - target) < .5:
        return col
    tgt = (255, 255, 255) if target > gc else (0, 0, 0); gt = H.gray(tgt)
    return H.mix(col, tgt, (target - gc) / (gt - gc))


# ------------------------------------------------------------------ decoder
def _tri_pts(kind, a):
    u, v = a
    return [(u, v), (u + 1, v), (u + 1, v + 1)] if kind == 'a' else [(u, v), (u, v + 1), (u + 1, v + 1)]


PARTNER = {('a', 'z'): lambda u, v: ('b', (u, v)), ('b', 'z'): lambda u, v: ('a', (u, v)),
           ('b', 'x'): lambda u, v: ('a', (u, v + 1)), ('a', 'x'): lambda u, v: ('b', (u, v - 1)),
           ('a', 'y'): lambda u, v: ('b', (u + 1, v)), ('b', 'y'): lambda u, v: ('a', (u - 1, v))}


def tiling_from_labels(labels, n):
    """labels: {(kind,(u,v)): 'x'|'y'|'z'} for all 6n^2 triangles -> lozenge list, or None if the labels contradict."""
    L, done = [], set()
    for (k, a), t in labels.items():
        if (k, a) in done:
            continue
        pk, pa = PARTNER[(k, t)](*a)
        if labels.get((pk, pa)) != t:
            return None
        done |= {(k, a), (pk, pa)}
        L.append((t, sorted(set(_tri_pts(k, a)) | set(_tri_pts(pk, pa)))))
    return L if len(L) == 3 * n * n else None


def best_tiling(vals, mu, n):
    """Maximum-likelihood tiling: every tiling is a perfect matching between 'a' and 'b' triangles, and each possible
    pair has a type (z/x/y) with a known expected face shade.  Solve the assignment problem exactly (Hungarian)."""
    from scipy.optimize import linear_sum_assignment
    A_ = sorted(k for k in vals if k[0] == 'a'); B_ = sorted(k for k in vals if k[0] == 'b'); bi = {k: i for i, k in enumerate(B_)}
    if len(A_) != len(B_):
        return None
    BIG = 1e9; cost = np.full((len(A_), len(B_)), BIG)
    for i, (k, a) in enumerate(A_):
        for t in 'zxy':
            pk, pa = PARTNER[('a', t)](*a)
            j = bi.get((pk, pa))
            if j is not None:
                cost[i, j] = (vals[(k, a)] - mu[t]) ** 2 + (vals[(pk, pa)] - mu[t]) ** 2
    r, c = linear_sum_assignment(cost)
    if cost[r, c].max() >= BIG:
        return None
    L = []
    for i, j in zip(r, c):
        (k, a), (pk, pa) = A_[i], B_[j]
        t = next(t for t in 'zxy' if PARTNER[('a', t)](*a) == (pk, pa))
        L.append((t, sorted(set(_tri_pts(k, a)) | set(_tri_pts(pk, pa)))))
    return L if len(L) == 3 * n * n else None


def _find_eyes(g, mode, relaxed=False):
    blur = cv2.GaussianBlur(g, (0, 0), 1.0)
    if mode == 'otsu':
        _, bw = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    elif mode == 'range':
        lo, hi = np.percentile(blur, 3), np.percentile(blur, 97)
        _, bw = cv2.threshold(blur, lo + 0.45 * (hi - lo), 255, cv2.THRESH_BINARY_INV)
    else:
        bw = cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, (min(g.shape) // 8) | 1, 10)
    cnts, hier = cv2.findContours(bw, cv2.RETR_TREE, cv2.CHAIN_APPROX_NONE)
    if hier is None:
        return None
    hier = hier[0]; N = len(cnts); cand, comps = [], []
    cap = 0.1 * g.shape[0] * g.shape[1]
    for i in range(N):
        d, p = 0, hier[i][3]
        while p != -1:
            d += 1; p = hier[p][3]
        if d % 2 or len(cnts[i]) < 8:
            continue
        c = cnts[i]; Ar = cv2.contourArea(c)
        if Ar < 12:
            continue
        mo = cv2.moments(c)
        if mo['m00'] == 0:
            continue
        xy = (mo['m10'] / mo['m00'], mo['m01'] / mo['m00']); comps.append((xy[0], xy[1], Ar))
        if 200 <= Ar <= cap:
            HA = cv2.contourArea(cv2.convexHull(c))
            if HA > 0 and Ar / HA > 0.88:
                Ly = H._layers(hier, i)
                if Ly in (1, 2, 3):
                    cand.append(dict(A=Ar, xy=xy, L=Ly))
    by = {L: sorted([c for c in cand if c['L'] == L], key=lambda c: -c['A'])[:40] for L in (1, 2, 3)}
    best, bs = None, 1e9
    ar_lo, ar_hi, sp_max = (0.1, 10.0, 3.5) if relaxed else (0.3, 3.3, 1.6)     # relaxed: tolerate strong perspective
    ranked = []
    for b in by[2]:
        for c in by[3]:
            if not ar_lo < b['A'] / c['A'] < ar_hi:
                continue
            for a in by[1]:
                if not ar_lo < a['A'] / b['A'] < ar_hi:
                    continue
                pts = [a['xy'], b['xy'], c['xy']]
                sd = [math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2]), math.dist(pts[0], pts[2])]
                spread = max(sd) / min(sd)
                if spread > sp_max:
                    continue
                score = (spread - 1) + abs(math.log(b['A'] / c['A'])) + abs(math.log(a['A'] / b['A']))
                if relaxed:                                              # true eyes are the largest ring-blobs: reward area
                    score = 0.5 * score - 0.8 * math.log(a['A'] + b['A'] + c['A'])
                ranked.append((score, (a, b, c)))
                if score < bs:
                    bs, best = score, (a, b, c)
    if relaxed:
        ranked.sort(key=lambda t: t[0])
        return ([t[1] for t in ranked[:4]], comps) if ranked else None
    return (best, comps) if best else None


def _classify(can, n, tris, s, size):
    pr = 2; yy, xx = np.mgrid[-pr:pr + 1, -pr:pr + 1]; disc = (xx * xx + yy * yy) <= pr * pr

    def at(p):
        cx, cy = int(round(size / 2 + p[0] * s)), int(round(size / 2 + p[1] * s))
        patch = can[cy - pr:cy + pr + 1, cx - pr:cx + pr + 1]
        return float(patch[disc].mean()) if patch.shape == disc.shape else 128.0
    cen = hexagon_info(n)[0]; vals = {}
    ink_cut = 0.55 * float(np.percentile(can, 90))                    # ink / eyes are far darker than any face
    for key in tris:
        q = [np.array(P(*p)) - cen for p in _tri_pts(*key)]; g = sum(q) / 3
        poly = np.array([[size / 2 + (g[0] + 0.86 * (qi[0] - g[0])) * s, size / 2 + (g[1] + 0.86 * (qi[1] - g[1])) * s] for qi in q], np.int32)
        x0, y0 = poly.min(0); x1, y1 = poly.max(0) + 1
        m = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.fillPoly(m, [poly - [x0, y0]], 1)
        px = can[y0:y1, x0:x1][m > 0]; px = px[px > ink_cut]
        vals[key] = float(np.median(px)) if len(px) >= 15 else 128.0
    arr = np.array(list(vals.values()))
    cs = np.percentile(arr, [10, 50, 90]).astype(float)
    for _ in range(12):
        asg = np.argmin(np.abs(arr[:, None] - cs[None]), 1)
        cs = np.array([arr[asg == k].mean() if (asg == k).any() else cs[k] for k in range(3)])
    order = np.argsort(-cs)                                   # brightest -> darkest = z, x, y
    name = {int(order[0]): 'z', int(order[1]): 'x', int(order[2]): 'y'}
    labels = {key: name[int(a)] for key, a in zip(vals.keys(), asg)}
    mu = {'z': float(cs[order[0]]), 'x': float(cs[order[1]]), 'y': float(cs[order[2]])}
    return labels, cs, vals, mu


def _paper_surface(can, n, s, size, cell=30):
    """Smooth quadratic estimate of the paper brightness, fitted to the clean margin around the hexagon only,
    so the shaded faces cannot bias it."""
    nb = size // cell; xs, ys, vs = [], [], []
    for by in range(nb):
        for bx in range(nb):
            cx, cy = (bx + .5) * cell - size / 2, (by + .5) * cell - size / 2
            r = math.hypot(cx, cy) / s
            if n + 1.0 < r < n + 2.5:
                blk = can[by * cell:(by + 1) * cell, bx * cell:(bx + 1) * cell]
                xs.append(cx / s); ys.append(cy / s); vs.append(float(np.percentile(blk, 85)))
    xs, ys, vs = map(np.array, (xs, ys, vs))
    M = np.stack([np.ones_like(xs), xs, ys, xs * xs, xs * ys, ys * ys], 1)
    coef = np.linalg.lstsq(M, vs, rcond=None)[0]
    gy, gx = np.mgrid[0:size, 0:size]; X = (gx - size / 2) / s; Y = (gy - size / 2) / s
    return coef[0] + coef[1] * X + coef[2] * Y + coef[3] * X * X + coef[4] * X * Y + coef[5] * Y * Y




def _hex_score(Hb, comps, n, eye_px, shape):
    """Model-selection score for a candidate homography: how many lens-sized blobs fall inside the predicted hexagon.
    Returns -1 for implausible geometry (eyes inside the hexagon, hexagon mostly outside the image, near-singular map)."""
    hull = np.float32(hexagon_info(n)[1])                            # the six hexagon vertices, centred (phys coords)
    try:
        wh = cv2.perspectiveTransform(hull[None].astype(np.float32), Hb)[0]
    except cv2.error:
        return -1
    if not np.isfinite(wh).all():
        return -1
    sc = H._local_scale(Hb)
    if not np.isfinite(sc) or sc < 2:
        return -1
    h_img, w_img = shape[:2]
    if (wh[:, 0] < -0.3 * w_img).any() or (wh[:, 0] > 1.3 * w_img).any() or (wh[:, 1] < -0.3 * h_img).any() or (wh[:, 1] > 1.3 * h_img).any():
        return -1
    poly = wh.astype(np.float32).reshape(-1, 1, 2)
    for e in eye_px:
        if cv2.pointPolygonTest(poly, (float(e[0]), float(e[1])), False) > 0:
            return -1
    la = V.LENS_K * sc * sc
    cnt = 0
    for c in comps:
        if 0.03 * la < c[2] < 2.5 * la and cv2.pointPolygonTest(poly, (float(c[0]), float(c[1])), False) > 0:
            cnt += 1
    return cnt

def _attempt(g, comps, eye_px, n, bpc, passphrase, dbg=False):
    eyes, beac = anchors(n)
    phys_eye = np.float32([eyes[t]['c'] for t in (1, 2, 3)])
    Hm = np.vstack([cv2.getAffineTransform(phys_eye, np.float32(eye_px)), [0, 0, 1]]); rpx = H._local_scale(Hm)
    barea = V.LENS_K * BEACON_R ** 2 * rpx ** 2                      # expected pixel area of a beacon
    bp = np.float32([b['c'] for b in beac]); pred = cv2.perspectiveTransform(bp[None], Hm)[0]
    cands = [np.float32([c[:2] for c in comps if 0.12 * barea < c[2] < 6.0 * barea and math.dist(c[:2], pred[k]) < 5.0 * rpx])
             for k in range(3)]
    import itertools
    opts = [[None] + sorted(range(len(cd)), key=lambda q: math.dist(cd[q], pred[k]))[:7] for k, cd in enumerate(cands)]
    best_fit, best_res, best_key = None, 1e9, None
    for combo in itertools.product(*opts):
        use = [k for k in range(3) if combo[k] is not None]
        if not use:
            continue
        src = np.vstack([phys_eye, bp[use]]); dst = np.vstack([np.float32(eye_px), np.float32([cands[k][combo[k]] for k in use])])
        if len(src) < 4:
            continue
        Hb, _ = cv2.findHomography(src, dst, 0)
        if Hb is None:
            continue
        res = float(np.mean(np.linalg.norm(cv2.perspectiveTransform(src[None], Hb)[0] - dst, axis=1))) / rpx
        res += 0.12 * (3 - len(use))                                 # prefer using more beacons
        if res > 0.6:
            continue
        sc_ = _hex_score(Hb, comps, n, eye_px, g.shape)              # evidence not used by the fit: lens blobs inside the predicted hexagon
        key = (sc_, -res)
        if best_fit is None or key > best_key:
            best_res, best_fit, best_key = res, Hb, key
    if DBG:
        print('   beacon fit residual', round(best_res, 3))
    if best_fit is not None and best_res < 0.5:
        Hm = best_fit; rpx = H._local_scale(Hm)
    s = 60; size = int(2 * (n + 3.0) * s)
    tris = list(hexagon_info(n)[2])

    def warp_norm(Hm_):
        T = np.array([[s, 0, size / 2], [0, s, size / 2], [0, 0, 1]], float)
        try:
            Mw = T @ np.linalg.inv(Hm_)
        except np.linalg.LinAlgError:
            return None
        r_ = H._local_scale(Hm_)
        gb = cv2.GaussianBlur(g, (0, 0), max(0.5, 0.35 * r_ / s)) if r_ > s else g
        can_ = cv2.warpPerspective(gb, Mw, (size, size), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        return np.clip(can_ / (_paper_surface(can_, n, s, size) + 1) * 255.0, 0, 255)

    best_L = None
    for _it in range(3):                                            # read tiling -> use it to refine the geometry -> read again
        can = warp_norm(Hm)
        if can is None:
            return None
        labels, cs, vals, mu = _classify(can, n, tris, s, size)
        if cs.max() - cs.min() < 20:
            return None
        L = best_tiling(vals, mu, n)
        if L is None:
            return None
        if _it == 2:
            break
        cen_h = hexagon_info(n)[0]
        pc = np.float32([np.mean([np.array(P(*p)) for p in pts_], axis=0) - cen_h for _, pts_ in L])
        scale_now = H._local_scale(Hm)
        blobs = np.float32([c[:2] for c in comps if 0.03 * scale_now ** 2 < c[2] < 1.6 * V.LENS_K * scale_now ** 2])
        if len(blobs) < 20:
            break
        from scipy.spatial import cKDTree
        tr = cKDTree(blobs); pp = cv2.perspectiveTransform(pc[None], Hm)[0]; dd, ii = tr.query(pp)
        ok = dd < 0.6 * scale_now
        if DBG:
            print('   refine: blobs', len(blobs), 'matched', int(ok.sum()))
        if ok.sum() < 20:
            break
        Hn, inl = cv2.findHomography(pc[ok], blobs[ii[ok]], cv2.RANSAC, 0.2 * scale_now)
        if DBG:
            print('   inliers', None if inl is None else int(inl.sum()))
        if Hn is None or inl.sum() < 15:
            break
        Hm = Hn
    can_final = can
    can = can_final
    cands = []
    h0 = C.read_picture(L, n)
    if C.is_plane_partition(h0, n) and C.tiling_ok(h0):
        cands.append(codec(n).rank(h0))
    rimN = _read_rim(g, Hm, n, s)
    legacy = None
    if rim_ticks(n) != 72 and rimN not in cands:                 # codes printed by 0.1.0 used 72 ticks at every n
        legacy = _read_rim(g, Hm, n, s, ticks=72)
        if legacy is not None and legacy in cands:
            rimN = legacy
    if rimN is not None and rimN not in cands:
        cands.append(rimN)                                          # redundancy: the Rosetta rim spells N a second time
    if legacy is not None and legacy not in cands:
        cands.append(legacy)
    if not cands:
        return None

    def _finish(N):
        h = codec(n).unrank(N); lay = layout(h)
        is_sym = all(h[i][j] == h[j][i] for i in range(n) for j in range(n))
        sym_id = sym_codec(n).rank(h) if is_sym else None
        pr = max(2, int(0.075 * s)); yy, xx = np.mgrid[-pr:pr + 1, -pr:pr + 1]; disc = (xx * xx + yy * yy) <= pr * pr

        def at(p):
            cx, cy = int(round(size / 2 + p[0] * s)), int(round(size / 2 + p[1] * s))
            patch = can[cy - pr:cy + pr + 1, cx - pr:cx + pr + 1]
            return float(patch[disc].mean()) if patch.shape == disc.shape else 128.0

        def shells(L):
            c, m = L['c'], L['m']; M = (-m[1], m[0]); out = []
            for j in range(S):
                tj = (SQ3 / 2) * SHELL * (j + 0.5) / S
                out.append((at((c[0] + M[0] * tj, c[1] + M[1] * tj)) + at((c[0] - M[0] * tj, c[1] - M[1] * tj))) / 2)
            return out
        a, b = shells(lay[0]), shells(lay[1])
        m3, m2, m1, m0 = a[0], a[1], a[2], float(np.mean(b))
        if not (m0 - m3 > 50 and (bpc == 1 or (m3 + 4 < m2 and m2 + 4 < m1 and m1 + 4 < m0))):
            return dict(N=N, n=n, payload=None, note='tiling read, shells unreadable')
        mm = np.array([m0, m1, m2, m3]); vals = np.array([v for Lx in lay[2:] for v in shells(Lx)])
        if bpc == 2:
            syms = [H.LEVEL2SYM[int(v)] for v in np.argmin(np.abs(vals[:, None] - mm[None, :]), 1)]
        else:
            syms = [1 if abs(v - m3) < abs(v - m0) else 0 for v in vals]
        w = keystream(len(syms), bpc, '%d|%s' % (N, passphrase)); bits = []
        for sy, wv in zip(syms, w):
            sy ^= wv
            for q in range(bpc - 1, -1, -1):
                bits.append((sy >> q) & 1)
        nb = min(255, len(syms) * bpc // 8)
        by = bytearray(int(''.join(map(str, bits[i * 8:i * 8 + 8])), 2) for i in range(nb))
        for nsym in range(nb - 2, 5, -1):
            try:
                msg, _, errs = reedsolo.RSCodec(nsym).decode(bytes(by))
            except reedsolo.ReedSolomonError:
                continue
            msg = bytes(msg); ln = msg[0] if msg else 0
            if len(msg) >= ln + 3 and binascii.crc_hqx(msg[:1 + ln], 0xFFFF).to_bytes(2, 'big') == msg[1 + ln:3 + ln]:
                return dict(N=N, n=n, payload=msg[1:1 + ln], corrected=len(errs), bpc=bpc, symmetric=is_sym, sym_id=sym_id)
        return dict(N=N, n=n, payload=None, note='tiling read; shells locked or damaged (wrong passphrase?)')

    first = None
    for N in cands:
        r = _finish(N)
        if r is not None:
            r['rim_ok'] = (rimN == N or legacy == N)                   # tiling agrees with the independently read rim number
        if r and r.get('payload') is not None:
            r['from_rim'] = (N != cands[0]) or (len(cands) == 1 and r['rim_ok'] and C.read_picture(L, n) != codec(n).unrank(N))
            return r
        first = first or r
    return first

def _read_rim(g, Hm, n, s, ticks=None):
    """Read the rim_ticks(n) Rosetta ticks (long tick = 1) with a dedicated wide warp; None if not a valid stack number for n."""
    size = int(2 * (n + 4.2) * s)
    T = np.array([[s, 0, size / 2], [0, s, size / 2], [0, 0, 1]], float)
    try:
        Mw = T @ np.linalg.inv(Hm)
    except np.linalg.LinAlgError:
        return None
    r_ = H._local_scale(Hm)
    gb = cv2.GaussianBlur(g, (0, 0), max(0.5, 0.35 * r_ / s)) if r_ > s else g
    can = cv2.warpPerspective(gb, Mw, (size, size), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    r0 = n + 2.75 + 0.17

    def at(r, a):
        x = int(round(size / 2 + r * math.cos(a) * s)); y = int(round(size / 2 + r * math.sin(a) * s))
        return float(can[y - 1:y + 2, x - 1:x + 2].mean())
    sig = []
    K = ticks or rim_ticks(n)
    for i in range(K):
        a = -math.pi / 2 + 2 * math.pi * (i + 0.5) / K
        sig.append(-at(r0 + 0.25, a))                              # long tick present -> darker than paper
    sig = np.array(sig); lo, hi = np.percentile(sig, 3), np.percentile(sig, 97); thr = (lo + hi) / 2
    if hi - lo < 12:
        return None
    N = int(''.join('1' if v > thr else '0' for v in sig), 2)
    return N if N < codec(n).count else None


def _load(img):
    """An image path or array -> array; a path that cannot be read raises a clear error instead of failing later."""
    if isinstance(img, (str, os.PathLike)):
        p = os.fspath(img)
        a = cv2.imread(p, cv2.IMREAD_COLOR)
        if a is None:
            raise FileNotFoundError(f'could not read an image from {p!r}')
        return a
    return img


def decode_image(img, passphrase=''):
    img = _load(img)
    g0 = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if img.ndim == 3 else img
    h, w = g0.shape
    if max(h, w) > 1800:
        f = 1800 / max(h, w); g0 = cv2.resize(g0, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    partial = None
    for invert in (False, True):
        g = 255 - g0 if invert else g0
        for relaxed in (False, True):                                  # strict eye triple first; perspective-tolerant search only if that fails
          if relaxed and partial is not None and partial.get('rim_ok'):
              return partial                                           # geometry verified by the rim: only the key/payload is missing
          for mode in ('otsu', 'range', 'adaptive'):
            r = _find_eyes(g, mode, relaxed)
            if not r:
                continue
            triples, comps = (r[0], r[1]) if relaxed else ([r[0]], r[1])
            for (a, b, c) in triples:
                eye_px = [a['xy'], b['xy'], c['xy']]
                rest = math.sqrt(np.mean([a['A'], b['A'], c['A']]) / V.EYE_AREA)
                side = np.mean([math.dist(eye_px[0], eye_px[1]), math.dist(eye_px[1], eye_px[2]), math.dist(eye_px[0], eye_px[2])]) / rest
                n0 = side / SQ3 - 1.45
                ns = sorted(range(3, 9), key=lambda q: abs(q - n0))[: (6 if relaxed else 3)] if relaxed else \
                    [q for q in sorted({int(round(n0)) + d for d in (0, -1, 1)}, key=lambda q: abs(q - n0)) if 3 <= q <= 8]
                for n in ns:
                    for bpc in ((1,) if relaxed else (1, 2)):
                        out = _attempt(g, comps, eye_px, n, bpc, passphrase)
                        if out and out.get('payload') is not None:
                            out['inverted'] = invert; return out
                        if out and out.get('rim_ok'):                    # geometry confirmed by the independent rim number; payload locked/damaged
                            out['inverted'] = invert; return out
                        if out and partial is None:
                            partial = out
    return partial


def main():
    ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest='cmd', required=True)
    e = sub.add_parser('encode'); e.add_argument('text'); e.add_argument('-o', default='stack'); e.add_argument('--style', default='pearl')
    e.add_argument('--n', type=int, default=7); e.add_argument('--seed', type=int, default=None); e.add_argument('--passphrase', default='')
    e.add_argument('--size', type=int, default=2000)
    d = sub.add_parser('decode'); d.add_argument('file'); d.add_argument('--passphrase', default='')
    a = ap.parse_args()
    if a.cmd == 'encode':
        code = build(a.text, a.seed, a.n, 1, a.passphrase); cv, _ = style(code, a.style); H.raster(cv, a.size).save(a.o + '.png')
        print('n=%d  tiling number N=%d (of %d, %.1f bits)' % (code.n, code.N, codec(code.n).count, math.log2(codec(code.n).count)))
    else:
        try:
            r = decode_image_robust(a.file, a.passphrase)
        except FileNotFoundError as err:
            sys.exit(f'error: {err}')
        print(r if r else 'no code found')




def _undistort(img, k1):
    """Approximate inverse of radial lens distortion with coefficient k1 (positive = barrel)."""
    h, w = img.shape[:2]; cx, cy = w / 2, h / 2; f = float(np.hypot(cx, cy))
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = (x - cx) / f, (y - cy) / f; s = 1 - k1 * (dx * dx + dy * dy)
    return cv2.remap(img, (cx + dx * s * f).astype(np.float32), (cy + dy * s * f).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def decode_image_robust(img, passphrase='', k1s=(0.1, -0.1, 0.2, -0.2, 0.3, -0.3)):
    """decode_image, retried on failure with a few radial-distortion corrections (wide-angle phone lenses)."""
    a = _load(img)
    r = decode_image(a, passphrase)
    if r and (r.get('payload') is not None or r.get('rim_ok')):
        return r                     # read cleanly; if the rim confirms N but shells stay locked, undistorting won't change that
    for k in k1s:
        r2 = decode_image(_undistort(a, k), passphrase)
        if r2 and r2.get('payload') is not None:
            r2['k1'] = k
            return r2
    return r


if __name__ == '__main__':
    main()
