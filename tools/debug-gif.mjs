// Debug the GIF export pipeline in the browser.
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
page.on('console', (msg) => console.log(`[${msg.type()}]`, msg.text().slice(0, 300)));
page.on('pageerror', (err) => console.log('[pageerror]', err.message));

await page.goto('http://127.0.0.1:5173/tiger-head-2027/?product=dry-aa-gold', {
  waitUntil: 'networkidle',
});
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(1000);

// manually invoke the export path and report progress
const result = await page.evaluate(async () => {
  try {
    const { PRODUCTS } = await import('/tiger-head-2027/src/data/categories.ts');
    const { loadAssets } = await import('/tiger-head-2027/src/renderer/AssetLoader.ts');
    const { exportGIF } = await import('/tiger-head-2027/src/export/exportGIF.ts');
    const product = PRODUCTS.find((p) => p.id === 'dry-aa-gold');
    const assets = await loadAssets(product);
    const handle = exportGIF(product, assets, {
      size: 540,
      fps: 10,
      onProgress: (p) => console.log('progress', p.toFixed(2)),
    });
    const blob = await handle.promise;
    return { ok: true, size: blob.size, type: blob.type };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err), stack: String(err && err.stack || '').slice(0, 500) };
  }
});
console.log('RESULT', JSON.stringify(result));
await browser.close();
