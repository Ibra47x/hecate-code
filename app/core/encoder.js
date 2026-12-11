// Hecate Code encoder: payload + stack number -> lenses with shell levels (mirrors stackcode.build for bpc = 1).
import { codec, symCodec, namedStack } from './hecate-core.js';
import { layout, S } from './geometry.js';
import { encodeShells, encodeLayers, capacityBytes } from './shells.js';
import { sha256 } from './sha256.js';
const bytes = (x) => (typeof x === 'string' ? new TextEncoder().encode(x) : x);
export function seedStack(payload, n) {              // default: stack number derived from the payload (same rule as Python)
  const m = new Uint8Array(payload.length + 4); m.set(payload); m.set([115, 101, 101, 100], payload.length);   // "seed"
  let v = 0n; for (const b of sha256(m)) v = (v << 8n) | BigInt(b); return v % codec(n).count;
}
export function build(payload, { N = null, n = 7, passphrase = '', extraLayers = [] } = {}) {   // extraLayers: [{payload, passphrase}] -> multi-layer code (JS extension)
  payload = bytes(payload); const cd = codec(n); N = N === null ? seedStack(payload, n) : BigInt(N);
  const h = cd.unrank(N), lay = layout(h), bits = extraLayers.length ? encodeLayers([{ payload, passphrase }, ...extraLayers.map((l) => ({ payload: bytes(l.payload), passphrase: l.passphrase || '' }))], N.toString(), lay.length) : encodeShells(payload, N.toString(), lay.length, passphrase), levels = [[3, 2, 1], [0, 0, 0]];
  bits.forEach((b) => levels.push(b.map((v) => (v ? 3 : 0))));
  return { n, N, h, lay, levels, payload, symmetric: h.every((r, i) => r.every((v, j) => v === h[j][i])), capacity: capacityBytes(lay.length), layers: 1 + extraLayers.length };
}
export { namedStack, symCodec, codec };
