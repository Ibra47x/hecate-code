import fs from 'fs';
import { sha256 } from '../core/sha256.js';
import { encodeShells, decodeShells } from '../core/shells.js';
const V = JSON.parse(fs.readFileSync(new URL('./shell_vectors.json', import.meta.url))); let bad = 0;
const hex = (u) => [...u].map((b) => b.toString(16).padStart(2, '0')).join('');
if (hex(sha256(new TextEncoder().encode('abc'))) !== 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad') { bad++; console.log('FAIL sha256 abc'); }
for (const v of V) {
  const payload = Uint8Array.from(v.payload), enc = encodeShells(payload, v.N, v.lenses, v.pw);
  if (JSON.stringify(enc) !== JSON.stringify(v.bits)) { bad++; console.log('FAIL encode matches python for', v.payload.length, 'bytes'); }
  const dec = decodeShells(v.bits, v.N, v.pw); if (!dec || hex(dec.payload) !== hex(payload)) { bad++; console.log('FAIL decode python bits'); }
  const wrong = decodeShells(v.bits, v.N, v.pw + '!'); if (wrong) { bad++; console.log('FAIL wrong key should not decode'); }
  const dmg = v.bits.map((r) => r.slice()); for (let k = 0; k < 8; k++) { const d = (k * 17) % dmg.length; dmg[d][k % 3] ^= 1; }   // 8 flipped shells (<= 10 correctable bytes for the shortest-parity vector)
  const rep = decodeShells(dmg, v.N, v.pw); if (!rep || hex(rep.payload) !== hex(payload)) { bad++; console.log('FAIL repair 8 flipped shells'); } else console.log(' repaired, corrected bytes =', rep.corrected);
}
console.log(bad ? bad + ' FAILURES' : 'ALL SHELL-LAYER CHECKS PASS (sha256, keystream, RS+CRC, key lock, damage repair)'); process.exit(bad ? 1 : 0);
