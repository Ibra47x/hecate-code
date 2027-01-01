// Offline cache for the whole app, including the 13 MB OpenCV.js, all downloaded when the worker installs.
// Cache-first: change V with every release, or installed copies keep the old files forever.
const V = 'hecate-0.1.1-r2', FILES = ['./', 'index.html', 'app.js', 'camera.mjs', 'icon.svg', 'manifest.webmanifest', 'vendor/three.module.js', 'vendor/three.core.js', 'vendor/RoomEnvironment.js', 'vendor/opencv.js', '../core/hecate-core.js', '../core/geometry.js', '../core/encoder.js', '../core/render.js', '../core/palettes.js', '../core/decoder.js', '../core/shells.js', '../core/sha256.js', '../core/rs.js'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hecate-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => e.respondWith(caches.open(V).then((c) => c.match(e.request)).then((r) => r || fetch(e.request))));
