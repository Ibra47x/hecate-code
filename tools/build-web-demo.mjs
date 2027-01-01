// Build the static web edition only. No dependency installer or credentials.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'dist', 'web-demo');
const files = [
  'app/web/index.html', 'app/web/app.js', 'app/web/camera.mjs',
  'app/web/icon.svg', 'app/web/manifest.webmanifest', 'app/web/sw.js',
  'app/web/vendor/RoomEnvironment.js', 'app/web/vendor/opencv.js',
  'app/web/vendor/three.core.js', 'app/web/vendor/three.module.js',
  'app/core/decoder.js', 'app/core/encoder.js', 'app/core/geometry.js',
  'app/core/hecate-core.js', 'app/core/palettes.js', 'app/core/render.js',
  'app/core/rs.js', 'app/core/sha256.js', 'app/core/shells.js',
  'LICENSE', 'THIRD_PARTY_NOTICES.md',
  'licenses/OpenCV-Apache-2.0.txt', 'licenses/three.js-MIT.txt'
];
if (fs.existsSync(output)) throw new Error('dist/web-demo already exists. Build in a clean checkout or remove only the previous generated web-demo output.');
for (const source of files) {
  const destination = source.startsWith('app/web/') ? source.slice(8)
    : source.startsWith('app/core/') ? source.slice(4) : source;
  const target = path.join(output, destination);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, source), target);
}
console.log(`Built ${files.length} static runtime files in dist/web-demo`);
