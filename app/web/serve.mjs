// Tiny static server for local use:  node app/web/serve.mjs   ->  http://localhost:8123/web/
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
http.createServer((q, r) => { let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch { r.writeHead(400).end('bad request'); return; }
  if (u.includes('\0')) { r.writeHead(400).end('bad request'); return; }
  let p = path.join(root, u); if (p !== root && !p.startsWith(root + path.sep)) { r.writeHead(403).end(); return; } if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404).end('not found'); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }).end(d); }); }).listen(8123, '127.0.0.1', () => console.log('Hecate Code app: http://localhost:8123/web/'));
