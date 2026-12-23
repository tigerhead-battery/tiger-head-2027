// Find the deepest elements whose content overflows (min-content drivers).
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:5173/tiger-head-2027/', { waitUntil: 'networkidle' });
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(1200);
const report = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll('body *').forEach((el) => {
    if (el.children.length === 0 || el.childElementCount === 0) {
      const r = el.getBoundingClientRect();
      if (r.right > 391) {
        out.push({
          tag: el.tagName,
          cls: String(el.className).slice(0, 50),
          text: (el.textContent || '').trim().slice(0, 40),
          w: Math.round(r.width),
        });
      }
    }
  });
  return out.slice(0, 20);
});
console.log(JSON.stringify(report, null, 2));
await browser.close();
