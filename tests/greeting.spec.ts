import { test, expect } from '@playwright/test';

const CATEGORIES = ['干电池', '汽车蓄电池', '户外储能', '风扇', '夹子灯', 'Fufu机'];

/** Mean brightness of a canvas region (0..255). */
function regionBrightness(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): number {
  const d = ctx.getImageData(x, y, w, h).data;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
    n++;
  }
  return sum / n;
}

test.describe('Tiger Head 2027 Poster — formation animation', () => {
  test('loads with six posters and default preview', async ({ page }) => {
    await page.goto('/');
    const header = page.getByRole('banner');
    await expect(header.getByRole('img')).toBeVisible();
    await expect(header).not.toContainText(/2027 New Year Greeting Maker|2027新年贺卡生成器/);
    await expect(header.getByRole('button')).toBeVisible();
    for (const name of CATEGORIES) {
      await expect(page.getByRole('button', { name: new RegExp(name) }).first()).toBeVisible();
    }
    await expect(page.locator('.preview-stage canvas, .preview-stage video').first()).toBeVisible();
  });

  for (const [id, first, last, rim] of [
    ['dry-batteries', [794, 634], [1710, 666], [895, 270]],
    ['automotive-batteries', [794, 634], [1710, 666], [895, 270]],
    ['portable-power-stations', [858, 620], [1718, 652], [950, 270]],
  ] as const) {
    test(id + ' keeps its frame lit while bulbs switch on in sequence', async ({ page }) => {
      const read = async (t: number) => {
        await page.goto('./?poster=' + id + '&t=' + t);
        const canvas = page.locator('.preview-stage canvas');
        await expect.poll(() => canvas.evaluate(el => {
          const c = el as HTMLCanvasElement;
          return c.getContext('2d')!.getImageData(10, 10, 1, 1).data[3];
        })).toBe(255);
        return canvas.evaluate((el, points) => {
          const c = el as HTMLCanvasElement;
          const ctx = c.getContext('2d')!;
          return points.map(([x, y]) => {
            const px = ctx.getImageData(x * c.width / 1920, y * c.height / 1080, 1, 1).data;
            return (px[0] + px[1] + px[2]) / 3;
          });
        }, [first, last, rim]);
      };
      const [off, mid, on] = [0, 2.4, 5];
      const start = await read(off);
      const partial = await read(mid);
      const full = await read(on);
      expect(start[2]).toBeGreaterThan(65);
      expect(start[0]).toBeLessThan(165);
      expect(partial[0]).toBeGreaterThan(220);
      expect(partial[1]).toBeLessThan(165);
      expect(full[1]).toBeGreaterThan(220);
      expect(Math.abs(full[2] - start[2])).toBeLessThan(5);
      expect(Math.abs(partial[2] - start[2])).toBeLessThan(5);
    });
  }

  test('every poster renders a non-blank frame at t=4.8', async ({ page }) => {
    for (const pid of [
      'dry-batteries',
      'automotive-batteries',
      'portable-power-stations',
      'clip-lights',
      'fans',
      'fufu-makers',
    ]) {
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
    // The loading placeholder is replaced by the player after assets resolve.
    const player = page.locator('.preview-stage video, .preview-stage canvas').first();
    await expect(player).toBeVisible();
    const box = await page.locator('.preview-stage').boundingBox();
    expect(box).toBeTruthy();
    const ratio = box!.width / box!.height;
    expect(Math.abs(ratio - 16 / 9)).toBeLessThan(0.05);
  });

  test('GIF download produces a real animated GIF', async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto('/');
    await page.waitForSelector('.preview-stage canvas, .preview-stage video');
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

declare global {
  // helper kept for TS module scope
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  type __Unused = typeof regionBrightness;
}
