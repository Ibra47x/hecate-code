#!/usr/bin/env python
"""
HEXCODE - a hex-lattice 2D code with a free-form art layer.

DATA LAYER   : cells on a triangular lattice (flower-of-life centres), 1 or 2 bits per cell
               (2 bits = four ink tones), Reed-Solomon protected, whitened.
ANCHORS      : three nested-ring "eyes" (1, 2, 3 ink layers) + three corner beacons + four
               tone-calibration cells. Identity is by ring COUNT (topological), so it survives
               rotation, perspective, mirroring and blur.
ART LAYER    : anything you like, as long as it stays on the "paper side" of the ink/paper
               midpoint (Pal.deco() clamps colours automatically) and the data dots/eyes are
               drawn last. Output: PNG (raster) and SVG (vector, for laser/print/installations).

CLI:  python hexcode.py encode "https://example.com" -o out --style flower
      python hexcode.py decode photo.jpg
"""
import math, random, argparse, sys, os, binascii
import numpy as np
import cv2
import reedsolo
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree

SQ3 = math.sqrt(3)
EYE_R = 1.40                              # outer radius of the eyes, in lattice spacings
TONE = [0.0, 0.34, 0.67, 1.0]            # ink coverage of tone levels 0..3
GRAY2LEVEL = {0: 0, 1: 1, 3: 2, 2: 3}     # 2-bit gray code symbol -> tone level
LEVEL2SYM = {v: k for k, v in GRAY2LEVEL.items()}
CAL = [(0, 0), (1, 0), (0, 1), (-1, 1)]   # calibration cells, shown at levels:
CAL_LEVELS = [3, 2, 1, 0]


# ------------------------------------------------------------------ geometry
def cell_xy(q, r):
    """Axial lattice cell -> plane position in units of the spacing d (y down)."""
    return (q + r / 2.0, r * SQ3 / 2.0)


def hex_cells(R):
    return [(q, r) for q in range(-R, R + 1) for r in range(-R, R + 1) if abs(q + r) <= R]


def corners(R):
    return [(R, 0), (0, R), (-R, R), (-R, 0), (0, -R), (R, -R)]


def layout(R):
    cs = corners(R)
    eyes = {1: cs[0], 2: cs[2], 3: cs[4]}          # type = number of ink layers
    beacons = [cs[1], cs[3], cs[5]]
    reserved = set(CAL) | set(beacons)
    for c in eyes.values():
        cx, cy = cell_xy(*c)
        for cell in hex_cells(R):
            x, y = cell_xy(*cell)
            if math.hypot(x - cx, y - cy) < 1.8:
                reserved.add(cell)
    data = [c for c in hex_cells(R) if c not in reserved]
    data.sort(key=lambda c: (max(abs(c[0]), abs(c[1]), abs(c[0] + c[1])),
                             math.atan2(cell_xy(*c)[1], cell_xy(*c)[0])))
    return dict(R=R, eyes=eyes, beacons=beacons, reserved=reserved, data=data)


def whiten(n, bpc):
    x, out = 0x1F2E3D, []
    for _ in range(n):
        x = (x * 1103515245 + 12345) & 0x7FFFFFFF
        out.append((x >> 16) & ((1 << bpc) - 1))
    return out


def capacity(R, bpc):
    return min(255, len(layout(R)['data']) * bpc // 8)


def choose_R(k, bpc, ecc):
    need = k + max(6, math.ceil(k * ecc))
    for R in range(5, 40):
        if capacity(R, bpc) >= need:
            return R
    raise ValueError("payload too large")


class Code:
    def __init__(s, R, bpc, levels, lay, payload, n):
        s.R, s.bpc, s.levels, s.lay, s.payload, s.n = R, bpc, levels, lay, payload, n
        s.eyes = lay['eyes']


def build(payload, bpc=2, ecc=0.5, R=None):
    if isinstance(payload, str):
        payload = payload.encode()
    if len(payload) > 200:
        raise ValueError("payload max 200 bytes")
    msg = bytes([len(payload)]) + payload
    msg += binascii.crc_hqx(msg, 0xFFFF).to_bytes(2, 'big')   # frame = len | payload | crc16
    k = len(msg)
    R = R or choose_R(k, bpc, ecc)
    lay = layout(R)
    nd = len(lay['data'])
    n = min(255, nd * bpc // 8)
    if n < k + 4:
        raise ValueError("R too small for payload")
    cw = bytes(reedsolo.RSCodec(n - k).encode(msg))
    bits = np.unpackbits(np.frombuffer(cw, dtype=np.uint8)).tolist()
    bits += [0] * (nd * bpc - len(bits))
    levels = {}
    w = whiten(nd, bpc)
    for i, cell in enumerate(lay['data']):
        v = 0
        for j in range(bpc):
            v = (v << 1) | bits[i * bpc + j]
        v ^= w[i]
        levels[cell] = (3 if v else 0) if bpc == 1 else GRAY2LEVEL[v]
    for cell, lv in zip(CAL, CAL_LEVELS):
        levels[cell] = lv
    for c in lay['beacons']:
        levels[c] = 3
    return Code(R, bpc, levels, lay, payload, n)


# ------------------------------------------------------------------ palette / canvas
def hexc(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def gray(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


class Pal:
    def __init__(s, paper, ink, **named):
        s.paper, s.ink = hexc(paper), hexc(ink)
        s.named = {k: hexc(v) for k, v in named.items()}

    def tone(s, l):
        tgt = gray(s.paper) + TONE[l] * (gray(s.ink) - gray(s.paper))
        k = 'tone%d' % l
        if l in (1, 2) and k in s.named:
            c = s.named[k]; gc = gray(c)
            gt = 255.0 if tgt > gc else 0.0
            return mix(c, (int(gt),) * 3, (tgt - gc) / (gt - gc)) if gt != gc else c
        return mix(s.paper, s.ink, TONE[l])

    def deco(s, c, maxf=0.33):
        """Clamp a decoration colour so it never reads as 'ink' to the decoder."""
        if isinstance(c, str):
            c = hexc(c)
        gp, gi, gc = gray(s.paper), gray(s.ink), gray(c)
        f = (gc - gp) / (gi - gp)
        return mix(s.paper, c, maxf / f) if f > maxf else c


PALS = {
    'pearl': Pal('#f4efe7', '#171c45', gold='#c8a35a', lav='#bda8ee', rose='#efb0c4',
                 mint='#a9ddc8', sky='#a9c9f0', tone1='#8f9be0', tone2='#4d4fc0'),
    'night': Pal('#0b1020', '#efe6d2', teal='#2fb5a6', violet='#8b6bd9', rose='#d86a96',
                 gold='#d9b36c', tone1='#2fb5a6', tone2='#8b6bd9'),
    'plum': Pal('#f1ebf4', '#2b1450', gold='#bf9a52', rose='#e89ab8', teal='#7ccbc0',
                violet='#a58be0', tone1='#d58cc0', tone2='#8e3f9c'),
}


class Canvas:
    def __init__(s, extent, bg):
        s.extent, s.bg, s.items = extent, bg, []

    def circle(s, cx, cy, r, fill=None, stroke=None, sw=0.0, a=1.0):
        s.items.append(('c', cx, cy, r, fill, stroke, sw, a))

    def poly(s, pts, fill=None, stroke=None, sw=0.0, a=1.0, closed=True):
        s.items.append(('p', list(pts), fill, stroke, sw, a, closed))

    def line(s, pts, stroke, sw, a=1.0):
        s.poly(pts, None, stroke, sw, a, False)

    def shape(s, outer, holes, fill, a=1.0):
        s.items.append(('s', list(outer), [list(h) for h in holes], fill, a))


def _circle_pts(cx, cy, r, n):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n))
            for i in range(n)]


def raster(cv, N=1600, ss=3):
    S = N * ss
    sc = S / (2 * cv.extent)
    half = S / 2
    im = Image.new('RGB', (S, S), cv.bg)
    for it in cv.items:
        if it[0] == 's':
            _, outer, holes, fill, a = it
            P = [(half + x * sc, half + y * sc) for x, y in outer]
            x0 = int(max(0, min(p[0] for p in P) - 2)); x1 = int(min(S, max(p[0] for p in P) + 3))
            y0 = int(max(0, min(p[1] for p in P) - 2)); y1 = int(min(S, max(p[1] for p in P) + 3))
            if x1 <= x0 or y1 <= y0:
                continue
            m = Image.new('L', (x1 - x0, y1 - y0), 0); d = ImageDraw.Draw(m)
            d.polygon([(x - x0, y - y0) for x, y in P], fill=255)
            for hole in holes:
                d.polygon([(half + x * sc - x0, half + y * sc - y0) for x, y in hole], fill=0)
            if a < 1:
                m = m.point(lambda v: int(v * a))
            im.paste(fill, (x0, y0, x1, y1), m)
            continue
        if it[0] == 'c':
            _, cx, cy, r, fill, stroke, sw, a = it
            pts = _circle_pts(cx, cy, r, max(48, int(2 * math.pi * r * sc / 5)))
            closed = True
        else:
            _, pts, fill, stroke, sw, a, closed = it
        P = [(half + x * sc, half + y * sc) for x, y in pts]
        wpx = max(1, int(round(sw * sc)))
        pad = wpx + 2
        x0 = int(max(0, min(p[0] for p in P) - pad)); x1 = int(min(S, max(p[0] for p in P) + pad + 1))
        y0 = int(max(0, min(p[1] for p in P) - pad)); y1 = int(min(S, max(p[1] for p in P) + pad + 1))
        if x1 <= x0 or y1 <= y0:
            continue
        loc = [(x - x0, y - y0) for x, y in P]
        w, h = x1 - x0, y1 - y0

        def comp(col, fn):
            m = Image.new('L', (w, h), 0)
            fn(ImageDraw.Draw(m))
            if a < 1:
                m = m.point(lambda v: int(v * a))
            im.paste(col, (x0, y0, x1, y1), m)

        if fill is not None and len(loc) >= 3:
            comp(fill, lambda d: d.polygon(loc, fill=255))
        if stroke is not None and sw > 0:
            seq = loc + [loc[0]] if closed else loc

            def sfn(d):
                d.line(seq, fill=255, width=wpx, joint='curve')
                if not closed and wpx > 3:
                    for (x, y) in (seq[0], seq[-1]):
                        d.ellipse((x - wpx / 2, y - wpx / 2, x + wpx / 2, y + wpx / 2), fill=255)
            comp(stroke, sfn)
    return im.resize((N, N), Image.LANCZOS)


def to_svg(cv, px=1600):
    sc = px / (2 * cv.extent)
    h = px / 2
    hx = lambda c: '#%02x%02x%02x' % tuple(c)
    o = ['<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">' % (px, px, px, px),
         '<rect width="%d" height="%d" fill="%s"/>' % (px, px, hx(cv.bg))]
    for it in cv.items:
        if it[0] == 's':
            _, outer, holes, fill, a = it
            d = ' '.join('M' + ' L'.join('%.2f,%.2f' % (h + x * sc, h + y * sc) for x, y in poly) + ' Z' for poly in [outer] + holes)
            o.append('<path d="%s" fill="%s" fill-rule="evenodd"%s/>' % (d, hx(fill), ' fill-opacity="%.2f"' % a if a < 1 else ''))
            continue
        if it[0] == 'c':
            _, cx, cy, r, fill, stroke, sw, a = it
            geo = '<circle cx="%.2f" cy="%.2f" r="%.2f"' % (h + cx * sc, h + cy * sc, r * sc)
            tag_end = '/>'
        else:
            _, pts, fill, stroke, sw, a, closed = it
            ps = ' '.join('%.2f,%.2f' % (h + x * sc, h + y * sc) for x, y in pts)
            geo = '<%s points="%s"' % ('polygon' if closed else 'polyline', ps)
            tag_end = '/>'
        at = ' fill="%s"' % hx(fill) if fill is not None else ' fill="none"'
        if fill is not None and a < 1:
            at += ' fill-opacity="%.2f"' % a
        if stroke is not None and sw > 0:
            at += ' stroke="%s" stroke-width="%.2f" stroke-linejoin="round" stroke-linecap="round"' % (hx(stroke), sw * sc)
            if a < 1:
                at += ' stroke-opacity="%.2f"' % a
        o.append(geo + at + tag_end)
    o.append('</svg>')
    return '\n'.join(o)


# ------------------------------------------------------------------ data layer drawing
def draw_eye(cv, t, x, y, pal):
    ink, paper = pal.ink, pal.paper
    bands = {1: [(1.40, ink), (0.70, paper)],
             2: [(1.40, ink), (1.08, paper), (0.70, ink)],
             3: [(1.40, ink), (1.14, paper), (0.90, ink), (0.66, paper), (0.44, ink)]}[t]
    for r, col in bands:
        cv.circle(x, y, r, fill=col)


def draw_data(cv, code, pal):
    """Always the LAST thing drawn: art can never cover the sample points."""
    for cell, l in code.levels.items():
        if l > 0:
            x, y = cell_xy(*cell)
            cv.circle(x, y, 0.36, fill=pal.tone(l))
    for t, cell in code.eyes.items():
        draw_eye(cv, t, *cell_xy(*cell), pal)


# ------------------------------------------------------------------ art helpers
def clip_runs(pts, rmax):
    runs, cur = [], []
    for p in pts:
        if math.hypot(*p) <= rmax:
            cur.append(p)
        elif cur:
            runs.append(cur); cur = []
    if cur:
        runs.append(cur)
    return runs


def arc(cx, cy, r, a0, a1, n=24):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n))
            for i in range(n + 1)]


def lens(A, B):
    d = math.atan2(B[1] - A[1], B[0] - A[0])
    r = math.dist(A, B)
    return arc(A[0], A[1], r, d - math.pi / 3, d + math.pi / 3) + \
        arc(B[0], B[1], r, d + 2 * math.pi / 3, d + 4 * math.pi / 3)


def taper(pts, w0, w1, power=1.0):
    n = len(pts); L, Rr = [], []
    for i, (x, y) in enumerate(pts):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy) or 1
        nx, ny = -dy / ln, dx / ln
        w = (w1 + (w0 - w1) * (1 - i / (n - 1)) ** power) / 2
        L.append((x + nx * w, y + ny * w)); Rr.append((x - nx * w, y - ny * w))
    return L + Rr[::-1]


def tri_pts(cell, up, k=1):
    q, r = cell
    v = [(q, r), (q + k, r), (q, r + k)] if up else [(q + k, r), (q, r + k), (q + k, r + k)]
    return [cell_xy(*c) for c in v]


def rim(cv, Rm, col, ticks=72):
    cv.circle(0, 0, Rm, stroke=col, sw=0.05)
    cv.circle(0, 0, Rm - 0.11, stroke=col, sw=0.02)
    cv.circle(0, 0, Rm + 0.17, stroke=col, sw=0.02)
    for i in range(ticks):
        a = 2 * math.pi * i / ticks
        l = 0.14 if i % 6 == 0 else 0.07
        cv.line([((Rm + 0.17) * math.cos(a), (Rm + 0.17) * math.sin(a)),
                 ((Rm + 0.17 + l) * math.cos(a), (Rm + 0.17 + l) * math.sin(a))], col, 0.02)


# ------------------------------------------------------------------ styles
def style_flower(code, seed=1):
    """Hero: pearl + navy ink + gold hairline. Flower of Life, tinted vesica lenses, hexagrams."""
    pal = PALS['pearl']; R = code.R; Rm = R + 1.95
    cv = Canvas(Rm + 0.65, pal.paper); rng = random.Random(seed)
    gold = pal.deco(pal.named['gold'])
    tints = [pal.deco(pal.named[k]) for k in ('lav', 'sky', 'rose')]
    for (q, r) in hex_cells(R + 3):
        for dq, dr in ((1, 0), (0, 1), (-1, 1)):
            A, B = cell_xy(q, r), cell_xy(q + dq, r + dr)
            mid = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)
            ring = int(round(math.hypot(*mid) * 1.0))
            poly = lens(A, B)
            if max(math.hypot(*p) for p in poly) <= Rm - 0.06:
                cv.poly(poly, fill=tints[ring % 3], a=0.34)
    for (q, r) in hex_cells(R + 3):
        x, y = cell_xy(q, r)
        for run in clip_runs(_circle_pts(x, y, 1.0, 144), Rm - 0.05):
            if len(run) > 1:
                cv.line(run, gold, 0.022, 0.95)
    for rad, rot in ((R + 1.25, 0), (R + 0.45, math.pi / 6)):
        for k in (0, 1):
            v = [(rad * math.cos(rot + k * math.pi / 3 + j * 2 * math.pi / 3),
                  rad * math.sin(rot + k * math.pi / 3 + j * 2 * math.pi / 3)) for j in range(3)]
            cv.poly(v, stroke=gold, sw=0.022, a=0.9)
    rim(cv, Rm, gold)
    for cell in hex_cells(R):
        x, y = cell_xy(*cell)
        cv.circle(x, y, 0.47, stroke=gold, sw=0.035, a=0.95)
        if code.levels.get(cell, 0) == 0 and cell not in code.lay['reserved']:
            cv.circle(x, y, 0.33, fill=pal.paper, stroke=gold, sw=0.03)
            for k in range(6):
                cv.circle(x + 0.19 * math.cos(k * math.pi / 3), y + 0.19 * math.sin(k * math.pi / 3), 0.035, fill=gold)
    for cell in code.eyes.values():
        x, y = cell_xy(*cell)
        cv.circle(x, y, 1.57, stroke=gold, sw=0.03); cv.circle(x, y, 1.67, stroke=gold, sw=0.015)
    draw_data(cv, code, pal)
    return cv, pal


def _tentacle_path(rng, ang, Rm, length=2.1):
    x, y = (Rm - 0.05) * math.cos(ang), (Rm - 0.05) * math.sin(ang)
    th = ang + math.pi + rng.uniform(-0.4, 0.4)
    pts = [(x, y)]; ds = 0.06; n = int(length * Rm / ds)
    ph = rng.uniform(0, 6.28); fr = rng.uniform(2.0, 4.2); amp = rng.uniform(0.5, 1.0)
    side = rng.choice([-1, 1])
    for i in range(n):
        t = i / n
        k = amp * math.sin(fr * t * 6.283 + ph) * 0.65 + side * 4.2 * t ** 3.2
        th += k * ds
        x += math.cos(th) * ds; y += math.sin(th) * ds
        if math.hypot(x, y) > Rm - 0.1 and i > 25 or math.hypot(x, y) < 0.9:
            break
        pts.append((x, y))
    return pts


def style_tentacle(code, seed=3):
    """Night mode: light ink on deep navy, dim tentacles curling through the lattice."""
    pal = PALS['night']; R = code.R; Rm = R + 1.95
    cv = Canvas(Rm + 0.65, pal.paper); rng = random.Random(seed)
    cols = [pal.deco(pal.named[k]) for k in ('teal', 'violet', 'rose')]
    gold = pal.deco(pal.named['gold'])
    cv.circle(0, 0, Rm, fill=pal.deco('#16223a'))
    for i in range(11):
        ang = 2 * math.pi * i / 11 + rng.uniform(-0.2, 0.2)
        pts = _tentacle_path(rng, ang, Rm)
        if len(pts) < 20:
            continue
        col = cols[i % 3]; w = rng.uniform(0.9, 1.3)
        cv.poly(taper(pts, w * 1.9, 0.04, 1.5), fill=col, a=0.13)
        cv.poly(taper(pts, w, 0.02, 1.5), fill=col, a=0.6)
        cv.line(pts[: len(pts) * 4 // 5], pal.deco('#ffffff'), 0.016, 0.45)
        for j in range(10, len(pts) - 4, 6):
            frac = 1 - j / len(pts)
            wj = (0.02 + (w - 0.02) * frac ** 1.5) / 2
            x, y = pts[j]; x2, y2 = pts[j + 1]
            ln = math.hypot(x2 - x, y2 - y) or 1
            nx, ny = -(y2 - y) / ln, (x2 - x) / ln
            rs = max(0.025, wj * 0.30)
            cv.circle(x + nx * wj * 0.5, y + ny * wj * 0.5, rs, fill=pal.deco('#ffffff'), a=0.35)
            cv.circle(x + nx * wj * 0.5, y + ny * wj * 0.5, rs, stroke=pal.deco('#ffffff'), sw=0.014, a=0.8)
    for (q, r) in hex_cells(R + 2):
        x, y = cell_xy(q, r)
        for run in clip_runs(_circle_pts(x, y, 1.0, 96), Rm - 0.05):
            if len(run) > 1:
                cv.line(run, gold, 0.014, 0.35)
    rim(cv, Rm, gold, 96)
    for cell in hex_cells(R):
        x, y = cell_xy(*cell)
        cv.circle(x, y, 0.47, stroke=gold, sw=0.025, a=0.7)
    for cell in code.eyes.values():
        x, y = cell_xy(*cell)
        cv.circle(x, y, 1.57, stroke=gold, sw=0.03)
    draw_data(cv, code, pal)
    return cv, pal


def style_shards(code, seed=5):
    """Overlapping translucent triangles on the lattice (sacred-geometry crystal)."""
    pal = PALS['plum']; R = code.R; Rm = R + 1.95
    cv = Canvas(Rm + 0.65, pal.paper); rng = random.Random(seed)
    gold = pal.deco(pal.named['gold'])
    tints = [pal.deco(pal.named[k]) for k in ('rose', 'teal', 'violet')]
    for k, alpha, prob in ((3, 0.22, 0.28), (2, 0.28, 0.4), (1, 0.4, 0.5)):
        for cell in hex_cells(R + 4):
            for up in (True, False):
                t = tint = tints[rng.randrange(3)]
                if rng.random() > prob:
                    continue
                tp = tri_pts(cell, up, k)
                if max(math.hypot(*p) for p in tp) <= Rm - 0.06:
                    cv.poly(tp, fill=t, a=alpha)
                    if rng.random() < 0.3:
                        cv.poly(tp, stroke=gold, sw=0.02, a=0.8)
    for rad, rot in ((R + 1.5, 0), (R + 1.5, math.pi / 3)):
        cv.poly([(rad * math.cos(rot + j * math.pi / 3), rad * math.sin(rot + j * math.pi / 3)) for j in range(6)],
                stroke=gold, sw=0.02)
    rim(cv, Rm, gold)
    for cell in hex_cells(R):
        x, y = cell_xy(*cell)
        cv.circle(x, y, 0.47, stroke=gold, sw=0.025, a=0.9)
    for cell in code.eyes.values():
        x, y = cell_xy(*cell)
        cv.circle(x, y, 1.57, stroke=gold, sw=0.03)
    draw_data(cv, code, pal)
    return cv, pal


STYLES = {'flower': style_flower, 'tentacle': style_tentacle, 'shards': style_shards}


# ------------------------------------------------------------------ decoder
def _layers(hier, i):
    best = 1
    c = hier[i][2]
    while c != -1:
        cc = hier[c][2]
        while cc != -1:
            best = max(best, 1 + _layers(hier, cc))
            cc = hier[cc][0]
        c = hier[c][0]
    return best


def _local_scale(H):
    p = cv2.perspectiveTransform(np.float32([[[0, 0], [1, 0], [0, 1]]]), H)[0]
    u, v = p[1] - p[0], p[2] - p[0]
    return math.sqrt(abs(float(u[0] * v[1] - u[1] * v[0])))


def _attempt(g, blobs, eye_px, R, bpc, dbg):
    lay = layout(R)
    phys_eye = np.float32([cell_xy(*lay['eyes'][t]) for t in (1, 2, 3)])
    M = cv2.getAffineTransform(phys_eye, np.float32(eye_px))
    H = np.vstack([M, [0, 0, 1]])
    dpx = _local_scale(H)
    cells = lay['data'] + CAL + lay['beacons']
    phys = np.float32([cell_xy(*c) for c in cells])
    if len(blobs) < 8:
        return None
    tree = cKDTree(blobs)
    bphys = np.float32([cell_xy(*c) for c in lay['beacons']])
    bp = cv2.perspectiveTransform(bphys[None], H)[0]
    bd, bi = tree.query(bp)
    good = bd < 1.1 * dpx
    if good.sum() >= 1:
        src = np.vstack([phys_eye, bphys[good]]); dst = np.vstack([np.float32(eye_px), blobs[bi[good]]])
        if len(src) >= 4:
            Hb, _ = cv2.findHomography(src, dst, 0)
            if Hb is not None:
                H = Hb; dpx = _local_scale(H)
    for tol in (0.45, 0.38, 0.30, 0.25, 0.22):
        pred = cv2.perspectiveTransform(phys[None], H)[0]
        dist, idx = tree.query(pred)
        ok = dist < tol * dpx
        if ok.sum() < 8:
            continue
        src = np.vstack([phys[ok], phys_eye]); dst = np.vstack([blobs[idx[ok]], np.float32(eye_px)])
        Hn, _ = cv2.findHomography(src, dst, cv2.RANSAC, 0.10 * dpx)
        if Hn is not None:
            H = Hn; dpx = _local_scale(H)
    s = 40; E = R + 2.0; size = int(2 * E * s)
    T = np.array([[s, 0, size / 2], [0, s, size / 2], [0, 0, 1]], float)
    try:
        Mw = T @ np.linalg.inv(H)
    except np.linalg.LinAlgError:
        return None
    gb = cv2.GaussianBlur(g, (0, 0), max(0.5, 0.45 * dpx / s)) if dpx > s else g
    can = cv2.warpPerspective(gb, Mw, (size, size), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    med = float(np.percentile(can, 85))
    for t, cell in lay['eyes'].items():
        ex, ey = cell_xy(*cell)
        cv2.circle(can, (int(size / 2 + ex * s), int(size / 2 + ey * s)), int(1.7 * s), med, -1)
    k = int(1.4 * s) | 1
    bg = cv2.GaussianBlur(cv2.morphologyEx(can, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))), (0, 0), s * 0.5)
    can = np.clip(can / (bg + 1) * 255.0, 0, 255)
    rr = int(0.20 * s)
    yy, xx = np.mgrid[-rr:rr + 1, -rr:rr + 1]
    disc = (xx * xx + yy * yy) <= rr * rr

    def sample(cell):
        x, y = cell_xy(*cell)
        cx, cy = int(round(size / 2 + x * s)), int(round(size / 2 + y * s))
        patch = can[cy - rr:cy + rr + 1, cx - rr:cx + rr + 1]
        return float(patch[disc].mean()) if patch.shape == disc.shape else 128.0

    m = [0.0] * 4
    for cell, lv in zip(CAL, CAL_LEVELS):
        m[lv] = sample(cell)
    if not (m[3] + 4 < m[2] and m[2] + 4 < m[1] and m[1] + 4 < m[0] and m[0] - m[3] > 50):
        return None
    arr = np.array([sample(c) for c in lay['data']])
    mm = np.array(m)
    if bpc == 2:
        lv = np.argmin(np.abs(arr[:, None] - mm[None, :]), 1)
        syms = [LEVEL2SYM[int(v)] for v in lv]
    else:
        syms = [1 if abs(a - m[3]) < abs(a - m[0]) else 0 for a in arr]
    nd = len(syms)
    w = whiten(nd, bpc)
    bits = []
    for sy, wv in zip(syms, w):
        sy ^= wv
        for j in range(bpc - 1, -1, -1):
            bits.append((sy >> j) & 1)
    n = min(255, nd * bpc // 8)
    by = bytearray()
    for i in range(n):
        v = 0
        for j in range(8):
            v = (v << 1) | bits[i * 8 + j]
        by.append(v)
    for nsym in range(n - 2, 7, -1):
        try:
            msg, _, errs = reedsolo.RSCodec(nsym).decode(bytes(by))
        except reedsolo.ReedSolomonError:
            continue
        msg = bytes(msg)
        ln = msg[0] if msg else 0
        if len(msg) >= ln + 3 and binascii.crc_hqx(msg[:1 + ln], 0xFFFF).to_bytes(2, 'big') == msg[1 + ln:3 + ln]:
            return dict(payload=msg[1:1 + ln], R=R, bpc=bpc, corrected=len(errs), nsym=nsym, H=H,
                        cal=[round(v) for v in m])
    return None


def _decode_gray(g, mode, dbg):
    blur = cv2.GaussianBlur(g, (0, 0), 1.0)
    if mode == 'otsu':
        _, bw = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    else:
        bs = (min(g.shape) // 8) | 1
        bw = cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, bs, 10)
    cnts, hier = cv2.findContours(bw, cv2.RETR_TREE, cv2.CHAIN_APPROX_NONE)
    if hier is None:
        return None
    hier = hier[0]; n = len(cnts)
    depth = [0] * n
    for i in range(n):
        d, p = 0, hier[i][3]
        while p != -1:
            d += 1; p = hier[p][3]
        depth[i] = d
    cand, blobs = [], []
    for i in range(n):
        if depth[i] % 2 or len(cnts[i]) < 8:
            continue
        c = cnts[i]; A = cv2.contourArea(c)
        if A < 12:
            continue
        mo = cv2.moments(c)
        if mo['m00'] == 0:
            continue
        xy = (mo['m10'] / mo['m00'], mo['m01'] / mo['m00'])
        P = cv2.arcLength(c, True)
        circ = 4 * math.pi * A / (P * P) if P else 0
        blobs.append((xy, A, circ))
        if 60 <= A <= 0.06 * g.shape[0] * g.shape[1] and circ > 0.6 and len(c) >= 20:
            L = _layers(hier, i)
            if L in (1, 2, 3):
                cand.append(dict(A=A, xy=xy, L=L))
    by = {L: sorted([c for c in cand if c['L'] == L], key=lambda c: -c['A'])[:40] for L in (1, 2, 3)}
    best, bs = None, 1e9
    for b in by[2]:
        for c in by[3]:
            if not 0.3 < b['A'] / c['A'] < 3.3:
                continue
            for a in by[1]:
                if not (0.3 < a['A'] / b['A'] < 3.3):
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
    r_eye = math.sqrt(np.mean([a['A'], b['A'], c['A']]) / math.pi)
    d_est = r_eye / EYE_R
    D = np.mean([math.dist(eye_px[0], eye_px[1]), math.dist(eye_px[1], eye_px[2]), math.dist(eye_px[0], eye_px[2])])
    Rest = D / (SQ3 * d_est)
    dot_area = math.pi * (0.36 * d_est) ** 2
    pts = np.float32([bl[0] for bl in blobs if 0.3 * dot_area < bl[1] < 1.9 * dot_area and bl[2] > 0.55])
    for R in sorted(range(5, 40), key=lambda R: abs(R - Rest))[:7]:
        for bpc in (2, 1):
            out = _attempt(g, pts, eye_px, R, bpc, dbg)
            if out:
                return out
    return None


def decode_image(img, dbg=False):
    if isinstance(img, str):
        img = cv2.imread(img, cv2.IMREAD_COLOR)
    gray_ = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if img.ndim == 3 else img
    h, w = gray_.shape
    if max(h, w) > 1800:
        f = 1800 / max(h, w)
        gray_ = cv2.resize(gray_, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    for invert in (False, True):
        g = 255 - gray_ if invert else gray_
        for mode in ('otsu', 'adaptive'):
            res = _decode_gray(g, mode, dbg)
            if res:
                res['inverted'] = invert
                return res
    return None


# ------------------------------------------------------------------ CLI
def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    e = sub.add_parser('encode'); e.add_argument('text'); e.add_argument('-o', default='hexcode')
    e.add_argument('--style', default='flower', choices=list(STYLES)); e.add_argument('--bits', type=int, default=2, choices=(1, 2))
    e.add_argument('--ecc', type=float, default=0.5); e.add_argument('--size', type=int, default=1600)
    e.add_argument('--seed', type=int, default=1); e.add_argument('--svg', action='store_true')
    d = sub.add_parser('decode'); d.add_argument('file')
    a = ap.parse_args()
    if a.cmd == 'encode':
        code = build(a.text, a.bits, a.ecc)
        cv, pal = STYLES[a.style](code, a.seed)
        raster(cv, a.size).save(a.o + '.png')
        if a.svg:
            open(a.o + '.svg', 'w').write(to_svg(cv, a.size))
        print('R=%d  bits/cell=%d  data cells=%d  bytes=%d (payload %d, parity %d)' % (
            code.R, code.bpc, len(code.lay['data']), code.n, len(code.payload), code.n - len(code.payload) - 1))
    else:
        r = decode_image(a.file)
        if r is None:
            print('no code found'); sys.exit(1)
        print(r['payload'].decode('utf-8', 'replace'))
        print('(R=%d, %d bits/cell, %d bytes corrected)' % (r['R'], r['bpc'], r['corrected']))


if __name__ == '__main__':
    main()
