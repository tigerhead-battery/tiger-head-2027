// Find elements causing horizontal overflow at 390px width.
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:5173/tiger-head-2027/', { waitUntil: 'networkidle' });
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(1500);
const report = await page.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  const bad = [];
  document.querySelectorAll('*').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1) {
      bad.push({
        tag: el.tagName,
        cls: String(el.className).slice(0, 70),
        w: Math.round(r.width),
        right: Math.round(r.right),
      });
    }
  });
  return { vw, bodyScroll: document.body.scrollWidth, bad: bad.slice(0, 25) };
});
console.log(JSON.stringify(report, null, 2));
await browser.close();
