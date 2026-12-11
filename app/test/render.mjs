// node test/render.mjs <outdir> : writes JS-rendered SVGs for the end-to-end decode test (decoded afterwards by the Python reference).
import fs from 'fs';
import { build, namedStack, codec } from '../core/encoder.js';
import { renderSVG } from '../core/render.js';
const dir = process.argv[2]; fs.mkdirSync(dir, { recursive: true });
const jobs = [['pearl', 'pyramid', 'https://example.org/hecate-demo', ''], ['night', 'terraces', 'secret', 'lotus'], ['plum', 'steps', 'hecate \u2726', '']];
for (const [pal, kind, payload, pw] of jobs) {
  const N = codec(7).rank(namedStack(7, kind)), code = build(payload, { N, n: 7, passphrase: pw });
  fs.writeFileSync(`${dir}/js_${pal}.svg`, renderSVG(code, pal)); fs.writeFileSync(`${dir}/js_${pal}.json`, JSON.stringify({ payload, pw, N: N.toString() }));
  console.log('wrote', pal, kind, 'N=' + N, 'capacity', code.capacity, 'bytes');
}
