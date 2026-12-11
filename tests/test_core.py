"""pytest entry point: fast, deterministic checks (run `pytest -q`).  Long statistical runs: tests/stkstress.py."""
import sys, os, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src"))
import cubestack as C, stackcode as K, hexcode as H


def test_macmahon_matches_enumeration():
    for n in range(1, 5):
        assert C.Codec(n).count == C.macmahon(n)


def test_bijection_exhaustive_small():
    for n in (1, 2, 3):
        cd = C.Codec(n); seen = set()
        for N in range(cd.count):
            h = cd.unrank(N)
            assert C.is_plane_partition(h, n) and cd.rank(h) == N and h not in seen
            assert C.tiling_ok(h) and C.read_picture(C.lozenges(h), n) == h
            seen.add(h)


def test_stack_code_roundtrip_clean():
    code = K.build("https://example.org/vesica", n=7)
    cv, _ = K.style(code, "pearl")
    import numpy as np
    r = K.decode_image(np.array(H.raster(cv, 1400, 2).convert("RGB"))[:, :, ::-1].copy())
    assert r and r["payload"] == code.payload and r["N"] == code.N


def test_wrong_passphrase_reads_tiling_but_not_data():
    code = K.build("secret", n=7, passphrase="lotus")
    cv, _ = K.style(code, "pearl"); import numpy as np
    img = np.array(H.raster(cv, 1400, 2).convert("RGB"))[:, :, ::-1].copy()
    assert K.decode_image(img, "lotus")["payload"] == b"secret"
    bad = K.decode_image(img, "wrong")
    assert bad["payload"] is None and bad["N"] == code.N


def test_symmetric_stacks_formula_and_bijection():
    for n in range(1, 5):
        cd, sc = C.Codec(n), C.SymCodec(n)
        brute = sum(1 for N in range(cd.count) if all(cd.unrank(N)[i][j] == cd.unrank(N)[j][i] for i in range(n) for j in range(n)))
        assert sc.count == brute == C.symmetric_count_formula(n)
        for N in range(0, sc.count, max(1, sc.count // 300)):
            assert sc.rank(sc.unrank(N)) == N


def test_symmetric_code_roundtrip():
    import numpy as np
    N = K.symmetric_stack(7, 123456789)
    code = K.build("sym", N=N, n=7); cv, _ = K.style(code, "night")
    r = K.decode_image(np.array(H.raster(cv, 1400, 2).convert("RGB"))[:, :, ::-1].copy())
    assert r["payload"] == b"sym" and r["symmetric"] and r["sym_id"] == 123456789
