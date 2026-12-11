#!/usr/bin/env python
"""
VESICA CODE  -  data carried by the vesica piscis itself.

GEOMETRY   The flower-of-life lattice (circles of radius 1 on a triangular lattice) is tiled with
           lens-shaped vesicae in the "tumbling cubes" lozenge pattern. Every lens is exactly a
           lens the flower of life already draws (intersection of two neighbouring circles); its
           tips sit on lattice nodes. A hexagon of side n holds 3n^2 lenses in 3 orientations.
DATA       Inside each lens: S nested, self-similar vesica SHELLS (like leaf rings). Whether a
           shell is inked is the data (1 bit/shell; or 4 ink tones = 2 bits/shell in --dense mode).
ANCHORS    Three large nested vesicae (1, 2 and 3 ink rings) sit at alternate hexagon corners;
           three solid lenses mark the other corners; two lenses calibrate the ink tones.
ART        Everything that is not ink is free: tints, gold line work, extra geometry. Colours are
           clamped to the paper side of the ink/paper midpoint so the decoder never mistakes
           decoration for data.
"""
import math, binascii, argparse, sys
import numpy as np
import cv2
import reedsolo
from scipy.spatial import cKDTree
import hexcode as H

DEBUG = False
ACCEPT = None      # optional callback(vals, mm, n, S) -> result; lets other framings reuse the geometry stage
SQ3 = math.sqrt(3)
DIRS = [(math.cos(math.radians(60 * k)), math.sin(math.radians(60 * k))) for k in range(6)]
SHELL_MAX = 0.66                       # outermost data shell, in lens scale (1.0 = full vesica)
LENS_K = 2 * math.pi / 3 - SQ3 / 2     # lens area = LENS_K * s^2  (circle radius 1 at scale 1)
EYE_BANDS = {1: [(1.17, 1.40)],
             2: [(1.17, 1.40), (0.0, 0.94)],
             3: [(1.17, 1.40), (0.71, 0.94), (0.0, 0.48)]}
EYE_AREA = LENS_K * 1.40 ** 2


# ------------------------------------------------------------------ layout
def _zone(z):
    k = (0, 2, 4)[z]
    return DIRS[k], DIRS[(k + 2) % 6], DIRS[(k + 1) % 6]     # u, v, minor axis (short diagonal)


def vlayout(n):
    lenses, index = [], {}
    for z in range(3):
        u, v, m = _zone(z)
        for i in range(n):
            for j in range(n):
                c = ((i + .5) * u[0] + (j + .5) * v[0], (i + .5) * u[1] + (j + .5) * v[1])
                index[(z, i, j)] = len(lenses)
                lenses.append(dict(z=z, i=i, j=j, c=c, m=m))
    eyes, eyeblock = {}, set()
    for z in range(3):
        u, v, m = _zone(z)
        eyes[z + 1] = dict(c=((n - 1) * u[0] + v[0], (n - 1) * u[1] + v[1]), m=m, z=z)
        for i in (n - 2, n - 1):
            for j in (0, 1):
                eyeblock.add(index[(z, i, j)])
    beacons = [index[(z, n - 1, n - 1)] for z in range(3)]
    cal = [index[(0, 0, 0)], index[(0, 1, 0)]]
    reserved = eyeblock | set(beacons) | set(cal)
    data = [t for t in range(len(lenses)) if t not in reserved]
    data.sort(key=lambda t: (round(math.hypot(*lenses[t]['c']), 3), math.atan2(lenses[t]['c'][1], lenses[t]['c'][0])))
    return dict(n=n, lenses=lenses, index=index, eyes=eyes, eyeblock=eyeblock, beacons=beacons, cal=cal,
                reserved=reserved, data=data)


def lens_poly(c, m, s, npts=36):
    A = (c[0] - m[0] * s / 2, c[1] - m[1] * s / 2); B = (c[0] + m[0] * s / 2, c[1] + m[1] * s / 2)
    d = math.atan2(B[1] - A[1], B[0] - A[0])
    return H.arc(A[0], A[1], s, d - math.pi / 3, d + math.pi / 3, npts) + \
        H.arc(B[0], B[1], s, d + 2 * math.pi / 3, d + 4 * math.pi / 3, npts)


def capacity(n, S, bpc):
    return min(255, (3 * n * n - 17) * S * bpc // 8)


def choose_n(k, S, bpc, ecc):
    need = k + max(6, math.ceil(k * ecc))
    for n in range(4, 26):
        if capacity(n, S, bpc) >= need:
            return n
    raise ValueError('payload too large')


class VCode:
    def __init__(s, n, S, bpc, levels, lay, payload, nbytes):
        s.n, s.S, s.bpc, s.levels, s.lay, s.payload, s.nbytes = n, S, bpc, levels, lay, payload, nbytes


def build(payload, bpc=1, S=3, ecc=0.5, n=None):
    if isinstance(payload, str):
        payload = payload.encode()
    if len(payload) > 200 or S < 3:
        raise ValueError('payload max 200 bytes, shells >= 3')
    msg = bytes([len(payload)]) + payload
    msg += binascii.crc_hqx(msg, 0xFFFF).to_bytes(2, 'big')
    k = len(msg)
    n = n or choose_n(k, S, bpc, ecc)
    lay = vlayout(n)
    nsyms = len(lay['data']) * S
    nbytes = min(255, nsyms * bpc // 8)
    if nbytes < k + 4:
        raise ValueError('n too small')
    cw = bytes(reedsolo.RSCodec(nbytes - k).encode(msg))
    bits = np.unpackbits(np.frombuffer(cw, dtype=np.uint8)).tolist()
    bits += [0] * (nsyms * bpc - len(bits))
    w = H.whiten(nsyms, bpc)
    levels = {}
    for d, t in enumerate(lay['data']):
        lv = []
        for j in range(S):
            q = d * S + j
            v = 0
            for b in range(bpc):
                v = (v << 1) | bits[q * bpc + b]
            v ^= w[q]
            lv.append((3 if v else 0) if bpc == 1 else H.GRAY2LEVEL[v])
        levels[t] = lv
    levels[lay['cal'][0]] = ([3, 2, 1] + [3] * S)[:S]
    levels[lay['cal'][1]] = [0] * S
    for t in lay['beacons']:
        levels[t] = [3] * S
    return VCode(n, S, bpc, levels, lay, payload, nbytes)


# ------------------------------------------------------------------ rendering
ZONE_INKS = {'pearl': ('#171c45', '#3b1650', '#0f3d52'),     # navy / aubergine / deep teal
             'night': ('#efe6d2', '#f2c9d8', '#bfe9de'),     # cream / pale rose / pale mint
             'plum': ('#2b1450', '#4a1038', '#143a4a')}


def _match_gray(c, g):
    gc = H.gray(c)
    if abs(gc - g) < 0.5:
        return c
    tgt = (255, 255, 255) if g > gc else (0, 0, 0)
    gt = H.gray(tgt)
    return H.mix(c, tgt, (g - gc) / (gt - gc))


def zone_inks(pal, pal_name):
    # every zone ink has exactly the brightness of the base ink, so the decoder cannot tell them apart
    return [_match_gray(H.hexc(c), H.gray(pal.ink)) for c in ZONE_INKS[pal_name]]


TINTS = {'pearl': ('lav', 'sky', 'rose'), 'night': ('teal', 'violet', 'rose'), 'plum': ('rose', 'teal', 'violet')}


def style(code, pal_name='pearl', seed=1, faces=0.42, fol=True, under=None):
    pal = H.PALS[pal_name]; n, S, lay = code.n, code.S, code.lay
    Rm = n + 0.85
    cv = H.Canvas(Rm + 0.6, pal.paper)
    gold = pal.deco(pal.named['gold'])
    tints = [pal.deco(pal.named[k]) for k in TINTS[pal_name]]
    inks = zone_inks(pal, pal_name)
    tone = lambda l, z: H.mix(pal.paper, inks[z], H.TONE[l])
    for L in lay['lenses']:                                   # the three cube faces
        cv.poly(lens_poly(L['c'], L['m'], 1.0), fill=tints[L['z']], a=faces)
    if fol:                                                    # flower-of-life circles (= lens outlines)
        for a in range(-n - 3, n + 4):
            for b in range(-n - 3, n + 4):
                x, y = a * DIRS[0][0] + b * DIRS[1][0], a * DIRS[0][1] + b * DIRS[1][1]
                if math.hypot(x, y) > n + 2.1:
                    continue
                for run in H.clip_runs(H._circle_pts(x, y, 1.0, 120), Rm - 0.05):
                    if len(run) > 1:
                        far = sum(math.hypot(*p) for p in run) / len(run) > n + 0.15
                        cv.line(run, gold, 0.02, 0.5 if far else 0.95)
    if under:
        under(cv, gold, pal)
    for t, lv in code.levels.items():                          # data shells (ink)
        L = lay['lenses'][t]
        for j, l in enumerate(lv):
            if l:
                s0, s1 = SHELL_MAX * j / S, SHELL_MAX * (j + 1) / S
                cv.shape(lens_poly(L['c'], L['m'], s1), [lens_poly(L['c'], L['m'], s0)] if j else [], tone(l, L['z']))
    for t, e in lay['eyes'].items():                           # anchors: big nested vesicae
        for b0, b1 in EYE_BANDS[t]:
            cv.shape(lens_poly(e['c'], e['m'], b1), [lens_poly(e['c'], e['m'], b0)] if b0 > 0 else [], inks[e['z']])
        for sc in (1.50, 1.57):
            cv.poly(lens_poly(e['c'], e['m'], sc), stroke=gold, sw=0.02, a=0.9)
    hexp = [(n * DIRS[k][0], n * DIRS[k][1]) for k in range(6)]
    cv.poly(hexp, stroke=gold, sw=0.025)
    H.rim(cv, Rm, gold, 72)
    return cv, pal


# ------------------------------------------------------------------ decoder
def _attempt(g, comps, eye_px, n, bpc, S):
    lay = vlayout(n)
    phys_eye = np.float32([lay['eyes'][t]['c'] for t in (1, 2, 3)])
    Hm = np.vstack([cv2.getAffineTransform(phys_eye, np.float32(eye_px)), [0, 0, 1]])
    rpx = H._local_scale(Hm)
    ids = [t for t in range(len(lay['lenses'])) if t not in lay['eyeblock']]
    phys = np.float32([lay['lenses'][t]['c'] for t in ids])
    bl = np.float32([c[:2] for c in comps if 0.015 * rpx ** 2 < c[2] < 1.4 * LENS_K * SHELL_MAX ** 2 * rpx ** 2])
    if len(bl) < 10:
        return None
    tree = cKDTree(bl)
    bphys = np.float32([lay['lenses'][t]['c'] for t in lay['beacons']])
    bd, bi = tree.query(cv2.perspectiveTransform(bphys[None], Hm)[0])
    good = bd < 0.8 * rpx
    if good.sum() >= 1:
        src = np.vstack([phys_eye, bphys[good]]); dst = np.vstack([np.float32(eye_px), bl[bi[good]]])
        if len(src) >= 4:
            Hb, _ = cv2.findHomography(src, dst, 0)
            if Hb is not None:
                Hm = Hb; rpx = H._local_scale(Hm)
    for tol in (0.34, 0.28, 0.24, 0.2, 0.18):
        pred = cv2.perspectiveTransform(phys[None], Hm)[0]
        dist, idx = tree.query(pred)
        ok = dist < tol * rpx
        if ok.sum() < 10:
            continue
        src = np.vstack([phys[ok], phys_eye]); dst = np.vstack([bl[idx[ok]], np.float32(eye_px)])
        Hn, _ = cv2.findHomography(src, dst, cv2.RANSAC, 0.08 * rpx)
        if Hn is not None:
            Hm = Hn; rpx = H._local_scale(Hm)
    s = 60; size = int(2 * (n + 1.3) * s)
    T = np.array([[s, 0, size / 2], [0, s, size / 2], [0, 0, 1]], float)
    try:
        Mw = T @ np.linalg.inv(Hm)
    except np.linalg.LinAlgError:
        return None
    gb = cv2.GaussianBlur(g, (0, 0), max(0.5, 0.35 * rpx / s)) if rpx > s else g
    can = cv2.warpPerspective(gb, Mw, (size, size), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    med = float(np.percentile(can, 85))
    bsrc = can.copy()
    for e in lay['eyes'].values():
        poly = np.array([[size / 2 + x * s, size / 2 + y * s] for x, y in lens_poly(e['c'], e['m'], 1.65)], np.int32)
        cv2.fillPoly(bsrc, [poly], med)
    k = int(1.5 * s) | 1
    bg = cv2.GaussianBlur(cv2.morphologyEx(bsrc, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))), (0, 0), s * 0.5)
    can = np.clip(can / (bg + 1) * 255.0, 0, 255)
    pr = max(2, int(0.075 * s))
    yy, xx = np.mgrid[-pr:pr + 1, -pr:pr + 1]
    disc = (xx * xx + yy * yy) <= pr * pr

    def at(p):
        cx, cy = int(round(size / 2 + p[0] * s)), int(round(size / 2 + p[1] * s))
        patch = can[cy - pr:cy + pr + 1, cx - pr:cx + pr + 1]
        return float(patch[disc].mean()) if patch.shape == disc.shape else 128.0

    def shells(t):
        L = lay['lenses'][t]; c, m = L['c'], L['m']; M = (-m[1], m[0]); out = []
        for j in range(S):
            tj = (SQ3 / 2) * SHELL_MAX * (j + 0.5) / S
            out.append((at((c[0] + M[0] * tj, c[1] + M[1] * tj)) + at((c[0] - M[0] * tj, c[1] - M[1] * tj))) / 2)
        return out

    a, b = shells(lay['cal'][0]), shells(lay['cal'][1])
    m3, m2, m1, m0 = a[0], a[1], a[2], float(np.mean(b))
    if DEBUG:
        print('   n', n, 'bpc', bpc, 'cal m3..m0', [round(v) for v in (m3, m2, m1, m0)], 'rpx', round(rpx, 1))
    if not (m3 + 4 < m2 and m2 + 4 < m1 and m1 + 4 < m0 and m0 - m3 > 50):
        return None
    mm = np.array([m0, m1, m2, m3])
    vals = np.array([v for t in lay['data'] for v in shells(t)])
    if ACCEPT:
        return ACCEPT(vals, mm, n, S)
    if bpc == 2:
        syms = [H.LEVEL2SYM[int(v)] for v in np.argmin(np.abs(vals[:, None] - mm[None, :]), 1)]
    else:
        syms = [1 if abs(v - m3) < abs(v - m0) else 0 for v in vals]
    w = H.whiten(len(syms), bpc)
    bits = []
    for sy, wv in zip(syms, w):
        sy ^= wv
        for q in range(bpc - 1, -1, -1):
            bits.append((sy >> q) & 1)
    nb = min(255, len(syms) * bpc // 8)
    by = bytearray()
    for i in range(nb):
        v = 0
        for q in range(8):
            v = (v << 1) | bits[i * 8 + q]
        by.append(v)
    for nsym in range(nb - 2, 7, -1):
        try:
            msg, _, errs = reedsolo.RSCodec(nsym).decode(bytes(by))
        except reedsolo.ReedSolomonError:
            continue
        msg = bytes(msg); ln = msg[0] if msg else 0
        if len(msg) >= ln + 3 and binascii.crc_hqx(msg[:1 + ln], 0xFFFF).to_bytes(2, 'big') == msg[1 + ln:3 + ln]:
            return dict(payload=msg[1:1 + ln], n=n, bpc=bpc, shells=S, corrected=len(errs), nsym=nsym, cal=[round(v) for v in mm])
    return None


def _decode_gray(g, mode, shells):
    blur = cv2.GaussianBlur(g, (0, 0), 1.0)
    if mode == 'otsu':
        _, bw = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    elif mode == 'range':
        lo, hi = np.percentile(blur, 3), np.percentile(blur, 97)
        _, bw = cv2.threshold(blur, lo + 0.45 * (hi - lo), 255, cv2.THRESH_BINARY_INV)
    else:
        bs = (min(g.shape) // 8) | 1
        bw = cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, bs, 10)
    cnts, hier = cv2.findContours(bw, cv2.RETR_TREE, cv2.CHAIN_APPROX_NONE)
    if hier is None:
        return None
    hier = hier[0]; N = len(cnts)
    depth = [0] * N
    for i in range(N):
        d, p = 0, hier[i][3]
        while p != -1:
            d += 1; p = hier[p][3]
        depth[i] = d
    cand, comps = [], []
    area_cap = 0.1 * g.shape[0] * g.shape[1]
    for i in range(N):
        if depth[i] % 2 or len(cnts[i]) < 8:
            continue
        c = cnts[i]; A = cv2.contourArea(c)
        if A < 12:
            continue
        mo = cv2.moments(c)
        if mo['m00'] == 0:
            continue
        xy = (mo['m10'] / mo['m00'], mo['m01'] / mo['m00'])
        comps.append((xy[0], xy[1], A))
        if 200 <= A <= area_cap:
            HA = cv2.contourArea(cv2.convexHull(c))
            if HA > 0 and A / HA > 0.88:
                L = H._layers(hier, i)
                if L in (1, 2, 3):
                    cand.append(dict(A=A, xy=xy, L=L))
    by = {L: sorted([c for c in cand if c['L'] == L], key=lambda c: -c['A'])[:40] for L in (1, 2, 3)}
    best, bs = None, 1e9
    for b in by[2]:
        for c in by[3]:
            if not 0.3 < b['A'] / c['A'] < 3.3:
                continue
            for a in by[1]:
                if not 0.3 < a['A'] / b['A'] < 3.3:
                    continue
                pts = [a['xy'], b['xy'], c['xy']]
                sd = [math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2]), math.dist(pts[0], pts[2])]
                spread = max(sd) / min(sd)
                if spread > 2.6:
                    continue
                score = (spread - 1) + abs(math.log(b['A'] / c['A'])) + abs(math.log(a['A'] / b['A']))
                if score < bs:
                    bs, best = score, (a, b, c)
    if best is None:
        return None
    a, b, c = best
    eye_px = [a['xy'], b['xy'], c['xy']]
    r_est = math.sqrt(np.mean([a['A'], b['A'], c['A']]) / EYE_AREA)
    side = np.mean([math.dist(eye_px[0], eye_px[1]), math.dist(eye_px[1], eye_px[2]), math.dist(eye_px[0], eye_px[2])]) / r_est

    def phys_side(n):
        e = vlayout(n)['eyes']
        return math.dist(e[1]['c'], e[2]['c'])
    for n in sorted(range(4, 26), key=lambda n: abs(phys_side(n) - side))[:4]:
        for bpc in (1, 2):
            for S in shells:
                out = _attempt(g, comps, eye_px, n, bpc, S)
                if out:
                    return out
    return None


def decode_image(img, shells=(3,)):
    if isinstance(img, str):
        img = cv2.imread(img, cv2.IMREAD_COLOR)
    g0 = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if img.ndim == 3 else img
    h, w = g0.shape
    if max(h, w) > 1800:
        f = 1800 / max(h, w)
        g0 = cv2.resize(g0, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    for invert in (False, True):
        g = 255 - g0 if invert else g0
        for mode in ('otsu', 'range', 'adaptive'):
            r = _decode_gray(g, mode, shells)
            if r:
                r['inverted'] = invert
                return r
    return None


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    e = sub.add_parser('encode'); e.add_argument('text'); e.add_argument('-o', default='vesica')
    e.add_argument('--style', default='pearl', choices=list(TINTS)); e.add_argument('--dense', action='store_true')
    e.add_argument('--shells', type=int, default=3); e.add_argument('--ecc', type=float, default=0.5)
    e.add_argument('--size', type=int, default=2000); e.add_argument('--svg', action='store_true')
    d = sub.add_parser('decode'); d.add_argument('file'); d.add_argument('--shells', type=int, default=3)
    a = ap.parse_args()
    if a.cmd == 'encode':
        code = build(a.text, 2 if a.dense else 1, a.shells, a.ecc)
        cv, _ = style(code, a.style)
        H.raster(cv, a.size).save(a.o + '.png')
        if a.svg:
            open(a.o + '.svg', 'w').write(H.to_svg(cv, a.size))
        print('hexagon side n=%d  lenses=%d (data %d)  shells=%d  %d bit/shell  -> %d bytes (payload %d)' % (
            code.n, 3 * code.n ** 2, len(code.lay['data']), code.S, code.bpc, code.nbytes, len(code.payload)))
    else:
        r = decode_image(a.file, (a.shells,))
        if not r:
            print('no code found'); sys.exit(1)
        print(r['payload'].decode('utf-8', 'replace'))
        print('(n=%d, %d shells, %d bit/shell, %d bytes corrected)' % (r['n'], r['shells'], r['bpc'], r['corrected']))


if __name__ == '__main__':
    main()
