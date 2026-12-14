"""Cube-stack codes, part 1: the mathematics.

  number  <->  plane partition in an n x n x n box (stack of unit cubes)  <->  lozenge tiling of a hexagon

Everything here is exact (Python big integers / Fractions); nothing is estimated.
"""
import itertools, math
from fractions import Fraction
import numpy as np


# ---------------------------------------------------------------- counting (MacMahon)
def macmahon(n):
    """Number of plane partitions in an n x n x n box: prod_{i,j,k=1..n} (i+j+k-1)/(i+j+k-2)."""
    r = Fraction(1)
    for i in range(1, n + 1):
        for j in range(1, n + 1):
            for k in range(1, n + 1):
                r *= Fraction(i + j + k - 1, i + j + k - 2)
    assert r.denominator == 1
    return int(r)


# ---------------------------------------------------------------- ranking / unranking
class Codec:
    """Bijection {0 .. P(n)-1} <-> plane partitions h[i][j] in [0,n], non-increasing along rows and columns."""

    def __init__(s, n):
        s.n = n
        s.rows = sorted((tuple(r) for r in itertools.combinations_with_replacement(range(n, -1, -1), n)), reverse=True)
        s.idx = {r: i for i, r in enumerate(s.rows)}
        R = np.array(s.rows)
        s.below = [np.nonzero((R <= R[i]).all(1))[0] for i in range(len(s.rows))]   # rows entrywise <= row i, in index order
        s.top = s.idx[tuple([n] * n)]
        F = [[1] * len(s.rows)]
        for k in range(1, n + 1):
            prev = F[-1]
            F.append([sum(prev[r] for r in s.below[i]) for i in range(len(s.rows))])
        s.F = F                                                 # F[k][i] = ways to place k more rows under row i
        s.count = F[n][s.top]
        assert s.count == macmahon(n), 'enumeration disagrees with MacMahon'

    def unrank(s, N):
        assert 0 <= N < s.count
        prev, out = s.top, []
        for step in range(s.n):
            left = s.n - step - 1
            for r in s.below[prev]:
                c = s.F[left][r]
                if N < c:
                    out.append(s.rows[r]); prev = r; break
                N -= c
        return tuple(out)

    def rank(s, h):
        if len(h) != s.n:
            raise ValueError('not a plane partition: wrong number of rows')
        prev, N = s.top, 0
        for step, row in enumerate(h):
            left = s.n - step - 1; ri = s.idx.get(tuple(row))
            if ri is None:
                raise ValueError('not a plane partition row: %r' % (tuple(row),))
            for r in s.below[prev]:
                if r == ri:
                    break
                N += s.F[left][r]
            else:                                   # row is not allowed under the previous row (some column increases)
                raise ValueError('not a plane partition: row %d rises above the row before it' % step)
            prev = ri
        return N


def is_plane_partition(h, n):
    return (len(h) == n and all(len(r) == n for r in h) and all(0 <= v <= n for r in h for v in r)
            and all(h[i][j] >= h[i][j + 1] for i in range(n) for j in range(n - 1))
            and all(h[i][j] >= h[i + 1][j] for i in range(n - 1) for j in range(n)))


# ---------------------------------------------------------------- the picture: lozenge tiling
def _proj(x, y, z):
    return (x - z, y - z)


def lozenges(h):
    """The isometric picture of the stack: 3n^2 lozenges, each a frozenset of 4 axial lattice points + a type 'x','y','z'."""
    n = len(h); L = []
    for i in range(n):                                   # top faces, one per column (i, j), at height h
        for j in range(n):
            z = h[i][j]
            L.append(('z', [_proj(i, j, z), _proj(i + 1, j, z), _proj(i + 1, j + 1, z), _proj(i, j + 1, z)]))
    for j in range(n):                                   # x-faces: first thing seen along each ray (y=j, z=k)
        for k in range(n):
            a = sum(1 for i in range(n) if h[i][j] > k)
            L.append(('x', [_proj(a, j, k), _proj(a, j + 1, k), _proj(a, j + 1, k + 1), _proj(a, j, k + 1)]))
    for i in range(n):                                   # y-faces
        for k in range(n):
            b = sum(1 for j in range(n) if h[i][j] > k)
            L.append(('y', [_proj(i, b, k), _proj(i + 1, b, k), _proj(i + 1, b, k + 1), _proj(i, b, k + 1)]))
    return L


def _tris(pts):
    """The two unit triangles (of the triangular lattice with directions (1,0),(0,1),(1,1)) that tile a lozenge."""
    S = set(pts); out = []
    for (u, v) in pts:
        for du, dv in ((0, 0), (-1, 0), (0, -1), (-1, -1), (1, 0), (0, 1)):
            a = (u + du, v + dv)
            for kind, tri in (('a', {a, (a[0] + 1, a[1]), (a[0] + 1, a[1] + 1)}), ('b', {a, (a[0], a[1] + 1), (a[0] + 1, a[1] + 1)})):
                if tri <= S:
                    out.append((kind, a))
    return set(out)


def tiling_ok(h):
    """The 3n^2 lozenges cover 6n^2 distinct triangles exactly once, and fill the regular hexagon of side n."""
    n = len(h); seen = set()
    for t, pts in lozenges(h):
        tr = _tris(pts)
        if len(tr) != 2 or (seen & tr):
            return False
        seen |= tr
    return len(seen) == 6 * n * n


def hexagon_triangles(n):
    return set().union(*[_tris(p) for _, p in lozenges(tuple(tuple([0] * n) for _ in range(n)))]) | set()


def read_picture(L, n):
    """Inverse of lozenges(): recover the plane partition from nothing but the lozenge positions."""
    xs = {}
    for t, pts in L:
        if t == 'x':
            u = min(p[0] for p in pts); v = min(p[1] for p in pts)       # corner (a-k-1, j-k-1) is the min corner
            xs.setdefault(v + 1, []).append(u + 1)                       # v+1 = j-k ; u+1 = a-k
    m = [[0] * n for _ in range(n)]                                      # m[j][k] = x-position of wall at (j,k)
    for v, us in xs.items():
        ks = [k for k in range(n) if 0 <= v + k < n]
        for u, k in zip(sorted(us, reverse=True), ks):
            m[v + k][k] = u + k
    return tuple(tuple(sum(1 for k in range(n) if m[j][k] > i) for j in range(n)) for i in range(n))


# ---------------------------------------------------------------- symmetric plane partitions (h[i][j] == h[j][i])
def symmetric_count_formula(n):
    """Macdonald/Andrews product: prod_{i=1..n} (2i+n-1)/(2i-1) * prod_{1<=i<j<=n} (i+j+n-1)/(i+j-1)."""
    r = Fraction(1)
    for i in range(1, n + 1):
        r *= Fraction(2 * i + n - 1, 2 * i - 1)
    for i in range(1, n + 1):
        for j in range(i + 1, n + 1):
            r *= Fraction(i + j + n - 1, i + j - 1)
    assert r.denominator == 1
    return int(r)


class SymCodec:
    """Bijection {0..S(n)-1} <-> symmetric plane partitions.  A symmetric stack is its upper triangle: row i has n-i entries,
    non-increasing, and row i+1 is entrywise <= row i shifted left by one."""

    def __init__(s, n):
        s.n = n
        s.R = []                                  # R[i]: all non-increasing tuples of length n-i with entries 0..n
        for i in range(n):
            s.R.append(sorted((tuple(r) for r in itertools.combinations_with_replacement(range(n, -1, -1), n - i)), reverse=True))
        s.idx = [{r: k for k, r in enumerate(Ri)} for Ri in s.R]
        s.below = []                              # below[i][k]: rows of level i+1 allowed under row k of level i
        for i in range(n - 1):
            nxt = np.array(s.R[i + 1]); cur = np.array(s.R[i])
            s.below.append([np.nonzero((nxt <= cur[k][1:]).all(1))[0] for k in range(len(cur))])
        s.F = [None] * n; s.F[n - 1] = [1] * len(s.R[n - 1])
        for i in range(n - 2, -1, -1):
            s.F[i] = [sum(s.F[i + 1][r] for r in s.below[i][k]) for k in range(len(s.R[i]))]
        s.count = sum(s.F[0])
        assert s.count == symmetric_count_formula(n), 'DP disagrees with the symmetric-plane-partition formula'

    def unrank(s, N):
        assert 0 <= N < s.count
        rows, k = [], None
        for i in range(s.n):
            cand = range(len(s.R[0])) if i == 0 else s.below[i - 1][k]
            for r in cand:
                c = s.F[i][r]
                if N < c:
                    rows.append(s.R[i][r]); k = r; break
                N -= c
        h = [[0] * s.n for _ in range(s.n)]
        for i, row in enumerate(rows):
            for d, v in enumerate(row):
                h[i][i + d] = v; h[i + d][i] = v
        return tuple(tuple(r) for r in h)

    def rank(s, h):
        if len(h) != s.n or any(len(r) != s.n for r in h) or any(h[i][j] != h[j][i] for i in range(s.n) for j in range(i)):
            raise ValueError('not a symmetric n x n stack')
        N, k = 0, None
        for i in range(s.n):
            row = tuple(h[i][i:]); ri = s.idx[i].get(row)
            if ri is None:
                raise ValueError('not a symmetric plane partition row: %r' % (row,))
            cand = range(len(s.R[0])) if i == 0 else s.below[i - 1][k]
            for r in cand:
                if r == ri:
                    break
                N += s.F[i][r]
            else:
                raise ValueError('not a plane partition: row %d rises above the row before it' % i)
            k = ri
        return N
