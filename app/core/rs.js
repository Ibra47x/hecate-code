// Reed-Solomon over GF(256), primitive polynomial 0x11d, first consecutive root 0, generator 2.
// Wire-compatible with Python `reedsolo.RSCodec(nsym)` (shortened codewords up to 255 bytes).
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();

const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const div = (a, b) => (a === 0 ? 0 : EXP[(LOG[a] + 255 - LOG[b]) % 255]);

const genCache = new Map();
function generator(nsym) {
  if (genCache.has(nsym)) return genCache.get(nsym);
  let g = [1];
  for (let i = 0; i < nsym; i++) {
    const ng = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); }
    g = ng;
  }
  genCache.set(nsym, g);
  return g;
}

export function rsEncode(msg, nsym) {
  const gen = generator(nsym), out = new Uint8Array(msg.length + nsym);
  out.set(msg);
  for (let i = 0; i < msg.length; i++) {
    const c = out[i];
    if (c) for (let j = 1; j < gen.length; j++) out[i + j] ^= mul(gen[j], c);
  }
  out.set(msg);
  return out;
}

const evalHigh = (poly, x) => { let y = 0; for (let i = 0; i < poly.length; i++) y = mul(y, x) ^ poly[i]; return y; };

// Returns { msg: Uint8Array, errors: number } or null when uncorrectable.
export function rsDecode(cw, nsym) {
  const n = cw.length;
  if (n <= nsym || n > 255) return null;
  const S = new Array(nsym); let clean = true;
  for (let j = 0; j < nsym; j++) { S[j] = evalHigh(cw, EXP[j]); if (S[j]) clean = false; }
  if (clean) return { msg: cw.slice(0, n - nsym), errors: 0 };
  // Berlekamp-Massey
  let C = [1], B = [1], L = 0, m = 1, b = 1;
  for (let k = 0; k < nsym; k++) {
    let d = S[k];
    for (let i = 1; i <= L; i++) d ^= mul(C[i] || 0, S[k - i]);
    if (d === 0) { m++; continue; }
    const coef = div(d, b), T = C.slice();
    while (C.length < B.length + m) C.push(0);
    for (let i = 0; i < B.length; i++) C[i + m] ^= mul(coef, B[i]);
    if (2 * L <= k) { L = k + 1 - L; B = T; b = d; m = 1; } else m++;
  }
  if (2 * L > nsym) return null;
  while (C.length < L + 1) C.push(0);
  // Chien search (position index i in the codeword has degree n-1-i)
  const pos = [];
  for (let p = 0; p < n; p++) {
    let s = 0;
    for (let k = 0; k <= L; k++) s ^= mul(C[k], EXP[((255 - p) * k) % 255]);
    if (s === 0) pos.push(p);
  }
  if (pos.length !== L) return null;
  // Forney: Omega = S(x) * Lambda(x) mod x^nsym
  const omega = new Array(nsym).fill(0);
  for (let i = 0; i < nsym; i++) for (let j = 0; j <= i && j <= L; j++) omega[i] ^= mul(S[i - j], C[j]);
  const out = Uint8Array.from(cw);
  for (const p of pos) {
    const xinv = EXP[(255 - p) % 255], X = EXP[p];
    let num = 0, xp = 1;
    for (let i = 0; i < nsym; i++) { num ^= mul(omega[i], xp); xp = mul(xp, xinv); }
    let den = 0; xp = 1;
    for (let k = 1; k <= L; k += 2) { den ^= mul(C[k], xp); xp = mul(xp, mul(xinv, xinv)); }
    if (den === 0) return null;
    out[n - 1 - p] ^= mul(X, div(num, den));
  }
  for (let j = 0; j < nsym; j++) if (evalHigh(out, EXP[j])) return null;
  return { msg: out.slice(0, n - nsym), errors: pos.length };
}

export function crc16(bytes) {            // CRC-CCITT-FALSE == Python binascii.crc_hqx(data, 0xFFFF)
  let crc = 0xFFFF;
  for (const b of bytes) { crc ^= b << 8; for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF; }
  return crc;
}
