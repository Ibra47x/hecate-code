// Shell layer (payload) — mirrors stackcode.build / the shell part of _attempt. 1 bit per shell (bpc = 1), S = 3 shells per lens.
import { sha256 } from './sha256.js';
import { rsEncode, rsDecode, crc16 } from './rs.js';
export const S = 3;
const enc = new TextEncoder();
export function keystream(count, bpc, key) {          // SHA-256 counter mode, key = "<N>|<passphrase>"
  const need = count * bpc, kb = enc.encode(key), bytes = [];
  for (let ctr = 0; bytes.length * 8 < need; ctr++) {
    const m = new Uint8Array(kb.length + 1 + 4); m.set(kb); m[kb.length] = 0x7c; new DataView(m.buffer).setUint32(kb.length + 1, ctr); bytes.push(...sha256(m));
  }
  const bits = []; for (const b of bytes) for (let q = 7; q >= 0; q--) bits.push((b >> q) & 1);
  const out = []; for (let i = 0; i < count; i++) { let v = 0; for (let b = 0; b < bpc; b++) v = (v << 1) | bits[i * bpc + b]; out.push(v); }
  return out;
}
export const capacityBytes = (lenses, bpc = 1) => Math.min(255, ((lenses - 2) * S * bpc) >> 3);
/** payload: Uint8Array; returns per-data-lens shell bit arrays (after whitening): [[b,b,b], ...] */
export function encodeShells(payload, N, lenses, passphrase = '') {
  const m = new Uint8Array(payload.length + 3); m[0] = payload.length; m.set(payload, 1); const c = crc16(m.subarray(0, 1 + payload.length)); m[1 + payload.length] = c >> 8; m[2 + payload.length] = c & 255;
  const nsyms = (lenses - 2) * S, nb = capacityBytes(lenses);
  if (nb < m.length + 6) throw new Error('payload too large');
  const cw = rsEncode(m, nb - m.length), bits = []; for (const b of cw) for (let q = 7; q >= 0; q--) bits.push((b >> q) & 1);
  while (bits.length < nsyms) bits.push(0);
  const w = keystream(nsyms, 1, `${N}|${passphrase}`);
  return Array.from({ length: lenses - 2 }, (_, d) => [0, 1, 2].map((j) => bits[d * S + j] ^ w[d * S + j]));
}
/** shellBits: [[b,b,b], ...] one entry per data lens in layout order; returns {payload, corrected} or null */
export function decodeShells(shellBits, N, passphrase = '') {
  const flat = shellBits.flat(), w = keystream(flat.length, 1, `${N}|${passphrase}`), bits = flat.map((v, i) => v ^ w[i]);
  const nb = Math.min(255, bits.length >> 3), by = new Uint8Array(nb);
  for (let i = 0; i < nb; i++) { let v = 0; for (let q = 0; q < 8; q++) v = (v << 1) | bits[i * 8 + q]; by[i] = v; }
  for (let nsym = nb - 2; nsym > 5; nsym--) {
    let r; try { r = rsDecode(by, nsym); } catch { continue; } if (!r) continue;
    const msg = r.msg; const ln = msg[0]; if (msg.length < ln + 3) continue;
    const c = crc16(msg.subarray(0, 1 + ln)); if ((c >> 8) === msg[1 + ln] && (c & 255) === msg[2 + ln]) return { payload: msg.slice(1, 1 + ln), corrected: r.errors ?? 0 };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Layers (Hecate extension, JS only): K independent payloads share one code. Data lens d belongs to layer d % K.
// Every layer is its own Reed–Solomon block under its own keystream "<N>#k/K|<passphrase>".  K = 1 is exactly the format above.
const layerKey = (N, k, K) => (K === 1 ? `${N}` : `${N}#${k}/${K}`);
export function encodeLayers(layers, N, lenses) {        // layers: [{payload: Uint8Array, passphrase}]; returns shell bits for all data lenses
  const K = layers.length, dl = lenses - 2, out = new Array(dl);
  layers.forEach((L, k) => {
    const idx = []; for (let d = k; d < dl; d += K) idx.push(d);
    const bits = encodeShells(L.payload, layerKey(N, k, K), idx.length + 2, L.passphrase || '');
    idx.forEach((d, q) => { out[d] = bits[q]; });
  });
  return out;
}
export function layerCapacity(K, lenses) { const dl = lenses - 2; return Math.min(...Array.from({ length: K }, (_, k) => capacityBytes(Math.ceil((dl - k) / K) + 2) - 6 - 3)); }
/** Try every layer count 1..4 and every passphrase given; returns all layers that verify (RS + CRC): [{k, K, payload, corrected, passphrase}] */
export function decodeLayers(shellBits, N, passphrases = ['']) {
  const found = [], seen = new Set();
  for (let K = 1; K <= 4; K++) for (let k = 0; k < K; k++) {
    const sub = shellBits.filter((_, d) => d % K === k);
    for (const pw of passphrases) { const r = decodeShells(sub, layerKey(N, k, K), pw); if (r) { const id = K + ':' + k; if (!seen.has(id)) { seen.add(id); found.push({ k, K, passphrase: pw, ...r }); } } }
  }
  return found;
}
