// Hecate Code geometry — mirrors stackcode.py (layout, hexagon_info, anchors) and vesica.py (lens_poly, EYE_BANDS).
export const SQ3 = Math.sqrt(3);
export const A = [1, 0], B = [-0.5, SQ3 / 2];
export const P = (u, v) => [u * A[0] + v * B[0], u * A[1] + v * B[1]];
const SHORT = { z: [A[0] + B[0], A[1] + B[1]], x: A, y: B };
export const SHADE = { z: 0.04, x: 0.2, y: 0.36 };
export const EYE_BANDS = { 1: [[1.17, 1.40]], 2: [[1.17, 1.40], [0.0, 0.94]], 3: [[1.17, 1.40], [0.71, 0.94], [0.0, 0.48]] };
export const BEACON_R = 0.38, SHELL = 0.66, S = 3;
const proj = (x, y, z) => [x - z, y - z];
export function lozenges(h) {                      // isometric picture of a stack: 3n^2 lozenges {t, pts[4]} (axial lattice points)
  const n = h.length, L = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const z = h[i][j]; L.push({ t: 'z', pts: [proj(i, j, z), proj(i + 1, j, z), proj(i + 1, j + 1, z), proj(i, j + 1, z)] }); }
  for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { let a = 0; for (let i = 0; i < n; i++) if (h[i][j] > k) a++; L.push({ t: 'x', pts: [proj(a, j, k), proj(a, j + 1, k), proj(a, j + 1, k + 1), proj(a, j, k + 1)] }); }
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { let b = 0; for (let j = 0; j < n; j++) if (h[i][j] > k) b++; L.push({ t: 'y', pts: [proj(i, b, k), proj(i + 1, b, k), proj(i + 1, b, k + 1), proj(i, b, k + 1)] }); }
  return L;
}
const pyRound3 = (x) => { const r = Math.round(x * 1000) / 1000; return Object.is(r, -0) ? 0 : r; };
export function layout(h) {                         // lenses in canonical order (radius, angle); first two are calibration lenses
  const L = lozenges(h), cs = L.map(({ t, pts }) => { const xy = pts.map((p) => P(p[0], p[1])); return { t, c: [xy.reduce((s, q) => s + q[0], 0) / 4, xy.reduce((s, q) => s + q[1], 0) / 4], pts }; });
  const cen = [cs.reduce((s, q) => s + q.c[0], 0) / cs.length, cs.reduce((s, q) => s + q.c[1], 0) / cs.length];
  const lens = cs.map(({ t, c, pts }) => { const m = SHORT[t], nm = Math.hypot(m[0], m[1]); return { t, c: [c[0] - cen[0], c[1] - cen[1]], m: [m[0] / nm, m[1] / nm], pts }; });
  lens.sort((a, b) => { const ra = pyRound3(Math.hypot(a.c[0], a.c[1])), rb = pyRound3(Math.hypot(b.c[0], b.c[1])); if (ra !== rb) return ra - rb; return Math.atan2(a.c[1], a.c[0]) - Math.atan2(b.c[1], b.c[0]); });
  return lens;
}
// Angle (degrees, physical coordinates) of hexagon vertex 0 for each n; matches src/stackcode.py VERTEX0_DEG.
export const VERTEX0_DEG = { 3: 180, 8: 180 };
export function hexagonInfo(n) {                    // centre and the six vertices (centred), from the flat stack
  const z = Array.from({ length: n }, () => Array(n).fill(0)), seen = new Map();
  for (const { pts } of lozenges(z)) for (const p of pts) seen.set(p.join(','), p);
  const xy = [...seen.values()].map((p) => P(p[0], p[1])), cen = [xy.reduce((s, q) => s + q[0], 0) / xy.length, xy.reduce((s, q) => s + q[1], 0) / xy.length];
  const verts = xy.map((q) => [q[0] - cen[0], q[1] - cen[1]]).filter((q) => Math.abs(Math.hypot(q[0], q[1]) - n) < 1e-6).sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  // Vertex 0 is pinned by angle (SPEC §4), not by where floating-point noise puts the 180-degree vertex in the sort.
  const a0 = (VERTEX0_DEG[n] ?? -120) * Math.PI / 180, gap = (k) => { const d = Math.atan2(verts[k][1], verts[k][0]) - a0; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
  let k0 = 0; for (let k = 1; k < verts.length; k++) if (gap(k) < gap(k0)) k0 = k;
  return { cen, verts: verts.slice(k0).concat(verts.slice(0, k0)) };
}
export function anchors(n) {
  const { verts } = hexagonInfo(n), unit = (q) => { const d = Math.hypot(q[0], q[1]); return [q[0] / d, q[1] / d]; };
  const eyes = {}; [[1, 0], [2, 2], [3, 4]].forEach(([c, k]) => { const u = unit(verts[k]); eyes[c] = { c: [u[0] * (n + 1.45), u[1] * (n + 1.45)], m: [-u[1], u[0]] }; });
  const beacons = [1, 3, 5].map((k) => { const u = unit(verts[k]); return { c: [u[0] * (n + 1.0), u[1] * (n + 1.0)], m: [-u[1], u[0]] }; });
  return { eyes, beacons };
}
const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(a0 + (a1 - a0) * i / n), cy + r * Math.sin(a0 + (a1 - a0) * i / n)]);
export function lensPoly(c, m, s, npts = 36) {      // vesica: two arcs of radius s whose centres are c -/+ m*s/2
  const a = [c[0] - m[0] * s / 2, c[1] - m[1] * s / 2], b = [c[0] + m[0] * s / 2, c[1] + m[1] * s / 2], d = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return arc(a[0], a[1], s, d - Math.PI / 3, d + Math.PI / 3, npts).concat(arc(b[0], b[1], s, d + 2 * Math.PI / 3, d + 4 * Math.PI / 3, npts));
}
export const circlePts = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)]);
export function clipRuns(pts, rmax) { const runs = []; let cur = []; for (const p of pts) { if (Math.hypot(p[0], p[1]) <= rmax) cur.push(p); else if (cur.length) { runs.push(cur); cur = []; } } if (cur.length) runs.push(cur); return runs; }
