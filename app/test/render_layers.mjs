import fs from 'fs'; import { build, namedStack, codec } from '../core/encoder.js'; import { renderSVG } from '../core/render.js';
const dir = process.argv[2]; fs.mkdirSync(dir, { recursive: true });
const N = codec(7).rank(namedStack(7, 'terraces')), code = build('open: example.org', { N, n: 7, passphrase: 'lotus', extraLayers: [{ payload: 'the quiet layer', passphrase: 'moon' }] });
fs.writeFileSync(dir + '/layers.svg', renderSVG(code, 'night')); console.log('layers', code.layers, 'N', String(N));
