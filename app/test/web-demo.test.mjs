import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(root, 'dist/web-demo');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
const files = walk(out).map(f => path.relative(out, f).split(path.sep).join('/'));
assert.equal(files.length, 23);
for (const f of files) {
  const src = f.startsWith('core/') ? 'app/' + f : f.startsWith('licenses/') || f === 'LICENSE' || f === 'THIRD_PARTY_NOTICES.md' ? f : 'app/web/' + f;
  assert.deepEqual(fs.readFileSync(path.join(out, f)), fs.readFileSync(path.join(root, src)), f);
  assert.ok(fs.statSync(path.join(out, f)).size <= 25 * 1024 * 1024, f);
}
// Every precached runtime path resolves in the published root layout.
const sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8');
const cachePaths = sw.match(/FILES = \[(.*?)\]/)[1].match(/'([^']+)'/g).map(s => s.slice(1,-1));
for (const p of cachePaths) {
  const url = new URL(p, 'https://demo.example/sw.js');
  assert.ok(files.includes(url.pathname === '/' ? 'index.html' : url.pathname.slice(1)), p);
}
assert.ok(!files.includes('serve.mjs'));
console.log('PASS static demo exact byte parity, 23 files, root offline dependencies and Cloudflare size limits');
