import fs from 'fs';
import { codec } from '../core/hecate-core.js';
import { layout } from '../core/geometry.js';
const V = JSON.parse(fs.readFileSync(new URL('./layout_vectors.json', import.meta.url))); let bad = 0;
for (const v of V) {
  const lay = layout(codec(v.n).unrank(v.N)); if (lay.length !== v.lenses.length) { bad++; console.log('FAIL count'); continue; }
  let diff = 0; lay.forEach((L, i) => { const p = v.lenses[i]; if (L.t !== p.t || Math.abs(L.c[0] - p.c[0]) > 1e-5 || Math.abs(L.c[1] - p.c[1]) > 1e-5 || Math.abs(L.m[0] - p.m[0]) > 1e-5 || Math.abs(L.m[1] - p.m[1]) > 1e-5) diff++; });
  if (diff) { bad++; console.log('FAIL lens order/geometry differs in', diff, 'lenses for N', v.N); }
}
console.log(bad ? bad + ' FAILURES' : 'ALL LAYOUT CHECKS PASS (' + V.length + ' stacks: lens order, centres, short diagonals identical to Python)'); process.exit(bad ? 1 : 0);
