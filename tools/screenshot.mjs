// Screenshot key frames of every product for visual verification.
// Usage: node tools/screenshot.mjs [outDir] [--product=id] [--times=0,1,2]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const OUT = process.argv[2] || 'shots';
const times = [0, 1, 2, 3, 4.5, 5.9];
const products = process.argv.find((a) => a.startsWith('--product='))?.split('=')[1];
const timesArg = process.argv.find((a) => a.startsWith('--times='))?.split('=')[1];
const TIMES = timesArg ? timesArg.split(',').map(Number) : times;

const ALL_PRODUCTS = [
  'dry-aa-gold',
  'auto-n90mf',
  'power-station',
  'fan-pedestal',
  'clip-light-led',
  'fufu-machine',
];
const PRODUCTS = products ? [products] : ALL_PRODUCTS;

const BASE = 'http://127.0.0.1:5173/tiger-head-2027/';

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });

const errors = [];
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text()}`);
});

for (const pid of PRODUCTS) {
  for (const t of TIMES) {
    const url = `${BASE}?product=${pid}&t=${t}`;
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForSelector('.preview-stage canvas', { timeout: 15000 });
    await page.waitForTimeout(1200);
    const stage = page.locator('.preview-stage');
    const file = join(OUT, `${pid}_t${String(t).replace('.', 'p')}.png`);
    await stage.screenshot({ path: file });
    console.log('shot:', file);
  }
}

if (errors.length) {
  console.log('--- PAGE ERRORS ---');
  for (const e of [...new Set(errors)]) console.log(e);
}

await browser.close();
console.log('DONE');
