import { encodeLayers, decodeLayers, layerCapacity } from '../core/shells.js';
const T = new TextEncoder(), D = new TextDecoder(); let bad = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) bad++; };
const N = '38332222966310340', lenses = 3 * 49;
const bits = encodeLayers([{ payload: T.encode('open: example.org'), passphrase: 'lotus' }, { payload: T.encode('the quiet layer'), passphrase: 'moon' }], N, lenses);
ok(bits.length === lenses - 2 && bits.every((b) => b && b.length === 3), 'all data lenses filled');
let r = decodeLayers(bits, N, ['lotus']); ok(r.length === 1 && D.decode(r[0].payload) === 'open: example.org' && r[0].k === 0 && r[0].K === 2, 'passphrase "lotus" opens layer 0 only');
r = decodeLayers(bits, N, ['moon']); ok(r.length === 1 && D.decode(r[0].payload) === 'the quiet layer', 'passphrase "moon" opens layer 1 only');
r = decodeLayers(bits, N, ['lotus', 'moon']); ok(r.length === 2, 'both passphrases open both layers');
r = decodeLayers(bits, N, ['wrong', '']); ok(r.length === 0, 'wrong passphrases reveal nothing (not even that layers exist)');
r = decodeLayers(bits, 'other-N', ['lotus', 'moon']); ok(r.length === 0, 'wrong stack number reveals nothing');
const dmg = bits.map((b) => b.slice()); for (let i = 0; i < 3; i++) { const d = (i * 17) % dmg.length; dmg[d][i % 3] ^= 1; }
r = decodeLayers(dmg, N, ['lotus', 'moon']); ok(r.length === 2, 'both layers survive 3 flipped shells (near-full layers keep only ~3 correctable bytes each)');
const one = encodeLayers([{ payload: T.encode('single'), passphrase: '' }], N, lenses); r = decodeLayers(one, N, ['']);
ok(r.length === 1 && r[0].K === 1 && D.decode(r[0].payload) === 'single', 'K=1 is the ordinary format');
for (const K of [3, 4]) { const ls = Array.from({ length: K }, (_, i) => ({ payload: T.encode('L' + i), passphrase: 'p' + i })); const b = encodeLayers(ls, N, lenses); const rr = decodeLayers(b, N, ls.map((l) => l.passphrase)); ok(rr.length === K && rr.every((x) => D.decode(x.payload) === 'L' + x.k), `K=${K} layers all recoverable`); }
console.log('capacity per layer at n=7:', [1, 2, 3, 4].map((K) => `K=${K}: ${layerCapacity(K, lenses)} B`).join(', '));
process.exit(bad ? 1 : 0);
