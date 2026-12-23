// Experiment: GIF size vs palette colors / dithering on representative frames.
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto('http://127.0.0.1:5173/tiger-head-2027/?product=dry-aa-gold', {
  waitUntil: 'networkidle',
});
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });

const result = await page.evaluate(async () => {
  const { PRODUCTS } = await import('/tiger-head-2027/src/data/categories.ts');
  const { loadAssets } = await import('/tiger-head-2027/src/renderer/AssetLoader.ts');
  const { renderFrame, createRenderCanvas } = await import('/tiger-head-2027/src/renderer/RenderEngine.ts');
  const { GIFEncoder, quantize, applyPalette } = await import('/tiger-head-2027/src/export/gifenc.ts');

  const product = PRODUCTS.find((p) => p.id === 'dry-aa-gold');
  const assets = await loadAssets(product);

  const size = 720;
  const { canvas, ctx } = createRenderCanvas(size, size);
  const blurCanvasEl = document.createElement('canvas');
  blurCanvasEl.width = size;
  blurCanvasEl.height = size;
  const bctx = blurCanvasEl.getContext('2d', { willReadFrequently: true });
  const frames = [];
  const framesBlur = [];
  // representative frames: static-ish, current, lighting, fireworks hold, fade
  for (const t of [0.2, 1.2, 2.4, 4.2, 4.8, 5.8]) {
    renderFrame(ctx, t, product, assets);
    frames.push(ctx.getImageData(0, 0, size, size).data);
    bctx.filter = 'blur(0.8px)';
    bctx.drawImage(canvas, 0, 0);
    framesBlur.push(bctx.getImageData(0, 0, size, size).data);
  }

  const out = [];
  for (const [label, set] of [['raw', frames], ['blur0.8', framesBlur]]) {
    for (const colors of [128, 96, 64]) {
      for (const dither of [undefined, 'rgb444']) {
        const gif = GIFEncoder();
        for (const data of set) {
          const palette = quantize(data, colors);
          const index = dither ? applyPalette(data, palette, dither) : applyPalette(data, palette);
          gif.writeFrame(index, size, size, { palette, delay: 66, repeat: 0 });
        }
        gif.finish();
        out.push({ label, colors, dither: dither || 'none', kb: Math.round(gif.bytes().length / 10.24) / 100 });
      }
    }
  }
  return out;
});

console.table ? null : null;
for (const r of result) console.log(`colors=${r.colors} dither=${r.dither} -> ${r.kb} KB/frame-avg x6`);
await browser.close();
