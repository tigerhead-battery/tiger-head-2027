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
    await expect(page.getByText('2027新年贺卡生成器')).toBeVisible();
    for (const name of CATEGORIES) {
      await expect(page.getByRole('button', { name: new RegExp(name) }).first()).toBeVisible();
    }
    await expect(page.locator('.preview-stage canvas, .preview-stage video').first()).toBeVisible();
  });

  test('dry battery: 2027 is NOT fully lit at frame 0, lights up progressively', async ({ page }) => {
    // digit 0 (the first "2") region in the 1920x1080 design space
    const region = { x: 675, y: 230, w: 400, h: 570 };
    const read = async (t: number): Promise<number> => {
      await page.goto(`/?poster=dry-batteries&t=${t}`);
      await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
      await page.waitForTimeout(1100);
      return page.locator('.preview-stage canvas').evaluate(
        (el, args) => {
          const c = el as HTMLCanvasElement;
          const ctx = c.getContext('2d')!;
          const sx = c.width / 1920;
          const sy = c.height / 1080;
          const d = ctx.getImageData(args.x * sx, args.y * sy, args.w * sx, args.h * sy).data;
          let sum = 0;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) {
            sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
            n++;
          }
          return sum / n;
        },
        { x: region.x, y: region.y, w: region.w, h: region.h },
      );
    };

    const b0 = await read(0);
    const bMid = await read(2.3);
    const bLate = await read(5);

    // frame 0: dark outline only — must be far darker than the lit state
    expect(b0, 'frame 0 must not contain a fully lit digit').toBeLessThan(bLate * 0.55);
    // mid frame: forming started but not complete
    expect(bMid, 'mid frame should show partial formation').toBeGreaterThan(b0 * 1.15);
    // lit frame: near original poster brightness
    expect(bLate, 'lit frame should reach poster brightness').toBeGreaterThan(90);
  });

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
