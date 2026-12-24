import { expect, test } from '@playwright/test';

test('fan gust clears a dense cloud bank from left to right without obscuring the fan', async ({ page }) => {
  await page.goto('./?poster=fans&t=0');
  const frames = await page.evaluate(async () => {
    const path = new URL('./src/poster/', location.href).href;
    const { renderPosterFrame, POSTER_DURATION } = await import(path + 'PosterEngine.ts');
    const { loadPosterAssets } = await import(path + 'posterAssets.ts');
    const posters = (await import(path + 'posters.json')).default;
    const fan = posters.find((p: {id: string}) => p.id === 'fans');
    const assets = await loadPosterAssets(fan);
    const c = document.createElement('canvas');
    c.width = 1920;
    c.height = 1080;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(assets.bg, 0, 0, 1920, 1081);
    const sample = () => [
      ctx.getImageData(480, 165, 214, 165).data,
      ctx.getImageData(886, 247, 184, 244).data,
      ctx.getImageData(1650, 243, 182, 240).data,
      ctx.getImageData(755, 182, 78, 200).data,
    ];
    const baseline = sample();
    return [0, 1.35, 2.55, 5, 7.995].map(phase => {
      renderPosterFrame(ctx, phase * POSTER_DURATION / 8, fan, assets);
      return sample().map((pixels, j) => {
        let change = 0;
        let blue = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          change += Math.abs(pixels[i] - baseline[j][i]);
          if (pixels[i] < 55) blue++;
        }
        return { delta: change * 4 / pixels.length, gaps: blue * 4 / pixels.length };
      });
    });
  });
  const [start, gust, middle, clear, end] = frames;
  for (const frame of frames) expect(frame[0].delta).toBeLessThan(1);
  for (const digit of [1, 2]) {
    expect(start[digit].gaps).toBeLessThan(0.015);
    expect(start[digit].delta).toBeGreaterThan(45);
    expect(clear[digit].delta).toBeLessThan(1);
    expect(Math.abs(start[digit].delta - end[digit].delta)).toBeLessThan(4);
  }
  expect(gust[3].delta).toBeGreaterThan(4);
  expect(middle[1].delta).toBeLessThan(15);
  expect(middle[2].delta).toBeGreaterThan(35);
});
