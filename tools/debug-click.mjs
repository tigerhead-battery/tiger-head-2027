// Debug: click the lite GIF button in the UI and watch what happens.
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1400, height: 1000 },
  acceptDownloads: true,
});
const page = await ctx.newPage();
page.on('console', (msg) => console.log(`[${msg.type()}]`, msg.text().slice(0, 200)));
page.on('pageerror', (err) => console.log('[pageerror]', err.message));
page.on('download', (d) => console.log('[download]', d.suggestedFilename()));

await page.goto('http://127.0.0.1:5173/tiger-head-2027/?product=dry-aa-gold', {
  waitUntil: 'networkidle',
});
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(1200);

const btn = page.getByRole('button', { name: /540/ });
console.log('button text:', await btn.textContent());
await btn.click();
console.log('clicked');

for (let i = 0; i < 15; i++) {
  await page.waitForTimeout(3000);
  const state = await page.evaluate(() => {
    const toast = document.querySelector('.th-toast');
    const progress = document.querySelector('[role="progressbar"], .animal-progress');
    const busyBtn = [...document.querySelectorAll('button')].map((b) => ({
      t: b.textContent?.slice(0, 24),
      cls: b.className.slice(0, 60),
      disabled: b.disabled,
    }));
    return {
      toast: toast?.className,
      toastText: toast?.textContent,
      hasProgress: Boolean(progress),
      busyBtn,
    };
  });
  console.log(`t+${(i + 1) * 3}s`, JSON.stringify(state).slice(0, 500));
}
await browser.close();
