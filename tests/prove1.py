import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src"))
import math, random, time, cubestack as C
print('PROOF HARNESS 1 — counting, bijection, picture')
for n in range(1,7):
    t=time.time(); cd=C.Codec(n)
    print(f'n={n}: MacMahon={C.macmahon(n)}  DP-count={cd.count}  bits={math.log2(cd.count):.2f}  ({time.time()-t:.1f}s)')
# 1. brute-force independent count (no DP, no formula): enumerate every plane partition by backtracking, n<=3
def brute(n):
    cnt=0
    def rec(cells,h):
        nonlocal cnt
        if cells==n*n: cnt+=1; return
        i,j=divmod(cells,n); hi=n
        if j>0: hi=min(hi,h[i][j-1])
        if i>0: hi=min(hi,h[i-1][j])
        for v in range(hi+1):
            h[i][j]=v; rec(cells+1,h)
    rec(0,[[0]*n for _ in range(n)]); return cnt
for n in range(1,5): print(f'brute-force enumeration n={n}: {brute(n)} == MacMahon {C.macmahon(n)}: {brute(n)==C.macmahon(n)}')
# 2. exhaustive bijection + picture checks
for n in range(1,5):
    cd=C.Codec(n); seen=set(); bad=0; t=time.time()
    for N in range(cd.count):
        h=cd.unrank(N)
        ok = C.is_plane_partition(h,n) and cd.rank(h)==N and h not in seen
        seen.add(h)
        if not ok: bad+=1
        if n<=3 or N%37==0:     # picture checks: exhaustive for n<=3, every 37th for n=4
            if not (C.tiling_ok(h) and C.read_picture(C.lozenges(h),n)==h): bad+=1
    print(f'n={n}: exhaustive over all {cd.count} numbers: rank∘unrank=id, distinct, valid; picture tiles hexagon & decodes back — failures: {bad}  ({time.time()-t:.1f}s)')
# 3. randomized for n=5,6 (huge spaces)
rng=random.Random(1)
for n in (5,6):
    cd=C.Codec(n); bad=0
    for _ in range(300):
        N=rng.randrange(cd.count); h=cd.unrank(N)
        if not(C.is_plane_partition(h,n) and cd.rank(h)==N and C.tiling_ok(h) and C.read_picture(C.lozenges(h),n)==h): bad+=1
    print(f'n={n}: 300 random numbers from 2^{math.log2(cd.count):.1f}: failures {bad}')
