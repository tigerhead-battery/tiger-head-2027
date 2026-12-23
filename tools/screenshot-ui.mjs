// Full-page UI screenshots: desktop + mobile.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });

// desktop
const d = await browser.newPage({ viewport: { width: 1440, height: 960 } });
await d.goto('http://127.0.0.1:5173/tiger-head-2027/', { waitUntil: 'networkidle' });
await d.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await d.waitForTimeout(2000);
await d.screenshot({ path: 'shots/ui-desktop.png', fullPage: true });
console.log('shot: shots/ui-desktop.png');
await d.close();

// mobile
const m = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});
await m.goto('http://127.0.0.1:5173/tiger-head-2027/', { waitUntil: 'networkidle' });
await m.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await m.waitForTimeout(2000);
await m.screenshot({ path: 'shots/ui-mobile-top.png' });
console.log('shot: shots/ui-mobile-top.png');
await m.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await m.waitForTimeout(800);
await m.screenshot({ path: 'shots/ui-mobile-bottom.png' });
console.log('shot: shots/ui-mobile-bottom.png');
await m.close();

await browser.close();
console.log('DONE');
