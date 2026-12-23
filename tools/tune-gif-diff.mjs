// Experiment: frame-difference encoding vs full frames.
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
  const { ctx } = createRenderCanvas(size, size);
  const frames = [];
  for (let i = 0; i < 30; i++) {
    renderFrame(ctx, i / 5, product, assets); // 30 frames spanning 6s
    frames.push(ctx.getImageData(0, 0, size, size).data.slice());
  }

  function encodeFull(colors, dither) {
    const gif = GIFEncoder();
    for (const data of frames) {
      const palette = quantize(data, colors);
      const index = applyPalette(data, palette, dither);
      gif.writeFrame(index, size, size, { palette, delay: 200, repeat: 0 });
    }
    gif.finish();
    return gif.bytes().length;
  }

  function encodeDiff(colors, dither, threshold) {
    const gif = GIFEncoder();
    let prev = null;
    for (const data of frames) {
      // build diff buffer
      let out = data;
      if (prev) {
        out = new Uint8ClampedArray(data.length);
        for (let i = 0; i < data.length; i += 4) {
          const dr = Math.abs(data[i] - prev[i]);
          const dg = Math.abs(data[i + 1] - prev[i + 1]);
          const db = Math.abs(data[i + 2] - prev[i + 2]);
          if (Math.max(dr, dg, db) > threshold) {
            out[i] = data[i];
            out[i + 1] = data[i + 1];
            out[i + 2] = data[i + 2];
            out[i + 3] = 255;
          }
        }
      }
      const palette = quantize(out, colors);
      const index = applyPalette(out, palette, dither);
      // remap: reserve palette slot 0 as transparent
      const pal = [[0, 0, 0], ...palette.slice(0, 255)];
      const remapped = new Uint8Array(index.length);
      for (let i = 0; i < index.length; i++) remapped[i] = index[i] + 1;
      // transparent pixels -> 0
      for (let p = 0, i = 0; i < out.length; i += 4, p++) {
        if (out[i + 3] === 0) remapped[p] = 0;
      }
      gif.writeFrame(remapped, size, size, {
        palette: pal,
        delay: 200,
        repeat: 0,
        transparent: true,
        transparentIndex: 0,
        dispose: 1,
      });
      prev = data;
    }
    gif.finish();
    return gif.bytes().length;
  }

  const kb = (b) => Math.round(b / 1024);
  return {
    full128: kb(encodeFull(128, 'rgb444')),
    diff128t8: kb(encodeDiff(128, 'rgb444', 8)),
    diff128t16: kb(encodeDiff(128, 'rgb444', 16)),
    diff192t8: kb(encodeDiff(192, 'rgb444', 8)),
    diff256t8: kb(encodeDiff(256, 'rgb444', 8)),
  };
});

console.log(JSON.stringify(result, null, 2));
await browser.close();
