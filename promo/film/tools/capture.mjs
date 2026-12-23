// Captures every Booth demo screen the film uses, sharp, from a local server.
// Run from the repo root: node promo/film/tools/capture.mjs   (needs: npm i playwright; npx playwright install chromium)
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';

const PORT = 8765, BASE = `http://127.0.0.1:${PORT}`, OUT = 'promo/film/assets/shots';
const PHONE = '#p=demo-room-boot-hpar-tyto-nite';
mkdirSync(OUT, {recursive: true});
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], {stdio: 'ignore'});
await new Promise(r => setTimeout(r, 800));

const shots = [
  // name, path, width, height, scale, wait ms
  ['host', '/booth.html?demo=1&scene=host&theme=dark', 1440, 900, 2, 1500],
  ['takeover', '/booth.html?demo=1&scene=takeover&theme=dark', 1440, 900, 2, 1500],
  ['invite', '/booth.html?demo=1&scene=invite&theme=dark', 1440, 900, 2, 1500],
  ['auto', '/booth.html?demo=1&scene=auto&theme=dark', 1440, 900, 2, 1500],
  ['phone-queue', '/booth.html?demo=1&scene=queue&theme=dark' + PHONE, 390, 844, 3, 1200],
  ['phone-search', '/booth.html?demo=1&scene=search&theme=dark' + PHONE, 390, 844, 3, 1200],
  ['tv-crowd', '/promo/tv.html?scene=tv&theme=dark', 1600, 900, 2, 1800],
  ['tv-cinema', '/promo/tv.html?scene=cinema&theme=dark', 1600, 900, 2, 3500]
];
const browser = await chromium.launch({args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist']});
try {
  for (const [name, path, width, height, scale, wait] of shots) {
    const ctx = await browser.newContext({viewport: {width, height}, deviceScaleFactor: scale, isMobile: width < 500, hasTouch: width < 500, colorScheme: 'dark'});
    const page = await ctx.newPage();
    await page.goto(BASE + path, {waitUntil: 'load'});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(wait);
    await page.screenshot({path: `${OUT}/${name}.png`});
    console.log('ok', name);
    await ctx.close();
  }
} finally { await browser.close(); server.kill(); }
