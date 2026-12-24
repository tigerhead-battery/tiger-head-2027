import { test, expect } from '@playwright/test';

test('Fufu keeps the handle intact and starts the motor before the steam reaches the digits', async ({ page }) => {
  await page.goto('./?poster=fufu-makers&t=0');
  await page.waitForSelector('.preview-stage canvas');
  const frames = await page.evaluate(async () => {
    const root = new URL('./src/poster/', location.href).href;
    const { renderPosterFrame } = await import(root + 'PosterEngine.ts');
    const { loadPosterAssets } = await import(root + 'posterAssets.ts');
    const config = (await import(root + 'posters.json')).default.find((p: {id: string}) => p.id === 'fufu-makers');
    const assets = await loadPosterAssets(config);
    const c = document.createElement('canvas');
    c.width = 1920;
    c.height = 1080;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const read = (x: number, y: number) => {
      const data = ctx.getImageData(x - 4, y - 4, 9, 9).data;
      return data.reduce((sum, v, i) => sum + (i % 4 === 0 ? v : 0), 0) / 81;
    };
    return [0, 0.7, 1.9, 5.2, 7.4].map(t => {
      renderPosterFrame(ctx, t, config, assets);
      return { handle: read(771, 421), led: read(703, 922), steam: read(1275, 585), top: read(940, 120) };
    });
  });
  const [off, start, heat, formed, end] = frames;
  expect(off.handle).toBeGreaterThan(145);
  expect(start.led - off.led).toBeGreaterThan(65);
  expect(heat.steam - off.steam).toBeGreaterThan(24);
  expect(heat.top).toBeLessThan(45);
  expect(formed.top).toBeGreaterThan(145);
  expect(end.top).toBeLessThan(45);
});
