import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1400, height: 850 } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(new URL('../web/index.html', import.meta.url).href); await new Promise((r) => setTimeout(r, 5000));
for (const [txt, kind] of [['alpha', 'pyramid'], ['beta', 'steps'], ['gamma', 'terraces']]) { await p.$eval('#c-pay', (e, t) => (e.value = t), txt); await p.select('#c-kind', kind); await p.click('#c-save'); }
await p.click('nav button[data-p=vault]'); console.log('items', await p.$$eval('.vitem', (e) => e.length));
await p.click('#v-morph'); const seen = [];
for (let i = 0; i < 3; i++) { await new Promise((r) => setTimeout(r, 3700)); seen.push(await p.$eval('#hud', (e) => e.innerText.replace(/\n/g, ' '))); }
console.log(seen.join('\n')); console.log('distinct configs shown:', new Set(seen).size);
console.log('info:', await p.$eval('#v-info', (e) => e.innerText.replace(/\n/g, ' '))); await b.close();
