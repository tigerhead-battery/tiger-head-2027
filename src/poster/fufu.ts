import type { FxSprite } from './fxSprites';
import type { PosterAssets } from './types';

const smooth = (v: number) => {
  const x = Math.max(0, Math.min(1, v));
  return x * x * (3 - 2 * x);
};

function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d')!;
}

// A single continuous matte for the original vapour. Keep the handle, bowl,
// fireworks and warm bokeh outside the matte, including during the reset.
function makeSky() {
  const ctx = surface(410, 232);
  const outline = new Path2D('M730 158 L835 -40 H1730 L1750 58 L1925 90 L1980 230 L1770 517 L1510 595 L1430 668 L1170 668 L978 563 L838 474 L785 392 L712 323 Z');
  ctx.scale(1 / 3, 1 / 3);
  ctx.translate(-690, 0);
  ctx.filter = 'blur(4px)';
  ctx.fill(outline);
  const data = ctx.getImageData(0, 0, 410, 232);
  const weights = new Uint8Array(410 * 232);
  const arrival = new Float32Array(weights.length);
  const lift = new Float32Array(weights.length);
  for (let i = 0; i < weights.length; i++) {
    const x = 690 + (i % 410) * 3;
    const y = Math.floor(i / 410) * 3;
    const rise = (675 - y) / 675;
    const edge = Math.abs(x - 1280) / 640;
    const curl = Math.sin(x * .027 + Math.sin(y * .036) * 1.6) * .18
      + Math.sin(y * .05 + x * .04) * .08 + Math.sin(.102 * x - .061 * y) * .04;
    arrival[i] = .82 + rise * 2.8 + edge * .86 + curl;
    lift[i] = 6.42 + .87 * rise + curl * .57;
    weights[i] = data.data[i * 4 + 3];
    const noise = Math.sin(x * 47 + y * 173) * .6;
    data.data[i * 4] = 7 + y * .016 + noise;
    data.data[i * 4 + 1] = 14 + y * .015 + noise;
    data.data[i * 4 + 2] = 29 + y * .019 + noise;
  }
  return { ctx, data, weights, arrival, lift };
}

let sky: ReturnType<typeof makeSky> | undefined;
function formSteam(ctx: CanvasRenderingContext2D, t: number) {
  if (t > 5.35 && t < 6.2) return;
  const mask = sky ??= makeSky();
  const { data, weights, arrival, lift } = mask;
  for (let i = 0; i < weights.length; i++) {
    const density = t < 6 ? 1 - smooth((t - arrival[i]) / .75) : smooth((t - lift[i]) / .54);
    data.data[4 * i + 3] = weights[i] * density;
  }
  mask.ctx.putImageData(data, 0, 0);
  ctx.drawImage(mask.ctx.canvas, 690, 0, 1230, 696);
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number,
              color: string, intensity: number) {
  if (intensity <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,113,32,0)');
  ctx.globalAlpha = intensity;
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function warmMachine(ctx: CanvasRenderingContext2D, t: number) {
  const on = smooth((t - .12) / .44) * (1 - smooth((t - 6.88) / .94));
  const turn = smooth((t - .14) / .85);
  const heat = smooth((t - .57) / 1.12) * on;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  glow(ctx, 703, 922, 25, 12, '#ff4211', on);
  glow(ctx, 703, 922, 17, 7, '#ffae46', on);
  glow(ctx, 703, 922, 47, 25, '#ff4418', on * .22);
  glow(ctx, 870 + 43 * turn, 601, 10, 18, '#ffe2a0', Math.sin(turn * Math.PI) * .85);
  ctx.save();
  ctx.clip(new Path2D('M610 681 Q695 702 821 688 L808 860 Q736 883 622 850 Z'));
  glow(ctx, 628 + 186 * smooth((t - .18) / 1.28), 777, 40, 175, '#ffdd99',
    .32 * on * (1 - smooth((t - 1) / .85)));
  glow(ctx, 793, 772, 68, 165, '#ffb45f', heat * (.23 + .03 * Math.sin(t * 3)));
  ctx.restore();
  glow(ctx, 1272, 739, 207, 85, '#ffc375', heat * .19);
  ctx.restore();
}

// Cache feathered, warm-tinted video frames. The original smoke sheet has
// opaque bottom edges and runs at 8 fps, so interpolate neighbouring frames.
const tiles = new WeakMap<FxSprite, Map<number, HTMLCanvasElement>>();
function vaporTile(fx: FxSprite, frame: number) {
  const cache = tiles.get(fx) ?? new Map<number, HTMLCanvasElement>();
  tiles.set(fx, cache);
  const cached = cache.get(frame);
  if (cached) return cached;
  const { tileW: w, tileH: h, cols } = fx.meta;
  const ctx = surface(192, 160);
  ctx.drawImage(fx.img, frame % cols * w, Math.floor(frame / cols) * h, w * .72, h, 0, 0, 192, 160);
  const data = ctx.getImageData(0, 0, 192, 160);
  for (let i = 0; i < 192 * 160; i++) {
    const x = (i % 192) / 192;
    const y = Math.floor(i / 192) / 160;
    const feather = smooth(Math.min(x, 1 - x, y, 1 - y) * 4);
    const k = data.data[i * 4 + 1] * feather;
    data.data.set([k, k * .79, k * .61, 255], i * 4);
  }
  ctx.putImageData(data, 0, 0);
  cache.set(frame, ctx.canvas);
  return ctx.canvas;
}

function drawVapor(ctx: CanvasRenderingContext2D, fx: FxSprite, t: number, x: number,
                   y: number, width: number, height: number, opacity: number) {
  if (opacity < .001) return;
  const frame = Math.min(fx.meta.frameCount - 1, t * fx.meta.fps);
  const a = Math.floor(frame);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const k of [a, a + 1]) {
    const weight = 1 - Math.abs(k - frame);
    if (weight <= 0) continue;
    ctx.globalAlpha = opacity * weight;
    ctx.drawImage(vaporTile(fx, k), x - width / 2, y - height / 2, width, height);
  }
  ctx.restore();
}

export function drawFufu(ctx: CanvasRenderingContext2D, t: number, assets: PosterAssets) {
  ctx.drawImage(assets.bg, 0, 0, 1920, 1081);
  formSteam(ctx, t);
  warmMachine(ctx, t);
  const heat = smooth((t - .62) / .83) * (1 - smooth((t - 6.55) / 1.25));
  const base = assets.fx['steam-bowl'];
  const wisps = assets.fx['steam-wisps'];
  if (base) drawVapor(ctx, base, t * .91, 1290 + Math.sin(t * 2) * 11, 558, 410, 270, .37 * heat);
  if (!wisps) return;
  for (const [i, direction] of [-1, -.26, .32, 1].entries()) {
    const age = t - .68 - Math.abs(direction) * .25;
    const rise = smooth(age / 3.95);
    const x = 1294 + direction * (97 + 315 * rise) + Math.sin(age * 3 + i) * 20;
    const y = 617 - 468 * rise;
    const density = smooth(age / .74) * (1 - smooth((age - 2.5) / 2.05));
    drawVapor(ctx, wisps, t * .72 + i * .54, x, y, 180 + 200 * rise, 253, .31 * density);
  }
}
