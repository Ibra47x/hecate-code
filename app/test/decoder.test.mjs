// node app/test/decoder.test.mjs <dir with *.gray and meta.json>   (needs OpenCV.js at ../web/vendor/opencv.js)
import fs from 'fs'; import { createRequire } from 'module';
import { decodeGray } from '../core/decoder.js';
const require = createRequire(import.meta.url), dir = process.argv[2];
const cvMod = require('../web/vendor/opencv.js'); const cv = await (cvMod instanceof Promise ? cvMod : new Promise((r) => { if (cvMod.Mat) r(cvMod); else cvMod.onRuntimeInitialized = () => r(cvMod); }));
const meta = JSON.parse(fs.readFileSync(dir + '/meta.json')); let ok = 0, tot = 0;
for (const m of meta) {
  const gray = new Uint8Array(fs.readFileSync(`${dir}/${m.name}.gray`)), t = performance.now();
  let r = null; try { r = decodeGray(cv, gray, m.w, m.h, m.pw); } catch (e) { console.log('  EXCEPTION', e.stack.split('\n').slice(0, 3).join(' | ')); }
  const pay = r && r.payload ? new TextDecoder().decode(r.payload) : null, good = pay === m.payload && String(r.N) === m.N; tot++; ok += good;
  console.log((good ? 'PASS' : 'FAIL').padEnd(5), m.name.padEnd(12), `${Math.round(performance.now() - t)} ms`.padStart(8), 'python:', m.py_ok ? 'ok' : 'FAIL', '| js:', pay ?? (r ? r.note || 'no payload' : 'null'));
}
console.log(`${ok}/${tot} decoded by the JS decoder`); process.exit(ok === tot ? 0 : 1);
