"""Vesica Code v2 — TIERED codes.

The data lenses are cut into concentric tiers (inner -> outer).  Every tier is its own Reed-Solomon codeword
with its own bits-per-shell and its own optional key:
    tier 0  SEED   inner,  1 bit/shell  -> survives the worst photos; public
    tier 1  BLOOM  middle, 2 bit/shell  -> needs a decent photo;     public or keyed
    tier 2  AURA   outer,  2 bit/shell  -> needs a good photo;        public or keyed
A keyed tier is whitened with a keystream derived from the passphrase, so without the key it is indistinguishable
from noise (an *unused* tier is filled the same way, with a throw-away key, so you cannot tell sealed from empty).
"""
import math, binascii, hashlib, random
import numpy as np
import reedsolo
import hexcode as H
import vesica as V

TIERS = [dict(name='seed', frac=0.22, bpc=1, ecc=0.6),
         dict(name='bloom', frac=0.38, bpc=2, ecc=0.5),
         dict(name='aura', frac=0.40, bpc=2, ecc=0.45)]
S = 3


def keystream(count, bpc, key):
    seed = 0x1F2E3D if key is None else int.from_bytes(hashlib.sha256(key.encode()).digest()[:4], 'big') & 0x7FFFFFFF
    x, out = seed, []
    for _ in range(count):
        x = (x * 1103515245 + 12345) & 0x7FFFFFFF
        out.append((x >> 16) & ((1 << bpc) - 1))
    return out


def tier_slices(lay):
    """tier -> (list of data-lens ids, shells offset into the flat shell list)."""
    data, out, a = lay['data'], [], 0
    for i, T in enumerate(TIERS):
        b = len(data) if i == len(TIERS) - 1 else a + int(round(T['frac'] * len(data)))
        out.append((data[a:b], a * S)); a = b
    return out


def tier_bytes(nlens, bpc):
    return min(255, nlens * S * bpc // 8)


def frame(p):
    m = bytes([len(p)]) + p
    return m + binascii.crc_hqx(m, 0xFFFF).to_bytes(2, 'big')


def choose_n(payloads):
    for n in range(6, 26):
        lay = V.vlayout(n)
        ok = True
        for T, (ids, _), p in zip(TIERS, tier_slices(lay), payloads):
            if p is None:
                continue
            k = len(frame(p))
            if tier_bytes(len(ids), T['bpc']) < k + max(6, math.ceil(k * T['ecc'])):
                ok = False
        if ok:
            return n
    raise ValueError('payloads too large')


class TCode:
    def __init__(s, n, levels, lay, payloads, keys):
        s.n, s.S, s.levels, s.lay, s.payloads, s.keys, s.bpc = n, S, levels, lay, payloads, keys, 2


def build(payloads, keys=(None, None, None), n=None):
    """payloads: up to 3 items (str/bytes/None) for seed, bloom, aura.  keys: passphrase or None per tier."""
    payloads = [(p.encode() if isinstance(p, str) else p) for p in list(payloads) + [None] * 3][:3]
    if any(p is not None and len(p) > 200 for p in payloads):
        raise ValueError('200 bytes per tier max')
    n = n or choose_n(payloads)
    lay = V.vlayout(n)
    levels, rnd = {}, random.Random(7)
    for (T, (ids, off)), p, key in zip(zip(TIERS, tier_slices(lay)), payloads, keys):
        bpc, nb = T['bpc'], tier_bytes(len(ids), T['bpc'])
        nsyms = len(ids) * S
        if p is None:                                    # unused tier: noise under a throw-away key
            data = bytes(rnd.randrange(256) for _ in range(nb)); key = 'void-%d' % rnd.randrange(1 << 30)
        else:
            m = frame(p); data = bytes(reedsolo.RSCodec(nb - len(m)).encode(m))
        bits = np.unpackbits(np.frombuffer(data, dtype=np.uint8)).tolist()
        bits += [0] * (nsyms * bpc - len(bits))
        w = keystream(nsyms, bpc, key)
        for d, t in enumerate(ids):
            lv = []
            for j in range(S):
                q = d * S + j; v = 0
                for b in range(bpc):
                    v = (v << 1) | bits[q * bpc + b]
                v ^= w[q]
                lv.append((3 if v else 0) if bpc == 1 else H.GRAY2LEVEL[v])
            levels[t] = lv
    levels[lay['cal'][0]] = [3, 2, 1]
    levels[lay['cal'][1]] = [0, 0, 0]
    for t in lay['beacons']:
        levels[t] = [3, 3, 3]
    return TCode(n, levels, lay, payloads, keys)


# ------------------------------------------------------------------ sacred-geometry underlay
def metatron(code):
    n, lay = code.n, code.lay

    def under(cv, gold, pal):
        d = n / 2
        nodes = [(0.0, 0.0)] + [(r * math.cos(k * math.pi / 3), r * math.sin(k * math.pi / 3)) for r in (d, 2 * d) for k in range(6)]
        for i in range(len(nodes)):                       # Metatron's cube: every node joined to every other
            for j in range(i + 1, len(nodes)):
                cv.line([nodes[i], nodes[j]], gold, 0.016, 0.62)
        for x, y in nodes:                                # fruit of life
            cv.poly(H._circle_pts(x, y, d / 2, 90), stroke=gold, sw=0.02, a=0.6)
        # tier rings: where one tier hands over to the next
        data = lay['data']; a = 0
        for T, (ids, _) in list(zip(TIERS, tier_slices(lay)))[:-1]:
            r_out = max(math.hypot(*lay['lenses'][t]['c']) for t in ids)
            cv.poly(H._circle_pts(0, 0, r_out + 0.55, 240), stroke=gold, sw=0.035, a=0.95)
    return under


def render(code, pal='pearl', meta=True):
    return V.style(code, pal, under=metatron(code) if meta else None)


# ------------------------------------------------------------------ decoder
def _read_tier(vals, mm, T, lay, off, nl, key):
    bpc = T['bpc']; sl = vals[off:off + nl * S]
    if bpc == 2:
        syms = [H.LEVEL2SYM[int(i)] for i in np.argmin(np.abs(sl[:, None] - mm[None, :]), 1)]
    else:
        syms = [1 if abs(v - mm[3]) < abs(v - mm[0]) else 0 for v in sl]
    w = keystream(len(syms), bpc, key)
    bits = []
    for sy, wv in zip(syms, w):
        sy ^= wv
        for q in range(bpc - 1, -1, -1):
            bits.append((sy >> q) & 1)
    nb = tier_bytes(nl, bpc)
    by = bytearray(int(''.join(map(str, bits[i * 8:i * 8 + 8])), 2) for i in range(nb))
    for nsym in range(nb - 2, 7, -1):
        try:
            msg, _, errs = reedsolo.RSCodec(nsym).decode(bytes(by))
        except reedsolo.ReedSolomonError:
            continue
        msg = bytes(msg); ln = msg[0] if msg else 0
        if len(msg) >= ln + 3 and binascii.crc_hqx(msg[:1 + ln], 0xFFFF).to_bytes(2, 'big') == msg[1 + ln:3 + ln]:
            return msg[1:1 + ln], len(errs)
    return None


def decode_image(img, keys=(None, None, None)):
    def accept(vals, mm, n, _S):
        lay = V.vlayout(n); res = {}; got = False
        for T, (ids, off), key in zip(TIERS, tier_slices(lay), keys):
            r = _read_tier(vals, mm, T, lay, off, len(ids), key)
            res[T['name']] = r[0] if r else None
            got |= bool(r)
        return dict(tiers=res, n=n) if got else None
    V.ACCEPT = accept
    try:
        return V.decode_image(img)
    finally:
        V.ACCEPT = None
