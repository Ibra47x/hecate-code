import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Simulate two unrelated apps sharing an origin. Only Hecate's older cache
// should be removed, and Hecate must not resolve requests from another cache.
const lifecycle = {}, deleted = [];
const present = new Map([
  ['hecate-0.1.0', new Map()],
  ['unrelated-app', new Map([['/web/index.html', 'unrelated']])],
]);
let claim = 0;
const open = async (name) => {
  if (!present.has(name)) present.set(name, new Map());
  const c = present.get(name);
  return { addAll: async (files) => files.forEach((path) => c.set(path, 'hecate')), match: async (req) => c.get(req) };
};
const caches = {
  open, keys: async () => [...present.keys()],
  delete: async (name) => { deleted.push(name); return present.delete(name); },
  match: async (req) => [...present.values()].map((c) => c.get(req)).find(Boolean)
};
vm.runInNewContext(fs.readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8'), {
  caches, self: { addEventListener: (name, cb) => lifecycle[name] = cb, skipWaiting: () => {}, clients: { claim: () => claim++ } },
  fetch: async () => 'network', Promise
});
const fire = async (name, extras = {}) => {
  let completion;
  lifecycle[name]({ ...extras, waitUntil: (p) => completion = p, respondWith: (p) => completion = p });
  return completion;
};
await fire('install');
await fire('activate');
assert.deepEqual(deleted, ['hecate-0.1.0']);
assert.ok(present.has('unrelated-app'));
assert.equal(claim, 1);
assert.equal(await fire('fetch', { request: 'index.html' }), 'hecate');
assert.equal(await fire('fetch', { request: '/web/index.html' }), 'network');
console.log('PASS offline cache is scoped to Hecate');
