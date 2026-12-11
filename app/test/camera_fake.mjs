import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + process.argv[2], '--disable-gpu', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); await p.setViewport({ width: 1280, height: 900 });
await p.goto('http://localhost:8123/web/', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 2500));
await p.click('nav button[data-p="scan"]'); await p.click('#s-cam'); await new Promise(r => setTimeout(r, 2500));
const vid = await p.evaluate(() => { const v = document.querySelector('#s-vid'); return [v.videoWidth, v.videoHeight, v.paused]; });
await p.click('#s-snap'); const t0 = Date.now(); let out = '';
for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 1000)); out = await p.evaluate(() => document.querySelector('#s-out').innerText); if (/payload|camera-test|✓|Decoded/i.test(out)) break; }
console.log(JSON.stringify({ video: vid, secs: (Date.now() - t0) / 1000, out: out.slice(0, 300), errs }));
await b.close();
