import WebSocket from 'ws'; import fs from 'fs';
// Usage: build+install the debug APK on an emulator/device, start it, then:
//   adb forward tcp:9333 localabstract:webview_devtools_remote_<pid of app.hecatecode>
//   node app/test/android_webview_scan.mjs <dir containing layers.png>   (needs: npm i ws)
const S = process.argv[2] + '/', list = await (await fetch('http://127.0.0.1:9333/json')).json(), page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 1 << 28 }); await new Promise((r) => ws.on('open', r)); let id = 0; const wait = new Map();
ws.on('message', (m) => { const d = JSON.parse(m); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } });
const ev = (expr) => new Promise((res) => { const i = ++id; wait.set(i, res); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true, timeout: 280000 } })); });
const b64 = fs.readFileSync(S + 'layers.png').toString('base64'), t = Date.now();
console.log('page:', page.url, '| app loaded:', (await ev('!!window.hecate')).result.result.value);
await ev(`document.querySelector('nav button[data-p=scan]').click(); document.querySelector('#s-pw').value='lotus, moon';`);
const r = await ev(`(async()=>{const img=new Image();img.src='data:image/png;base64,${b64}';await img.decode();const s=Math.min(1,1800/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);await window.hecate.decodeCanvas(c);return document.querySelector('#s-out').innerText;})()`);
console.log('SCAN INSIDE ANDROID WEBVIEW:', JSON.stringify(r.result.result.value ?? r.result), '| wall', Math.round((Date.now() - t) / 1000) + ' s'); ws.close();
