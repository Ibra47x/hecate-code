// Hecate Code SVG renderer — mirrors stackcode.style. Colours come from palettes.js (exported from the Python reference).
import { PALETTES } from './palettes.js';
import { codec, rimTicks } from './hecate-core.js';
import { P, EYE_BANDS, BEACON_R, SHELL, S, anchors, hexagonInfo, lensPoly, circlePts, clipRuns } from './geometry.js';
const f = (v) => (Math.round(v * 1e4) / 1e4).toString();
const poly = (pts) => pts.map((p) => f(p[0]) + ',' + f(p[1])).join(' ');
const pathOf = (outer, holes = []) => 'M' + poly(outer).replace(/ /g, 'L') + 'Z' + holes.map((h) => 'M' + poly(h).replace(/ /g, 'L') + 'Z').join('');
export function renderSVG(code, paletteName = 'pearl', { size = 1400, transparent = false, anchorsOnly = false } = {}) {
  const pal = PALETTES[paletteName], n = code.n, ext = n + 3.3, Rm = n + 2.75, r0 = Rm + 0.17, cen = hexagonInfo(n).cen, out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-ext} ${-ext} ${2 * ext} ${2 * ext}" width="${size}" height="${size}" shape-rendering="geometricPrecision">`);
  if (!transparent) out.push(`<rect x="${-ext}" y="${-ext}" width="${2 * ext}" height="${2 * ext}" fill="${pal.paper}"/>`);
  for (const L of anchorsOnly ? [] : code.lay) {                                // cube faces
    const pts = L.pts.map((p) => { const q = P(p[0], p[1]); return [q[0] - cen[0], q[1] - cen[1]]; }).sort((a, b) => Math.atan2(a[1] - L.c[1], a[0] - L.c[0]) - Math.atan2(b[1] - L.c[1], b[0] - L.c[0]));
    out.push(`<polygon points="${poly(pts)}" fill="${pal.face[L.t]}"/>`);
  }
  out.push(`<g fill="none" stroke="${pal.gold}" stroke-width="0.02" stroke-linecap="round">`);   // flower of life
  if (!anchorsOnly) for (let a = -n - 4; a <= n + 4; a++) for (let b = -n - 4; b <= n + 4; b++) {
    const q = P(a, b), x = q[0] - cen[0], y = q[1] - cen[1]; if (Math.hypot(x, y) > n + 3.2) continue;
    for (const run of clipRuns(circlePts(x, y, 1.0, 120), Rm - 0.05)) if (run.length > 1) {
      const far = run.reduce((s, p) => s + Math.hypot(p[0], p[1]), 0) / run.length > n + 0.2;
      out.push(`<polyline points="${poly(run)}" stroke-opacity="${far ? 0.35 : 0.8}"/>`);
    }
  }
  out.push('</g>');
  (anchorsOnly ? [] : code.lay).forEach((L, d) => code.levels[d].forEach((l, j) => {                // shells
    if (!l) return; const s0 = SHELL * j / S, s1 = SHELL * (j + 1) / S;
    out.push(`<path d="${pathOf(lensPoly(L.c, L.m, s1), j ? [lensPoly(L.c, L.m, s0)] : [])}" fill="${pal.tone[L.t][l]}" fill-rule="evenodd"/>`);
  }));
  const { eyes, beacons } = anchors(n);                                         // anchors: 3 nested-ring eyes + 3 beacons
  for (const [t, e] of Object.entries(eyes)) for (const [b0, b1] of EYE_BANDS[t]) out.push(`<path d="${pathOf(lensPoly(e.c, e.m, b1), b0 > 0 ? [lensPoly(e.c, e.m, b0)] : [])}" fill="${pal.ink}" fill-rule="evenodd"/>`);
  for (const e of beacons) out.push(`<path d="${pathOf(lensPoly(e.c, e.m, BEACON_R))}" fill="${pal.ink}"/>`);
  const verts = hexagonInfo(n).verts;
  out.push(`<polygon points="${poly(verts)}" fill="none" stroke="${pal.gold}" stroke-width="0.025"/>`);
  out.push(`<g fill="none" stroke="${pal.gold}"><circle r="${Rm}" stroke-width="0.05"/><circle r="${Rm - 0.11}" stroke-width="0.02"/><circle r="${r0}" stroke-width="0.02"/>`);   // Rosetta rim
  const K = rimTicks(n); if (code.N < 0n || code.N >= codec(n).count) throw new Error('stack number does not fit the rim');
  const bits = code.N.toString(2).padStart(K, '0'); if (bits.length !== K) throw new Error('stack number does not fit the rim');
  for (let i = 0; i < K; i++) { const a = -Math.PI / 2 + 2 * Math.PI * (i + 0.5) / K, one = bits[i] === '1', L = one ? 0.34 : 0.12;
    out.push(`<line x1="${f(r0 * Math.cos(a))}" y1="${f(r0 * Math.sin(a))}" x2="${f((r0 + L) * Math.cos(a))}" y2="${f((r0 + L) * Math.sin(a))}" stroke-width="${one ? 0.07 : 0.05}"/>`); }
  out.push(`</g><circle cx="0" cy="${-(Rm - 0.05)}" r="0.05" fill="${pal.gold}"/></svg>`);
  return out.join('\n');
}
