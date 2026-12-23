import { test, expect } from '@playwright/test';

const CATEGORIES = ['干电池', '汽车蓄电池', '户外储能', '风扇', '夹子灯', 'Fufu机'];
const POSTER_IDS = [
  'dry-batteries',
  'automotive-batteries',
  'portable-power-stations',
  'clip-lights',
  'fans',
  'fufu-makers',
];

test.describe('Tiger Head 2027 Poster Greeting Maker', () => {
  test('loads with six posters and default preview', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('2027新年贺卡生成器')).toBeVisible();
    for (const name of CATEGORIES) {
      await expect(page.getByRole('button', { name: new RegExp(name) }).first()).toBeVisible();
    }
    const canvas = page.locator('.preview-stage canvas');
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(1500);
    const nonBlank = await canvas.evaluate((el) => {
      const c = el as HTMLCanvasElement;
      const ctx = c.getContext('2d')!;
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let colored = 0;
      for (let i = 0; i < data.length; i += 400) {
        if (data[i + 3] > 0 && (data[i] || data[i + 1] || data[i + 2])) colored++;
      }
      return colored;
    });
    expect(nonBlank).toBeGreaterThan(500);
  });

  test('switching posters keeps preview alive without page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.waitForSelector('.preview-stage canvas');
    for (const name of CATEGORIES.slice(1)) {
      await page.getByRole('button', { name: new RegExp(name) }).first().click();
      await page.waitForTimeout(800);
      expect(errors).toEqual([]);
    }
  });

  test('every poster renders a non-blank frame at t=4.8', async ({ page }) => {
    for (const pid of POSTER_IDS) {
      await page.goto(`/?poster=${pid}&t=4.8`);
      await page.waitForSelector('.preview-stage canvas');
      await page.waitForTimeout(900);
      const stats = await page.locator('.preview-stage canvas').evaluate((el) => {
        const c = el as HTMLCanvasElement;
        const ctx = c.getContext('2d')!;
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        const seen = new Set<number>();
        for (let i = 0; i < data.length; i += 40) {
          seen.add(((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4));
        }
        return seen.size;
      });
      expect(stats, `poster ${pid} should render a rich frame`).toBeGreaterThan(120);
    }
  });

  test('poster preview keeps the 16:9 aspect (no cropping)', async ({ page }) => {
    await page.goto('/');
    const box = await page.locator('.preview-stage').boundingBox();
    expect(box).toBeTruthy();
    const ratio = box!.width / box!.height;
    expect(Math.abs(ratio - 16 / 9)).toBeLessThan(0.05);
  });

  test('GIF download produces a real animated GIF', async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto('/');
    await page.waitForSelector('.preview-stage canvas');
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 240_000 }),
      page.getByRole('button', { name: /960/ }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^TigerHead_2027_\w+_540\.gif$/);
    const path = await download.path();
    const size = (await import('node:fs')).statSync(path).size;
    expect(size).toBeGreaterThan(50_000);
    expect(size).toBeLessThan(8_000_000);
  });
});
