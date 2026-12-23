// Verify the production build (vite preview, GitHub Pages subpath).
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 200));
});

const res = await page.goto('http://127.0.0.1:4173/tiger-head-2027/?product=dry-aa-gold&t=2.0', {
  waitUntil: 'networkidle',
});
console.log('HTTP', res.status());
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(2000);
await page.locator('.preview-stage').screenshot({ path: 'shots/preview-prod.png' });
console.log('shot: shots/preview-prod.png');

// assets resolve under the subpath?
const assets = await page.evaluate(async () => {
  const urls = [
    'assets/brand/logo.png',
    'assets/mascot/tiger-new-year.png',
    'assets/products/dry-batteries/aa-tigerhead.webp',
  ];
  const out = [];
  for (const u of urls) {
    const r = await fetch('/tiger-head-2027/' + u);
    out.push(`${u} -> ${r.status}`);
  }
  return out;
});
console.log(assets.join('\n'));
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'NO PAGE ERRORS');
await browser.close();
