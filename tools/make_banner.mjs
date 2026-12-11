// Procedural branding: every pixel of the banner comes from the code's own geometry (renderSVG) + a flower-of-life field.
// node tools/make_banner.mjs <out.svg>
import fs from 'fs'; import { build, namedStack, codec } from '../app/core/encoder.js'; import { renderSVG } from '../app/core/render.js'; import { P } from '../app/core/geometry.js';
const W = 1600, H = 560, N = codec(7).rank(namedStack(7, 'terraces')), code = build('hecate', { N, n: 7, passphrase: '' });
let inner = renderSVG(code, 'night', { size: 520, transparent: true }).replace(/<svg [^>]*>/, (m) => m.replace(/width="\d+" height="\d+"/, 'width="520" height="520" x="1040" y="20"'));
const f = (v) => Math.round(v * 10) / 10; let field = '';
for (let a = -14; a <= 14; a++) for (let b = -9; b <= 9; b++) { const [x, y] = P(a, b); const X = 800 + x * 70, Y = 280 + y * 70; if (X < -80 || X > W + 80 || Y < -80 || Y > H + 80) continue; const d = Math.hypot(X - 1300, Y - 280), o = Math.max(0.03, 0.30 - d / 2600); field += `<circle cx="${f(X)}" cy="${f(Y)}" r="70" stroke-opacity="${o.toFixed(3)}"/>`; }
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><radialGradient id="g" cx="82%" cy="50%" r="75%"><stop offset="0" stop-color="#2d2160"/><stop offset=".55" stop-color="#120d2c"/><stop offset="1" stop-color="#07071a"/></radialGradient>
<linearGradient id="t" x1="0" x2="1"><stop offset="0" stop-color="#f2d58f"/><stop offset="1" stop-color="#c9a6ff"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#g)"/><g fill="none" stroke="#d9b66a" stroke-width="1.1">${field}</g>
${inner}
<g font-family="Segoe UI, system-ui, sans-serif" fill="#efeaff">
<text x="84" y="250" font-size="104" font-weight="300" letter-spacing="22" fill="url(#t)">HECATE</text>
<text x="88" y="330" font-size="42" font-weight="300" letter-spacing="30" fill="#c9b8f5">CODE</text>
<text x="88" y="410" font-size="25" fill="#a79fc9" letter-spacing="1.5">The geometry is the data. A stack of cubes is also its own key.</text>
<text x="88" y="452" font-size="19" fill="#7e76a8" letter-spacing="1">plane partitions · lozenge tilings · vesica piscis · Reed–Solomon · Lean-checked</text></g></svg>`;
fs.writeFileSync(process.argv[2] || 'banner.svg', svg); console.log('banner written, N =', String(N));
