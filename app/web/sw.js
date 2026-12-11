// offline cache for the app shell (not the 13 MB OpenCV on first load; it is cached after first use)
const V = 'hecate-v1', FILES = ['./', 'index.html', 'app.js', 'icon.svg', 'manifest.webmanifest', 'vendor/three.module.js', 'vendor/three.core.js', 'vendor/RoomEnvironment.js', 'vendor/opencv.js', '../core/hecate-core.js', '../core/geometry.js', '../core/encoder.js', '../core/render.js', '../core/palettes.js', '../core/decoder.js', '../core/shells.js', '../core/sha256.js', '../core/rs.js'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request))));
