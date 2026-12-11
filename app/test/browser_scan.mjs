// Real-browser decode test (needs: npm i puppeteer-core, Chrome installed).  node app/test/browser_scan.mjs <png> [passphrase]
import puppeteer from 'puppeteer-core'; import { pathToFileURL } from 'url'; import path from 'path';
const [img, pw = ''] = process.argv.slice(2), chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--allow-file-access-from-files', '--disable-gpu'] }), p = await b.newPage(), t = Date.now();
await p.goto(new URL('./browser_scan.html', import.meta.url).href + '?img=' + encodeURIComponent(pathToFileURL(path.resolve(img)).href) + '&pw=' + encodeURIComponent(pw));
await p.waitForFunction(() => document.getElementById('r').textContent !== 'pending', { timeout: 90000 });
console.log(await p.$eval('#r', (e) => e.textContent), (Date.now() - t) + ' ms'); await b.close();
