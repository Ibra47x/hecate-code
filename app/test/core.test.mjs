import fs from 'fs';
import { macmahon, symmetricCount, codec, symCodec, namedStack } from '../core/hecate-core.js';
const V = JSON.parse(fs.readFileSync(new URL('./vectors.json', import.meta.url)));
let bad = 0; const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAIL', m, JSON.stringify(a), JSON.stringify(b)); } };
for (const [n, v] of Object.entries(V.macmahon)) eq(macmahon(+n).toString(), v, 'macmahon ' + n);
for (const [n, v] of Object.entries(V.sym)) eq(symmetricCount(+n).toString(), v, 'sym ' + n);
let t = performance.now();
for (const x of V.unrank) { const c = codec(x.n); eq(c.unrank(x.N).map((r) => [...r]), x.h, `unrank n${x.n}`); eq(c.rank(x.h).toString(), x.N, `rank n${x.n}`); }
console.log('general codec ok-checked', V.unrank.length, 'vectors in', Math.round(performance.now() - t), 'ms');
t = performance.now();
for (const x of V.symunrank) { const c = symCodec(x.n); eq(c.unrank(x.id), x.h, `symunrank n${x.n}`); eq(c.rank(x.h).toString(), x.id, `symrank n${x.n}`); }
console.log('symmetric codec checked', V.symunrank.length, 'vectors in', Math.round(performance.now() - t), 'ms');
for (const x of V.named) eq(codec(x.n).rank(namedStack(x.n, x.kind)).toString(), x.N, 'named ' + x.kind);
console.log(bad ? `${bad} FAILURES` : 'ALL JS CORE CHECKS PASS');
process.exit(bad ? 1 : 0);
