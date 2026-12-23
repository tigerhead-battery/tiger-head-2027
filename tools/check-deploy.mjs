// Full deployment simulation against the production preview build
// (same subpath layout as GitHub Pages at /<repo>/).
import { chromium } from 'playwright-core';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'http://127.0.0.1:4173/tiger-head-2027/';
mkdirSync('export-check', { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1400, height: 1000 },
  acceptDownloads: true,
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 200));
});

const res = await page.goto(`${BASE}?product=dry-aa-gold&t=2`, { waitUntil: 'networkidle' });
console.log('HTTP', res.status());
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(1500);

// 1. all runtime assets resolve under the subpath
const assets = await page.evaluate(async () => {
  const urls = [
    'assets/brand/logo-strip.png',
    'assets/mascot/tiger-new-year.png',
    'assets/mascot/variants/presenter.png',
    'assets/mascot/variants/holding-light.png',
    'assets/products/dry-batteries/aa-gold.png',
    'assets/products/clip-lights/led-work-light.png',
    'assets/props/fufu-bowl.png',
  ];
  const out = [];
  for (const u of urls) {
    const r = await fetch('/tiger-head-2027/' + u);
    out.push(`${r.status === 200 ? 'OK ' : 'FAIL'} ${u} -> ${r.status}`);
  }
  return out;
});
console.log(assets.join('\n'));

// 2. canvas renders non-blank
const colored = await page.locator('.preview-stage canvas').evaluate((el) => {
  const c = el;
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 400) {
    if (d[i + 3] > 0 && (d[i] || d[i + 1] || d[i + 2])) n++;
  }
  return n;
});
console.log('canvas non-blank samples:', colored, colored > 500 ? 'OK' : 'FAIL');

// 3. GIF download works in the production build (worker bundled correctly)
async function clickAndDownload(name, re, timeoutMs = 300000) {
  const btn = page.getByRole('button', { name: re });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: timeoutMs }),
    btn.click(),
  ]);
  const p = join('export-check', name);
  await download.saveAs(p);
  const size = statSync(p).size;
  console.log(`DOWNLOADED ${name} ${(size / 1024).toFixed(1)}KB suggested=${download.suggestedFilename()}`);
}

await page.goto(`${BASE}?product=dry-aa-gold`, { waitUntil: 'networkidle' });
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(1200);
await clickAndDownload('deploy_720.gif', /720/);
await clickAndDownload('deploy.mp4', /MP4/, 300000);

console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'NO PAGE ERRORS');
await browser.close();
console.log('DEPLOY CHECK DONE');
