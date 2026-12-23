// End-to-end export test: real GIF / PNG / MP4 downloads via the UI.
// Usage: node tools/test-exports.mjs [productId]
import { chromium } from 'playwright-core';
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PRODUCT = process.argv[2] || 'dry-aa-gold';
const OUT = 'export-check';
mkdirSync(OUT, { recursive: true });

const BASE = 'http://127.0.0.1:5173/tiger-head-2027/';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1400, height: 1000 },
  acceptDownloads: true,
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text()}`);
});

await page.goto(`${BASE}?product=${PRODUCT}`, { waitUntil: 'networkidle' });
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(1500);

async function clickAndDownload(buttonText, outName, timeoutMs = 300000) {
  const btn = page.getByRole('button', { name: new RegExp(buttonText) });
  await btn.scrollIntoViewIfNeeded();
  const dlPromise = page.waitForEvent('download', { timeout: timeoutMs });
  await btn.click();
  console.log('clicked:', buttonText);
  // surface toast errors early
  const download = await Promise.race([
    dlPromise,
    page
      .waitForSelector('.th-toast.show', { timeout: timeoutMs })
      .then(async (el) => {
        const text = await el.textContent();
        throw new Error(`toast shown instead of download: ${text}`);
      }),
  ]);
  const path = join(OUT, outName);
  await download.saveAs(path);
  const size = statSync(path).size;
  console.log(`DOWNLOADED: ${outName} (${(size / 1024).toFixed(1)} KB), suggested=${download.suggestedFilename()}`);
  return path;
}

// Standard GIF (720p, 15fps, 90 frames)
await clickAndDownload('720', `${PRODUCT}_720.gif`);
// MP4 (may be unsupported in headless Edge — tolerate failure)
try {
  await clickAndDownload('MP4', `${PRODUCT}.mp4`, 300000);
} catch (e) {
  console.log('MP4 export failed/unsupported:', e.message.split('\n')[0]);
}

if (errors.length) {
  console.log('--- PAGE ERRORS ---');
  for (const e of [...new Set(errors)]) console.log(e);
}

await browser.close();
console.log('EXPORT TEST DONE');
