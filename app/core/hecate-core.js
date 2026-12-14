// Hecate Code — math core (exact, BigInt). Mirrors src/cubestack.py; checked against Python-generated vectors (test/core.test.mjs).
export function macmahon(n) {
  let num = 1n, den = 1n;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) for (let k = 1; k <= n; k++) { num *= BigInt(i + j + k - 1); den *= BigInt(i + j + k - 2 || 1); }
  // the (i+j+k-2) factor is >=1 for n>=1 except i=j=k=1 where it is 1 (k-term (1+1+1-2)=1): fine
  return num / den;
}
export function symmetricCount(n) {          // Macdonald / Andrews product for symmetric plane partitions in an n-box
  let num = 1n, den = 1n;
  for (let i = 1; i <= n; i++) { num *= BigInt(2 * i + n - 1); den *= BigInt(2 * i - 1); }
  for (let i = 1; i <= n; i++) for (let j = i + 1; j <= n; j++) { num *= BigInt(i + j + n - 1); den *= BigInt(i + j - 1); }
  return num / den;
}
function* nonincreasing(len, maxv, prefix = []) {   // all non-increasing tuples, reverse-lexicographic order
  if (prefix.length === len) { yield prefix.slice(); return; }
  const hi = prefix.length ? prefix[prefix.length - 1] : maxv;
  for (let v = hi; v >= 0; v--) { prefix.push(v); yield* nonincreasing(len, maxv, prefix); prefix.pop(); }
}
const key = (r) => r.join(',');
export class Codec {
  constructor(n) {
    this.n = n; this.rows = [...nonincreasing(n, n)]; const R = this.rows.length;
    this.idx = new Map(this.rows.map((r, i) => [key(r), i]));
    this.below = this.rows.map((a) => { const out = []; for (let i = 0; i < R; i++) { const b = this.rows[i]; let ok = true; for (let c = 0; c < n; c++) if (b[c] > a[c]) { ok = false; break; } if (ok) out.push(i); } return out; });
    this.top = this.idx.get(key(Array(n).fill(n)));
    this.F = [Array(R).fill(1n)];
    for (let k = 1; k <= n; k++) { const prev = this.F[k - 1]; this.F.push(this.below.map((bl) => { let s = 0n; for (const r of bl) s += prev[r]; return s; })); }
    this.count = this.F[n][this.top];
    if (this.count !== macmahon(n)) throw new Error('enumeration disagrees with MacMahon');
  }
  unrank(N) {
    N = BigInt(N); if (N < 0n || N >= this.count) throw new RangeError('N out of range');
    let prev = this.top; const out = [];
    for (let step = 0; step < this.n; step++) {
      const left = this.n - step - 1;
      for (const r of this.below[prev]) { const c = this.F[left][r]; if (N < c) { out.push(this.rows[r]); prev = r; break; } N -= c; }
    }
    return out;
  }
  rank(h) {
    if (h.length !== this.n) throw new Error('not a plane partition: wrong number of rows');
    let prev = this.top, N = 0n;
    for (let step = 0; step < this.n; step++) {
      const left = this.n - step - 1, ri = this.idx.get(key(h[step]));
      if (ri === undefined) throw new Error('not a plane partition row');
      let found = false;
      for (const r of this.below[prev]) { if (r === ri) { found = true; break; } N += this.F[left][r]; }
      if (!found) throw new Error('not a plane partition: row ' + step + ' rises above the row before it');
      prev = ri;
    }
    return N;
  }
}
export class SymCodec {
  constructor(n) {
    this.n = n; this.R = []; this.idx = [];
    for (let i = 0; i < n; i++) { const rows = [...nonincreasing(n - i, n)]; this.R.push(rows); this.idx.push(new Map(rows.map((r, k) => [key(r), k]))); }
    this.below = [];
    for (let i = 0; i < n - 1; i++) this.below.push(this.R[i].map((cur) => { const out = []; this.R[i + 1].forEach((nx, k) => { let ok = true; for (let c = 0; c < nx.length; c++) if (nx[c] > cur[c + 1]) { ok = false; break; } if (ok) out.push(k); }); return out; }));
    this.F = Array(n); this.F[n - 1] = this.R[n - 1].map(() => 1n);
    for (let i = n - 2; i >= 0; i--) this.F[i] = this.R[i].map((_, k) => { let s = 0n; for (const r of this.below[i][k]) s += this.F[i + 1][r]; return s; });
    this.count = this.F[0].reduce((a, b) => a + b, 0n);
    if (this.count !== symmetricCount(n)) throw new Error('symmetric DP disagrees with the product formula');
  }
  unrank(N) {
    N = BigInt(N); if (N < 0n || N >= this.count) throw new RangeError('id out of range');
    const rows = []; let k = null;
    for (let i = 0; i < this.n; i++) {
      const cand = i === 0 ? this.R[0].map((_, q) => q) : this.below[i - 1][k];
      for (const r of cand) { const c = this.F[i][r]; if (N < c) { rows.push(this.R[i][r]); k = r; break; } N -= c; }
    }
    const h = Array.from({ length: this.n }, () => Array(this.n).fill(0));
    rows.forEach((row, i) => row.forEach((v, d) => { h[i][i + d] = v; h[i + d][i] = v; }));
    return h;
  }
  rank(h) {
    if (h.length !== this.n || h.some((r) => r.length !== this.n) || h.some((r, i) => r.some((v, j) => j < i && v !== h[j][i]))) throw new Error('not a symmetric n x n stack');
    let N = 0n, k = null;
    for (let i = 0; i < this.n; i++) {
      const ri = this.idx[i].get(key(h[i].slice(i)));
      if (ri === undefined) throw new Error('not a symmetric plane partition row');
      const cand = i === 0 ? this.R[0].map((_, q) => q) : this.below[i - 1][k];
      let found = false;
      for (const r of cand) { if (r === ri) { found = true; break; } N += this.F[i][r]; }
      if (!found) throw new Error('not a plane partition: row ' + i + ' rises above the row before it');
      k = ri;
    }
    return N;
  }
}
const _c = {}, _s = {};
export const codec = (n) => (_c[n] ??= new Codec(n));
// Ticks on the Rosetta rim: 72, or more when the stack count needs more bits (73 at n=8). SPEC §6; matches stackcode.rim_ticks.
export const rimTicks = (n) => Math.max(72, (codec(n).count - 1n).toString(2).length);
export const symCodec = (n) => (_s[n] ??= new SymCodec(n));
export function namedStack(n, kind) {
  const f = { pyramid: (i, j) => Math.max(0, n - i - j), cube: () => n, steps: (i, j) => Math.max(0, n - Math.max(i, j)),
    terraces: (i, j) => Math.max(0, Math.floor((n - i - j + 1) / 2) * 2 - ((i + j) % 2 ? 1 : 0)),
    valley: (i, j) => ((i + j) < n ? Math.max(0, n - 1 - Math.floor((i + j) / 2)) : 0) }[kind];
  let h = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => Math.min(n, f(i, j))));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i && h[i][j] > h[i - 1][j]) h[i][j] = h[i - 1][j]; if (j && h[i][j] > h[i][j - 1]) h[i][j] = h[i][j - 1]; }
  return h;
}
