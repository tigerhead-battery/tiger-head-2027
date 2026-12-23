// Poster export test: real GIF (960x540) / MP4 (1920x1080) / cover PNG downloads.
import { chromium } from 'playwright-core';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const POSTER = process.argv[2] || 'dry-batteries';
const OUT = 'export-check';
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:5173/tiger-head-2027/';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(`${BASE}?poster=${POSTER}`, { waitUntil: 'networkidle' });
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(1200);

async function clickAndDownload(outName, re, timeoutMs = 300000) {
  const btn = page.getByRole('button', { name: re });
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: timeoutMs }), btn.click()]);
  const p = join(OUT, outName);
  await download.saveAs(p);
  const size = statSync(p).size;
  console.log(`DOWNLOADED ${outName} ${(size / 1024).toFixed(1)}KB suggested=${download.suggestedFilename()}`);
}

await clickAndDownload(`${POSTER}_540.gif`, /960/);
await clickAndDownload(`${POSTER}.mp4`, /MP4/, 420000);
await clickAndDownload(`${POSTER}_cover.png`, /封面/);

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'NO PAGE ERRORS');
await browser.close();
console.log('EXPORT TEST DONE');
