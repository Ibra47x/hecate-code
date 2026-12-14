// Hecate Code camera decoder — JavaScript port of src/stackcode.py (decode_image) on OpenCV.js.
// Pipeline: eye finder (strict, then perspective-tolerant) -> homography (eyes + beacons, scored by lens blobs inside the hexagon)
//           -> canonical warp + paper normalisation -> triangle shades -> Hungarian tiling -> stack number N (+ Rosetta rim as 2nd copy)
//           -> shell reading -> key -> Reed-Solomon.   Verified against the Python reference (app/test/decoder.test.mjs).
import { codec, symCodec, rimTicks } from './hecate-core.js';
import { P, S, SHELL, SQ3, BEACON_R, EYE_BANDS, lozenges, layout, hexagonInfo, anchors } from './geometry.js';
import { decodeShells, decodeLayers } from './shells.js';

const LENS_K = 2 * Math.PI / 3 - SQ3 / 2, EYE_AREA = LENS_K * 1.4 * 1.4;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const applyH = (H, p) => { const w = H[6] * p[0] + H[7] * p[1] + H[8]; return [(H[0] * p[0] + H[1] * p[1] + H[2]) / w, (H[3] * p[0] + H[4] * p[1] + H[5]) / w]; };
const localScale = (H) => { const p0 = applyH(H, [0, 0]), p1 = applyH(H, [1, 0]), p2 = applyH(H, [0, 1]); const u = [p1[0] - p0[0], p1[1] - p0[1]], v = [p2[0] - p0[0], p2[1] - p0[1]]; return Math.sqrt(Math.abs(u[0] * v[1] - u[1] * v[0])); };
function inv3(m) { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C; if (Math.abs(det) < 1e-12) return null; return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det]; }
const mul3 = (A, B) => { const o = new Array(9).fill(0); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) o[r * 3 + c] += A[r * 3 + k] * B[k * 3 + c]; return o; };
function affine3(src, dst) { const M = [src[0][0], src[0][1], 1, src[1][0], src[1][1], 1, src[2][0], src[2][1], 1], Mi = inv3(M); if (!Mi) return null; const row = (k) => [0, 1, 2].map((r) => Mi[r * 3] * dst[0][k] + Mi[r * 3 + 1] * dst[1][k] + Mi[r * 3 + 2] * dst[2][k]); return [...row(0), ...row(1), 0, 0, 1]; }
function percentile(sorted, p) { const idx = p / 100 * (sorted.length - 1), lo = Math.floor(idx), hi = Math.min(sorted.length - 1, lo + 1); return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo); }
const sortedCopy = (a) => Float32Array.from(a).sort();
const median = (arr) => { const s = Float32Array.from(arr).sort(), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function findHomography(cv, src, dst, ransacThr) {
  const sm = cv.matFromArray(src.length, 1, cv.CV_32FC2, src.flat()), dm = cv.matFromArray(dst.length, 1, cv.CV_32FC2, dst.flat());
  let H = null, inl = 0;
  try { const mask = new cv.Mat(); const m = cv.findHomography(sm, dm, ransacThr ? cv.RANSAC : 0, ransacThr || 3, mask); if (m && m.rows === 3) { H = Array.from(m.data64F); if (ransacThr) for (let i = 0; i < mask.rows; i++) inl += mask.data[i] ? 1 : 0; else inl = src.length; } m && m.delete(); mask.delete(); } catch (e) { H = null; }
  sm.delete(); dm.delete();
  return H && H.every(Number.isFinite) ? { H, inl } : null;
}

// ---------------------------------------------------------------- Hungarian (rectangular-safe, O(n^3), costs may be large)
function hungarian(cost) {
  const n = cost.length, m = cost[0].length, u = new Float64Array(n + 1), v = new Float64Array(m + 1), p = new Int32Array(m + 1), way = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const minv = new Float64Array(m + 1).fill(Infinity), used = new Uint8Array(m + 1);
    do {
      used[j0] = 1; const i0 = p[j0]; let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]) { const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (cur < minv[j]) { minv[j] = cur; way[j] = j0; } if (minv[j] < delta) { delta = minv[j]; j1 = j; } }
      for (let j = 0; j <= m; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const rowToCol = new Array(n).fill(-1); for (let j = 1; j <= m; j++) if (p[j]) rowToCol[p[j] - 1] = j - 1; return rowToCol;
}

// ---------------------------------------------------------------- lattice helpers (cubestack.py)
const triPts = (kind, a) => { const [u, v] = a; return kind === 'a' ? [[u, v], [u + 1, v], [u + 1, v + 1]] : [[u, v], [u, v + 1], [u + 1, v + 1]]; };
const pk = (p) => p[0] + ',' + p[1];
function trisOf(pts) {
  const set = new Set(pts.map(pk)), out = new Map();
  for (const [u, v] of pts) for (const [du, dv] of [[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1]]) {
    const a = [u + du, v + dv];
    for (const kind of ['a', 'b']) if (triPts(kind, a).every((q) => set.has(pk(q)))) out.set(kind + ':' + a.join(','), [kind, a]);
  }
  return out;
}
const _triCache = {};
function hexTriangles(n) { if (_triCache[n]) return _triCache[n]; const z = Array.from({ length: n }, () => Array(n).fill(0)), all = new Map(); for (const { pts } of lozenges(z)) for (const [k, v] of trisOf(pts)) all.set(k, v); return (_triCache[n] = [...all.values()].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1][0] - y[1][0] || x[1][1] - y[1][1]))); }
const PARTNER = { 'a,z': (u, v) => ['b', [u, v]], 'b,z': (u, v) => ['a', [u, v]], 'b,x': (u, v) => ['a', [u, v + 1]], 'a,x': (u, v) => ['b', [u, v - 1]], 'a,y': (u, v) => ['b', [u + 1, v]], 'b,y': (u, v) => ['a', [u - 1, v]] };
function readPicture(L, n) {
  const xs = new Map();
  for (const { t, pts } of L) if (t === 'x') { const u = Math.min(...pts.map((p) => p[0])), v = Math.min(...pts.map((p) => p[1])); if (!xs.has(v + 1)) xs.set(v + 1, []); xs.get(v + 1).push(u + 1); }
  const m = Array.from({ length: n }, () => Array(n).fill(0));
  for (const [v, us] of xs) { const ks = []; for (let k = 0; k < n; k++) if (v + k >= 0 && v + k < n) ks.push(k); us.sort((a, b) => b - a); for (let q = 0; q < Math.min(us.length, ks.length); q++) m[v + ks[q]][ks[q]] = us[q] + ks[q]; }
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => { let c = 0; for (let k = 0; k < n; k++) if (m[j][k] > i) c++; return c; }));
}
function isPlanePartition(h, n) { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (h[i][j] < 0 || h[i][j] > n) return false; if (i && h[i][j] > h[i - 1][j]) return false; if (j && h[i][j] > h[i][j - 1]) return false; } return true; }
function tilingOk(h) {                                // the picture's lozenges tile the hexagon exactly once
  const n = h.length, seen = new Map(); for (const { pts } of lozenges(h)) for (const [k] of trisOf(pts)) { /* each lozenge = 2 triangles */ }
  const cnt = new Map(); for (const { pts } of lozenges(h)) { const t = [...trisOf(pts).keys()]; for (const k of t) cnt.set(k, (cnt.get(k) || 0) + 1); }
  const all = hexTriangles(n); if (cnt.size !== all.length) return false; for (const [k] of cnt) if (!all.some(([kk, a]) => kk + ':' + a.join(',') === k)) return false; return true;
}

// ---------------------------------------------------------------- eye finder
function layersOf(hier, i) { let best = 1, c = hier[i * 4 + 2]; while (c !== -1) { let cc = hier[c * 4 + 2]; while (cc !== -1) { best = Math.max(best, 1 + layersOf(hier, cc)); cc = hier[cc * 4]; } c = hier[c * 4]; } return best; }
function findEyes(cv, g, w, h, mode, relaxed) {
  const blur = new cv.Mat(), bw = new cv.Mat(); cv.GaussianBlur(g, blur, new cv.Size(0, 0), 1.0);
  if (mode === 'otsu') cv.threshold(blur, bw, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU);
  else if (mode === 'range') { const s = sortedCopy(blur.data), lo = percentile(s, 3), hi = percentile(s, 97); cv.threshold(blur, bw, lo + 0.45 * (hi - lo), 255, cv.THRESH_BINARY_INV); }
  else cv.adaptiveThreshold(blur, bw, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, (Math.floor(Math.min(w, h) / 8)) | 1, 10);
  const cnts = new cv.MatVector(), hierM = new cv.Mat(); cv.findContours(bw, cnts, hierM, cv.RETR_TREE, cv.CHAIN_APPROX_NONE);
  blur.delete(); bw.delete();
  const N = cnts.size(), hier = Int32Array.from(hierM.data32S), cap = 0.1 * w * h, comps = [], cand = [];
  for (let i = 0; i < N; i++) {
    let d = 0, p = hier[i * 4 + 3]; while (p !== -1) { d++; p = hier[p * 4 + 3]; }
    const c = cnts.get(i); if (d % 2 || c.rows < 8) { c.delete(); continue; }
    const Ar = cv.contourArea(c); if (Ar < 12) { c.delete(); continue; }
    const mo = cv.moments(c); if (!mo.m00) { c.delete(); continue; }
    const xy = [mo.m10 / mo.m00, mo.m01 / mo.m00]; comps.push([xy[0], xy[1], Ar]);
    if (Ar >= 200 && Ar <= cap) { const hull = new cv.Mat(); cv.convexHull(c, hull, false, true); const HA = cv.contourArea(hull); hull.delete(); if (HA > 0 && Ar / HA > 0.88) { const Ly = layersOf(hier, i); if (Ly >= 1 && Ly <= 3) cand.push({ A: Ar, xy, L: Ly }); } }
    c.delete();
  }
  cnts.delete(); hierM.delete();
  const by = {}; for (const L of [1, 2, 3]) by[L] = cand.filter((c) => c.L === L).sort((a, b) => b.A - a.A).slice(0, 40);
  const [arLo, arHi, spMax] = relaxed ? [0.1, 10.0, 3.5] : [0.3, 3.3, 1.6], ranked = [];
  for (const b of by[2]) for (const c of by[3]) {
    if (!(arLo < b.A / c.A && b.A / c.A < arHi)) continue;
    for (const a of by[1]) {
      if (!(arLo < a.A / b.A && a.A / b.A < arHi)) continue;
      const sd = [dist(a.xy, b.xy), dist(b.xy, c.xy), dist(a.xy, c.xy)], spread = Math.max(...sd) / Math.min(...sd); if (spread > spMax) continue;
      let score = (spread - 1) + Math.abs(Math.log(b.A / c.A)) + Math.abs(Math.log(a.A / b.A));
      if (relaxed) score = 0.5 * score - 0.8 * Math.log(a.A + b.A + c.A);
      ranked.push([score, [a, b, c]]);
    }
  }
  ranked.sort((x, y) => x[0] - y[0]);
  if (!ranked.length) return null;
  return { triples: relaxed ? ranked.slice(0, 4).map((r) => r[1]) : [ranked[0][1]], comps };
}

// ---------------------------------------------------------------- canonical image, shades, tiling
function warpCanonical(cv, gMat, Hm, s, size) {
  const T = [s, 0, size / 2, 0, s, size / 2, 0, 0, 1], inv = inv3(Hm); if (!inv) return null; const Mw = mul3(T, inv), r_ = localScale(Hm);
  const src = r_ > s ? (() => { const b = new cv.Mat(); cv.GaussianBlur(gMat, b, new cv.Size(0, 0), Math.max(0.5, 0.35 * r_ / s)); return b; })() : gMat;
  const dst = new cv.Mat(), M = cv.matFromArray(3, 3, cv.CV_64FC1, Mw);
  cv.warpPerspective(src, dst, M, new cv.Size(size, size), cv.INTER_LINEAR, cv.BORDER_REPLICATE, new cv.Scalar(0)); M.delete(); if (src !== gMat) src.delete();
  const out = Float32Array.from(dst.data); dst.delete(); return out;
}
function paperSurface(can, n, s, size, cell = 30) {
  const nb = Math.floor(size / cell), xs = [], ys = [], vs = [];
  for (let by = 0; by < nb; by++) for (let bx = 0; bx < nb; bx++) {
    const cx = (bx + 0.5) * cell - size / 2, cy = (by + 0.5) * cell - size / 2, r = Math.hypot(cx, cy) / s;
    if (r > n + 1.0 && r < n + 2.5) { const blk = []; for (let y = by * cell; y < (by + 1) * cell; y++) for (let x = bx * cell; x < (bx + 1) * cell; x++) blk.push(can[y * size + x]); xs.push(cx / s); ys.push(cy / s); vs.push(percentile(Float32Array.from(blk).sort(), 85)); }
  }
  const rows = xs.map((x, i) => [1, x, ys[i], x * x, x * ys[i], ys[i] * ys[i]]), AtA = Array.from({ length: 6 }, () => new Array(6).fill(0)), Atb = new Array(6).fill(0);
  rows.forEach((r, i) => { for (let a = 0; a < 6; a++) { Atb[a] += r[a] * vs[i]; for (let b = 0; b < 6; b++) AtA[a][b] += r[a] * r[b]; } });
  for (let i = 0; i < 6; i++) { let piv = i; for (let r = i + 1; r < 6; r++) if (Math.abs(AtA[r][i]) > Math.abs(AtA[piv][i])) piv = r; [AtA[i], AtA[piv]] = [AtA[piv], AtA[i]]; [Atb[i], Atb[piv]] = [Atb[piv], Atb[i]]; for (let r = i + 1; r < 6; r++) { const f = AtA[r][i] / AtA[i][i]; for (let c = i; c < 6; c++) AtA[r][c] -= f * AtA[i][c]; Atb[r] -= f * Atb[i]; } }
  const co = new Array(6); for (let i = 5; i >= 0; i--) { let sum = Atb[i]; for (let c = i + 1; c < 6; c++) sum -= AtA[i][c] * co[c]; co[i] = sum / AtA[i][i]; }
  const out = new Float32Array(size * size);
  for (let gy = 0; gy < size; gy++) { const Y = (gy - size / 2) / s; for (let gx = 0; gx < size; gx++) { const X = (gx - size / 2) / s; out[gy * size + gx] = co[0] + co[1] * X + co[2] * Y + co[3] * X * X + co[4] * X * Y + co[5] * Y * Y; } }
  return out;
}
function normalise(cv, gMat, Hm, n, s, size) {
  const can = warpCanonical(cv, gMat, Hm, s, size); if (!can) return null; const paper = paperSurface(can, n, s, size);
  for (let i = 0; i < can.length; i++) { const v = can[i] / (paper[i] + 1) * 255; can[i] = v < 0 ? 0 : v > 255 ? 255 : v; }
  return can;
}
function classify(can, n, s, size) {
  const tris = hexTriangles(n), cen = hexagonInfo(n).cen, vals = new Map(), sortedAll = sortedCopy(can), inkCut = 0.55 * percentile(sortedAll, 90);
  for (const [kind, a] of tris) {
    const q = triPts(kind, a).map((p) => { const pp = P(p[0], p[1]); return [pp[0] - cen[0], pp[1] - cen[1]]; }), g = [(q[0][0] + q[1][0] + q[2][0]) / 3, (q[0][1] + q[1][1] + q[2][1]) / 3];
    const poly = q.map((qi) => [Math.trunc(size / 2 + (g[0] + 0.86 * (qi[0] - g[0])) * s), Math.trunc(size / 2 + (g[1] + 0.86 * (qi[1] - g[1])) * s)]);
    const x0 = Math.min(...poly.map((p) => p[0])), x1 = Math.max(...poly.map((p) => p[0])), y0 = Math.min(...poly.map((p) => p[1])), y1 = Math.max(...poly.map((p) => p[1])), px = [];
    const sgn = (p, a_, b_) => (p[0] - b_[0]) * (a_[1] - b_[1]) - (a_[0] - b_[0]) * (p[1] - b_[1]);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const pt = [x, y], d1 = sgn(pt, poly[0], poly[1]), d2 = sgn(pt, poly[1], poly[2]), d3 = sgn(pt, poly[2], poly[0]);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) && x >= 0 && y >= 0 && x < size && y < size) { const v = can[y * size + x]; if (v > inkCut) px.push(v); }
    }
    vals.set(kind + ':' + a.join(','), px.length >= 15 ? median(px) : 128);
  }
  const keys = [...vals.keys()], arr = Float32Array.from(keys.map((k) => vals.get(k))), srt = sortedCopy(arr);
  let cs = [percentile(srt, 10), percentile(srt, 50), percentile(srt, 90)], asg = new Array(arr.length).fill(0);
  for (let it = 0; it < 12; it++) { asg = Array.from(arr, (v) => { let bi = 0, bd = Infinity; for (let k = 0; k < 3; k++) { const d = Math.abs(v - cs[k]); if (d < bd) { bd = d; bi = k; } } return bi; }); cs = cs.map((c, k) => { let sum = 0, cnt = 0; asg.forEach((a, i) => { if (a === k) { sum += arr[i]; cnt++; } }); return cnt ? sum / cnt : c; }); }
  const order = [0, 1, 2].sort((x, y) => cs[y] - cs[x]), names = {}; names[order[0]] = 'z'; names[order[1]] = 'x'; names[order[2]] = 'y';
  return { vals, cs, mu: { z: cs[order[0]], x: cs[order[1]], y: cs[order[2]] } };
}
function bestTiling(vals, mu, n) {
  const A_ = [...vals.keys()].filter((k) => k[0] === 'a').sort(), B_ = [...vals.keys()].filter((k) => k[0] === 'b').sort(), bi = new Map(B_.map((k, i) => [k, i]));
  if (A_.length !== B_.length) return null; const BIG = 1e9, cost = A_.map(() => new Array(B_.length).fill(BIG));
  A_.forEach((key, i) => { const a = key.slice(2).split(',').map(Number); for (const t of 'zxy') { const [pk_, pa] = PARTNER['a,' + t](a[0], a[1]), j = bi.get(pk_ + ':' + pa.join(',')); if (j !== undefined) cost[i][j] = (vals.get(key) - mu[t]) ** 2 + (vals.get(pk_ + ':' + pa.join(',')) - mu[t]) ** 2; } });
  const r2c = hungarian(cost), L = [];
  for (let i = 0; i < A_.length; i++) {
    const j = r2c[i]; if (j < 0 || cost[i][j] >= BIG) return null; const a = A_[i].slice(2).split(',').map(Number), b = B_[j].slice(2).split(',').map(Number);
    let t = null; for (const tt of 'zxy') { const [, pa] = PARTNER['a,' + tt](a[0], a[1]); if (pa[0] === b[0] && pa[1] === b[1]) { t = tt; break; } } if (!t) return null;
    const set = new Map(); for (const p of [...triPts('a', a), ...triPts('b', b)]) set.set(pk(p), p); L.push({ t, pts: [...set.values()].sort((x, y) => x[0] - y[0] || x[1] - y[1]) });
  }
  return L.length === 3 * n * n ? L : null;
}

// ---------------------------------------------------------------- hexagon-evidence score (selects the homography)
function pointInConvex(poly, p) { let pos = false, neg = false; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (cr > 0) pos = true; if (cr < 0) neg = true; } return !(pos && neg); }
function hexScore(Hb, comps, n, eyePx, w, h) {
  const verts = hexagonInfo(n).verts, wh = verts.map((v) => applyH(Hb, v)); if (!wh.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) return -1;
  const sc = localScale(Hb); if (!Number.isFinite(sc) || sc < 2) return -1;
  if (wh.some((p) => p[0] < -0.3 * w || p[0] > 1.3 * w || p[1] < -0.3 * h || p[1] > 1.3 * h)) return -1;
  for (const e of eyePx) if (pointInConvex(wh, e)) return -1;
  const la = LENS_K * sc * sc; let cnt = 0; for (const c of comps) if (c[2] > 0.03 * la && c[2] < 2.5 * la && pointInConvex(wh, c)) cnt++; return cnt;
}

// ---------------------------------------------------------------- rim (Rosetta) reader: 2nd copy of N
function readRim(cv, gMat, Hm, n, s, ticks = rimTicks(n)) {
  const size = Math.floor(2 * (n + 4.2) * s), can = warpCanonical(cv, gMat, Hm, s, size); if (!can) return null; const r0 = n + 2.75 + 0.17, sig = [];
  const K = ticks; for (let i = 0; i < K; i++) { const a = -Math.PI / 2 + 2 * Math.PI * (i + 0.5) / K, x = Math.round(size / 2 + (r0 + 0.25) * Math.cos(a) * s), y = Math.round(size / 2 + (r0 + 0.25) * Math.sin(a) * s); let sum = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += can[(y + dy) * size + (x + dx)]; sig.push(-sum / 9); }
  const srt = sortedCopy(sig), lo = percentile(srt, 3), hi = percentile(srt, 97); if (hi - lo < 12) return null; const thr = (lo + hi) / 2;
  const N = BigInt('0b' + sig.map((v) => (v > thr ? '1' : '0')).join('')); return N < codec(n).count ? N : null;
}

// ---------------------------------------------------------------- one decode attempt for a given eye triple and n
function attempt(cv, gMat, w, h, comps, eyePx, n, passphrase) {
  const { eyes, beacons } = anchors(n), physEye = [1, 2, 3].map((t) => eyes[t].c), bp = beacons.map((b) => b.c);
  let Hm = affine3(physEye, eyePx); if (!Hm) return null; let rpx = localScale(Hm);
  const barea = LENS_K * BEACON_R ** 2 * rpx ** 2, pred = bp.map((p) => applyH(Hm, p));
  const cands = bp.map((_, k) => comps.filter((c) => c[2] > 0.12 * barea && c[2] < 6.0 * barea && dist([c[0], c[1]], pred[k]) < 5.0 * rpx).map((c) => [c[0], c[1]]));
  const opts = cands.map((cd, k) => [null, ...[...cd.keys()].sort((a, b) => dist(cd[a], pred[k]) - dist(cd[b], pred[k])).slice(0, 7)]);
  let bestFit = null, bestKey = null, bestRes = 1e9;
  for (const c0 of opts[0]) for (const c1 of opts[1]) for (const c2 of opts[2]) {
    const combo = [c0, c1, c2], use = [0, 1, 2].filter((k) => combo[k] !== null); if (!use.length) continue;
    const src = [...physEye, ...use.map((k) => bp[k])], dst = [...eyePx, ...use.map((k) => cands[k][combo[k]])]; if (src.length < 4) continue;
    const fit = findHomography(cv, src, dst, 0); if (!fit) continue; const Hb = fit.H;
    let res = src.reduce((sum, p, i) => sum + dist(applyH(Hb, p), dst[i]), 0) / src.length / rpx; res += 0.12 * (3 - use.length); if (res > 0.6) continue;
    const key = [hexScore(Hb, comps, n, eyePx, w, h), -res]; if (!bestFit || key[0] > bestKey[0] || (key[0] === bestKey[0] && key[1] > bestKey[1])) { bestFit = Hb; bestKey = key; bestRes = res; }
  }
  if (bestFit && bestRes < 0.5) { Hm = bestFit; rpx = localScale(Hm); }
  const s = 60, size = Math.floor(2 * (n + 3.0) * s), cenH = hexagonInfo(n).cen; let L = null, Hcur = Hm, can = null;
  for (let it = 0; it < 3; it++) {
    can = normalise(cv, gMat, Hcur, n, s, size); if (!can) return null;
    const sorted = sortedCopy(can); if (percentile(sorted, 99) - percentile(sorted, 1) < 20) return null;
    const cl = classify(can, n, s, size), vs = [...cl.vals.values()]; if (Math.max(...cl.cs) - Math.min(...cl.cs) < 20) return null;
    L = bestTiling(cl.vals, cl.mu, n); if (!L) return null; if (it === 2) break;
    const pc = L.map(({ pts }) => { const xy = pts.map((p) => P(p[0], p[1])); return [xy.reduce((a, q) => a + q[0], 0) / 4 - cenH[0], xy.reduce((a, q) => a + q[1], 0) / 4 - cenH[1]]; });
    const sn = localScale(Hcur), blobs = comps.filter((c) => c[2] > 0.03 * sn * sn && c[2] < 1.6 * LENS_K * sn * sn).map((c) => [c[0], c[1]]); if (blobs.length < 20) break;
    const pp = pc.map((p) => applyH(Hcur, p)), src = [], dst = [];
    pp.forEach((p, i) => { let bi = -1, bd = Infinity; blobs.forEach((b, j) => { const d = dist(b, p); if (d < bd) { bd = d; bi = j; } }); if (bd < 0.6 * sn) { src.push(pc[i]); dst.push(blobs[bi]); } });
    if (src.length < 20) break; const fit = findHomography(cv, src, dst, 0.2 * sn); if (!fit || fit.inl < 15) break; Hcur = fit.H;
  }
  const h0 = readPicture(L, n); const cands2 = []; let rimN = readRim(cv, gMat, Hcur, n, s);
  if (isPlanePartition(h0, n) && tilingOk(h0)) cands2.push(codec(n).rank(h0));
  if (rimTicks(n) !== 72 && !cands2.includes(rimN)) { const legacy = readRim(cv, gMat, Hcur, n, s, 72); if (legacy !== null && cands2.includes(legacy)) rimN = legacy; }   // 0.1.0 printed 72 ticks at every n
  if (rimN !== null && !cands2.includes(rimN)) cands2.push(rimN);
  if (!cands2.length) return null;
  let first = null;
  for (const N of cands2) {
    const r = finish(N, can, n, s, size, passphrase); if (!r) continue; r.rimOk = rimN === N;
    if (r.payload) return r; first = first || r;
  }
  return first;
}
function finish(N, can, n, s, size, passphrase) {
  const hh = codec(n).unrank(N), lay = layout(hh), pr = Math.max(2, Math.floor(0.075 * s)), symmetric = hh.every((r, i) => r.every((v, j) => v === hh[j][i]));
  const at = (p) => { const cx = Math.round(size / 2 + p[0] * s), cy = Math.round(size / 2 + p[1] * s); let sum = 0, cnt = 0; for (let dy = -pr; dy <= pr; dy++) for (let dx = -pr; dx <= pr; dx++) if (dx * dx + dy * dy <= pr * pr) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= size || y >= size) return 128; sum += can[y * size + x]; cnt++; } return sum / cnt; };
  const shells = (L) => { const M = [-L.m[1], L.m[0]], out = []; for (let j = 0; j < S; j++) { const tj = (SQ3 / 2) * SHELL * (j + 0.5) / S; out.push((at([L.c[0] + M[0] * tj, L.c[1] + M[1] * tj]) + at([L.c[0] - M[0] * tj, L.c[1] - M[1] * tj])) / 2); } return out; };
  const a = shells(lay[0]), b = shells(lay[1]), m3 = a[0], m0 = (b[0] + b[1] + b[2]) / 3;
  if (!(m0 - m3 > 50)) return { N, n, payload: null, symmetric, note: 'tiling read, shells unreadable' };
  const bits = lay.slice(2).map((L) => shells(L).map((v) => (Math.abs(v - m3) < Math.abs(v - m0) ? 1 : 0))), pws = [...new Set([...(Array.isArray(passphrase) ? passphrase : [passphrase]), ''])], layers = decodeLayers(bits, N.toString(), pws);
  return layers.length ? { N, n, payload: layers[0].payload, corrected: layers[0].corrected, layers, symmetric, shellBits: bits } : { N, n, payload: null, symmetric, shellBits: bits, note: 'tiling read; shells locked or damaged (wrong passphrase?)' };
}

// ---------------------------------------------------------------- public API
/** gray: Uint8Array w*h (row-major, 0..255). Returns {N (BigInt), n, payload|null, symmetric, ...} or null. */
export function decodeGray(cv, gray, w, h, passphrase = '') {
  let g0 = cv.matFromArray(h, w, cv.CV_8UC1, Array.from(gray)), W = w, Hh = h;
  if (Math.max(w, h) > 1800) { const f = 1800 / Math.max(w, h), d = new cv.Mat(); cv.resize(g0, d, new cv.Size(Math.round(w * f), Math.round(h * f)), 0, 0, cv.INTER_AREA); g0.delete(); g0 = d; W = d.cols; Hh = d.rows; }
  let partial = null;
  try {
    for (const invert of [false, true]) {
      const g = invert ? (() => { const m = new cv.Mat(); cv.bitwise_not(g0, m); return m; })() : g0;
      try {
        for (const relaxed of [false, true]) {
          if (relaxed && partial && partial.rimOk) return partial;
          for (const mode of ['otsu', 'range', 'adaptive']) {
            const r = findEyes(cv, g, W, Hh, mode, relaxed); if (!r) continue;
            for (const [a, b, c] of r.triples) {
              const eyePx = [a.xy, b.xy, c.xy], rest = Math.sqrt((a.A + b.A + c.A) / 3 / EYE_AREA), side = (dist(eyePx[0], eyePx[1]) + dist(eyePx[1], eyePx[2]) + dist(eyePx[0], eyePx[2])) / 3 / rest, n0 = side / SQ3 - 1.45;
              const ns = relaxed ? [3, 4, 5, 6, 7, 8].sort((x, y) => Math.abs(x - n0) - Math.abs(y - n0)).slice(0, 6) : [...new Set([Math.round(n0), Math.round(n0) - 1, Math.round(n0) + 1])].filter((q) => q >= 3 && q <= 8).sort((x, y) => Math.abs(x - n0) - Math.abs(y - n0));
              for (const n of ns) {
                const out = attempt(cv, g, W, Hh, r.comps, eyePx, n, passphrase);
                if (out && out.payload) { out.inverted = invert; return out; }
                if (out && out.rimOk) { out.inverted = invert; return out; }
                if (out && !partial) partial = out;
              }
            }
          }
        }
      } finally { if (invert) g.delete(); }
    }
  } finally { g0.delete(); }
  return partial;
}
