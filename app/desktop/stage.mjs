// node stage.mjs  -> builds ./stage = { main.js, package.json, web/, core/ }, the folder that gets packaged.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, 'stage');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
for (const d of ['web', 'core']) fs.cpSync(path.join(here, '..', d), path.join(out, d), { recursive: true });
fs.copyFileSync(path.join(here, 'main.js'), path.join(out, 'main.js'));
const pkg = JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8')); delete pkg.devDependencies; delete pkg.scripts; delete pkg.allowScripts;
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify(pkg));
fs.copyFileSync(path.join(here, '..', '..', 'LICENSE'), path.join(out, 'LICENSE')); fs.cpSync(path.join(here, '..', '..', 'licenses'), path.join(out, 'licenses'), { recursive: true });
console.log('staged', fs.readdirSync(out).join(' '));
