// Offline high-quality render: browser engine frames -> FFmpeg -> MP4 + GIF.
// Usage: node tools/render_sample.mjs <posterId>
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BASE = 'http://127.0.0.1:5173/tiger-head-2027/';
const POSTER = process.argv[2] || 'dry-batteries';
const FPS = 30;
if (!/^[a-z0-9-]+$/.test(POSTER)) throw new Error('Invalid poster id');
const DURATION = 7.4;
const FRAMES = Math.round(FPS * DURATION);
const W = 1920;
const H = 1080;

const frameDir = join(ROOT, 'production', 'renders', 'masters', POSTER + '-' + FRAMES);
mkdirSync(frameDir, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto(`${BASE}?poster=${POSTER}&t=0`, { waitUntil: 'networkidle' });
await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
await page.waitForTimeout(800);

// in-page deterministic render loop
await page.evaluate(
  async ({ posterId, duration }) => {
    const { loadPosterAssets } = await import('/tiger-head-2027/src/poster/posterAssets.ts');
    const posters = (await import('/tiger-head-2027/src/poster/posters.json')).default;
    const { renderPosterFrame, POSTER_DURATION } = await import('/tiger-head-2027/src/poster/PosterEngine.ts');
    if (POSTER_DURATION !== duration) throw new Error('Check render duration');
    const config = posters.find((p) => p.id === posterId);
    const assets = await loadPosterAssets(config);
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    window.__render = { canvas, ctx: canvas.getContext('2d'), config, assets, renderPosterFrame };
  },
  { posterId: POSTER, duration: DURATION },
);

console.log(`rendering ${FRAMES} frames of ${POSTER} ...`);
const t0 = Date.now();
for (let start = 0; start < FRAMES; start += 20) {
  const batch = await page.evaluate(
    async ({ start, count, fps }) => {
      const { canvas, ctx, config, assets, renderPosterFrame } = window.__render;
      const out = [];
      for (let i = start; i < start + count; i++) {
        renderPosterFrame(ctx, i / fps, config, assets);
        out.push(canvas.toDataURL('image/png').split(',')[1]);
      }
      return out;
    },
    { start, count: Math.min(20, FRAMES - start), fps: FPS },
  );
  for (let j = 0; j < batch.length; j++) {
    const idx = String(start + j).padStart(4, '0');
    writeFileSync(join(frameDir, `f${idx}.png`), Buffer.from(batch[j], 'base64'));
  }
  process.stdout.write(`\r${start + batch.length}/${FRAMES}`);
}
console.log(`\nframes done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
await browser.close();

// MP4
const mp4Out = join(ROOT, 'production', 'renders', 'mp4', `${POSTER}.mp4`);
mkdirSync(join(ROOT, 'production', 'renders', 'mp4'), { recursive: true });
execFileSync(FFMPEG, [
  '-y', '-framerate', String(FPS), '-t', String(DURATION), '-i', join(frameDir, 'f%04d.png'),
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow',
  '-movflags', '+faststart', '-an', mp4Out,
]);
console.log('MP4 ->', mp4Out);

// GIF (960x540, 15fps, palettegen/paletteuse, floyd-steinberg)
const gifOut = join(ROOT, 'production', 'renders', 'gif', `${POSTER}.gif`);
mkdirSync(join(ROOT, 'production', 'renders', 'gif'), { recursive: true });
const palette = join(frameDir, 'palette.png');
execFileSync(FFMPEG, [
  '-y', '-framerate', String(FPS), '-t', String(DURATION), '-i', join(frameDir, 'f%04d.png'),
  '-vf', 'fps=15,scale=960:-1:flags=lanczos,palettegen=stats_mode=full', '-y', palette,
]);
execFileSync(FFMPEG, [
  '-y', '-framerate', String(FPS), '-t', String(DURATION), '-i', join(frameDir, 'f%04d.png'), '-i', palette,
  '-lavfi', 'fps=15,scale=960:-1:flags=lanczos,paletteuse=dither=floyd_steinberg:diff_mode=rectangle',
  '-loop', '0', gifOut,
]);
console.log('GIF ->', gifOut);

// cover (complete frame at t=5)
const coverSrc = join(frameDir, 'f0150.png');
const coverOut = join(ROOT, 'production', 'renders', 'covers', `${POSTER}.png`);
mkdirSync(join(ROOT, 'production', 'renders', 'covers'), { recursive: true });
execFileSync(FFMPEG, ['-y', '-i', coverSrc, coverOut]);
console.log('cover ->', coverOut);

// keep masters? clean up to save disk
if (existsSync(frameDir)) {
  console.log('masters kept at', frameDir);
}
console.log('RENDER DONE');
