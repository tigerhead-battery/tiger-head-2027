import type { DigitLayer, PosterAssets, PosterConfig } from './types';
import { POSTER_W, POSTER_H } from './types';
import { drawEnergyFlow, drawBeamDust } from './posterEffects';
import { drawFireworks, drawTwinklingStars } from '../renderer/effects/Fireworks';
import { drawConfetti } from '../renderer/effects/Confetti';
import { drawWindStreaks } from '../renderer/effects/Wind';
import { seg, clamp01, easeOutCubic, easeInOutCubic } from '../renderer/Timeline';
import { hashSeed, mulberry32 } from '../utils/prng';
import { softCircleSprite, starSprite } from '../renderer/effects/Particles';

export { POSTER_W, POSTER_H };
export const POSTER_DURATION = 6;

/* ------------------------------------------------------------------ */
/* shared sprite preparation                                           */
/* ------------------------------------------------------------------ */

interface PreparedDigit {
  layer: DigitLayer;
  unlit: HTMLCanvasElement;
  reflection: HTMLCanvasElement;
  reflAnchorY: number;
}

const prepCache = new WeakMap<DigitLayer, PreparedDigit>();

function buildUnlit(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#39415f';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(img, 0, 0);
  return c;
}

function buildReflection(img: HTMLImageElement): HTMLCanvasElement {
  const h = Math.round(img.height * 0.55);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.translate(0, h);
  ctx.scale(1, -1);
  ctx.drawImage(img, 0, img.height - h, img.width, h, 0, 0, img.width, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,0.5)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, img.width, h);
  const soft = document.createElement('canvas');
  soft.width = c.width;
  soft.height = c.height;
  const sctx = soft.getContext('2d')!;
  sctx.filter = 'blur(2px)';
  sctx.drawImage(c, 0, 0);
  return soft;
}

function prepareDigit(layer: DigitLayer): PreparedDigit {
  let p = prepCache.get(layer);
  if (!p) {
    p = {
      layer,
      unlit: buildUnlit(layer.img),
      reflection: buildReflection(layer.img),
      reflAnchorY: layer.y + layer.img.height - 24,
    };
    prepCache.set(layer, p);
  }
  return p;
}

function drawGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  intensity: number,
): void {
  if (intensity <= 0.01) return;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, `rgba(255,180,80,${0.4 * intensity})`);
  g.addColorStop(0.55, `rgba(255,150,50,${0.16 * intensity})`);
  g.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

/* ------------------------------------------------------------------ */
/* power — unlit → energy → sequential light-up → hold → dim           */
/* ------------------------------------------------------------------ */

function digitLight(t: number, i: number): number {
  const start = 1.5 + i * 0.45;
  const ramp = easeOutCubic(seg(t, start, start + 0.45));
  const dim = seg(t, 5.2, 5.95);
  let k = ramp * (1 - dim);
  if (ramp > 0 && ramp < 1) {
    k *= 0.72 + 0.28 * Math.sin(t * 43 + i * 11);
  } else if (ramp >= 1) {
    k *= 0.96 + 0.04 * Math.sin(t * 2.4 + i * 1.6);
  }
  return Math.max(0, k);
}

function renderPower(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  const prepared = assets.digits.map(prepareDigit);

  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);
  if (assets.wire) {
    ctx.drawImage(assets.wire.img, assets.wire.x, assets.wire.y);
  }
  if (config.wire && t > 0.6 && t < 2.3) {
    drawEnergyFlow(ctx, config.wire, t, seed, { start: 0.6, end: 2.0 });
  }

  const lights = prepared.map((_, i) => digitLight(t, i));
  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i];
    const unlitAlpha = 0.5 * (1 - lights[i]);
    if (unlitAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = unlitAlpha;
      ctx.drawImage(p.unlit, p.layer.x, p.layer.y);
      ctx.restore();
    }
  }
  ctx.save();
  for (let i = 0; i < prepared.length; i++) {
    const k = lights[i];
    if (k <= 0.01) continue;
    const p = prepared[i];
    ctx.globalAlpha = 0.5 * k;
    ctx.drawImage(p.reflection, p.layer.x, p.reflAnchorY - 4);
  }
  ctx.restore();
  for (let i = 0; i < prepared.length; i++) {
    const k = lights[i];
    if (k <= 0.004) continue;
    const p = prepared[i];
    const cx = p.layer.x + p.layer.img.width / 2;
    const cy = p.layer.y + p.layer.img.height / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, cx, cy, Math.max(p.layer.img.width, p.layer.img.height) * 0.75, k * 0.85);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = Math.min(1, k);
    ctx.drawImage(p.layer.img, p.layer.x, p.layer.y);
    ctx.restore();
  }

  const fwAlpha = seg(t, 3.4, 3.8) * (1 - seg(t, 5.2, 5.9));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x31, 8, 0.35 + 0.3 * fwAlpha);
    drawFireworks(ctx, t, 3.4, 5.5, region, seed, clamp01(fwAlpha) * 0.7);
  }
  drawConfetti(ctx, t, seed, 10, 0.28 + 0.25 * fwAlpha);
}

/* ------------------------------------------------------------------ */
/* beam — darkness veil recedes as the real beam expands               */
/* ------------------------------------------------------------------ */

let veilCache: { w: number; h: number; canvas: HTMLCanvasElement } | null = null;

function getVeil(): HTMLCanvasElement {
  if (veilCache && veilCache.w === POSTER_W && veilCache.h === POSTER_H) {
    return veilCache.canvas;
  }
  const c = document.createElement('canvas');
  c.width = POSTER_W;
  c.height = POSTER_H;
  const ctx = c.getContext('2d')!;
  // soft left edge starting just right of the lamp (lamp stays visible)
  const edge = ctx.createLinearGradient(560, 0, 690, 0);
  edge.addColorStop(0, 'rgba(8,12,34,0)');
  edge.addColorStop(1, 'rgba(8,12,34,1)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);
  ctx.fillStyle = '#080c22';
  ctx.fillRect(690, 0, POSTER_W - 690, POSTER_H);
  veilCache = { w: POSTER_W, h: POSTER_H, canvas: c };
  return c;
}

function renderBeam(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  const beam = config.beam!;
  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);

  const reach = easeInOutCubic(seg(t, 0.6, 3.2)) * (1 - easeInOutCubic(seg(t, 5.2, 5.95)));

  // darkness veil cut by the beam wedge
  const veil = document.createElement('canvas');
  veil.width = POSTER_W;
  veil.height = POSTER_H;
  const vctx = veil.getContext('2d')!;
  vctx.drawImage(getVeil(), 0, 0);
  const len = beam.length * Math.max(0.001, reach);
  // the veil cut overshoots the visible beam so the far digits fully clear
  const cutLen = len * 1.22;
  const cutTipX = beam.source.x + Math.cos(beam.direction) * cutLen;
  const cutTipY = beam.source.y + Math.sin(beam.direction) * cutLen;
  const tipX = beam.source.x + Math.cos(beam.direction) * len;
  const tipY = beam.source.y + Math.sin(beam.direction) * len;
  vctx.save();
  vctx.globalCompositeOperation = 'destination-out';
  vctx.filter = 'blur(14px)';
  const a0 = beam.direction - beam.angle / 2;
  const a1 = beam.direction + beam.angle / 2;
  const grad = vctx.createLinearGradient(beam.source.x, beam.source.y, cutTipX, cutTipY);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.96, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  vctx.fillStyle = grad;
  vctx.beginPath();
  vctx.moveTo(beam.source.x, beam.source.y);
  vctx.lineTo(beam.source.x + Math.cos(a0) * cutLen, beam.source.y + Math.sin(a0) * cutLen);
  vctx.lineTo(beam.source.x + Math.cos(a1) * cutLen, beam.source.y + Math.sin(a1) * cutLen);
  vctx.closePath();
  vctx.fill();
  vctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.drawImage(veil, 0, 0);
  ctx.restore();

  // visible volumetric beam + LED flare
  if (reach > 0.02) {
    const layers = [
      { angle: beam.angle * 1.02, alpha: 0.1 },
      { angle: beam.angle * 0.62, alpha: 0.16 },
      { angle: beam.angle * 0.3, alpha: 0.2 },
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const layer of layers) {
      const g = ctx.createLinearGradient(beam.source.x, beam.source.y, tipX, tipY);
      g.addColorStop(0, `rgba(255,233,176,${layer.alpha})`);
      g.addColorStop(1, 'rgba(255,233,176,0)');
      ctx.fillStyle = g;
      const la0 = beam.direction - (beam.angle * layer.angle) / 2;
      const la1 = beam.direction + (beam.angle * layer.angle) / 2;
      ctx.beginPath();
      ctx.moveTo(beam.source.x, beam.source.y);
      ctx.lineTo(beam.source.x + Math.cos(la0) * len, beam.source.y + Math.sin(la0) * len);
      ctx.lineTo(beam.source.x + Math.cos(la1) * len, beam.source.y + Math.sin(la1) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const beamCfg = { ...beam, length: len };
    drawBeamDust(ctx, t, beamCfg, seed);

    const soft = softCircleSprite(64);
    const star = starSprite(48);
    const pulse = 1 + 0.08 * Math.sin(t * 9);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let s = 70 * pulse * reach;
    ctx.globalAlpha = 0.5 * reach;
    ctx.drawImage(soft, beam.source.x - s / 2, beam.source.y - s / 2, s, s);
    s = 26 * pulse * reach;
    ctx.globalAlpha = 0.9 * reach;
    ctx.drawImage(star, beam.source.x - s, beam.source.y - s, s * 2, s * 2);
    ctx.restore();
  }

  const pool = seg(t, 2.6, 3.6) * (1 - seg(t, 5.2, 5.9));
  if (pool > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(1150, 830, 0, 1150, 830, 420);
    g.addColorStop(0, `rgba(255,210,130,${0.12 * pool})`);
    g.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(700, 560, 1100, 520);
    ctx.restore();
  }

  const fwAlpha = seg(t, 3.4, 3.8) * (1 - seg(t, 5.2, 5.9));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x77, 6, 0.3 + 0.25 * fwAlpha);
  }
  drawConfetti(ctx, t, seed, 8, 0.26 + 0.2 * fwAlpha);
}

/* ------------------------------------------------------------------ */
/* per-pixel threshold assembly (cloud digits / steam digits)          */
/* ------------------------------------------------------------------ */

interface AssemblyDigit {
  layer: DigitLayer;
  canvas: HTMLCanvasElement;
  actx: CanvasRenderingContext2D;
  base: Uint8ClampedArray;
  threshold: Uint8Array;
  imageData: ImageData;
}

const assemblyCache = new WeakMap<DigitLayer, AssemblyDigit>();

function prepareAssembly(layer: DigitLayer, seed: number): AssemblyDigit {
  let d = assemblyCache.get(layer);
  if (d) return d;
  const w = layer.img.width;
  const h = layer.img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const actx = canvas.getContext('2d')!;
  actx.drawImage(layer.img, 0, 0);
  const imageData = actx.getImageData(0, 0, w, h);
  const base = new Uint8ClampedArray(imageData.data);

  // threshold field: x-gradient + organic block noise (deterministic)
  const rnd = mulberry32(seed);
  const bw = Math.ceil(w / 8);
  const bh = Math.ceil(h / 8);
  const blocks = new Float32Array(bw * bh);
  for (let i = 0; i < blocks.length; i++) blocks[i] = rnd();
  const threshold = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const bx = Math.min(bw - 1, x >> 3);
      const by = Math.min(bh - 1, y >> 3);
      const noise = blocks[by * bw + bx];
      const v = (x / w) * 0.68 + noise * 0.32;
      threshold[y * w + x] = Math.round(Math.min(1, Math.max(0, v)) * 255);
    }
  }
  d = { layer, canvas, actx, base, threshold, imageData };
  assemblyCache.set(layer, d);
  return d;
}

/** Draw the digit with per-pixel reveal driven by progress (0..1). */
function drawAssembly(
  ctx: CanvasRenderingContext2D,
  d: AssemblyDigit,
  progress: number,
  xOff: number,
  yOff: number,
  alpha: number,
): void {
  if (alpha <= 0.01 || progress <= 0) return;
  const { base, threshold, imageData } = d;
  const out = imageData.data;
  const p255 = progress * 255;
  for (let i = 0; i < threshold.length; i++) {
    const th = threshold[i];
    const o = i * 4;
    const rel = (p255 - th) * 0.05;
    const k = rel <= 0 ? 0 : rel >= 1 ? 1 : rel;
    out[o] = base[o];
    out[o + 1] = base[o + 1];
    out[o + 2] = base[o + 2];
    out[o + 3] = base[o + 3] * k;
  }
  d.actx.putImageData(imageData, 0, 0);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(d.canvas, d.layer.x + xOff, d.layer.y + yOff);
  ctx.restore();
}

function renderAssemblyScene(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
  pattern: 'wind' | 'steam',
): void {
  const seed = hashSeed(config.id);
  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);

  const reset = seg(t, 5.2, 5.95);
  const prepared = assets.digits.map((layer, i) => ({
    d: prepareAssembly(layer, hashSeed(seed, i)),
    i,
  }));

  for (const { d, i } of prepared) {
    const formStart = 1.4 + i * 0.5;
    const form = easeOutCubic(seg(t, formStart, formStart + 0.9));
    // whole-digit drift: scattered wisps drifting toward formation point
    const driftIn = 1 - form;
    let xOff: number;
    let yOff: number;
    if (pattern === 'wind') {
      xOff = -driftIn * 140;
      yOff = Math.sin(t * 0.8 + i) * 3;
    } else {
      xOff = 0;
      yOff = driftIn * 120;
    }
    // reset: recede along the natural flow direction
    let p = form;
    if (reset > 0) {
      const k = easeInOutCubic(reset);
      p = form * (1 - k);
      if (pattern === 'wind') {
        xOff += k * 200;
        yOff -= k * 50;
      } else {
        yOff -= k * 160;
      }
    }
    const alpha = (0.14 + 0.86 * form) * (1 - reset);
    drawAssembly(ctx, d, p, xOff, yOff, alpha);
  }

  const fwAlpha = seg(t, 3.4, 3.8) * (1 - seg(t, 5.2, 5.9));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x55, 7, 0.3 + 0.25 * fwAlpha);
  }
  drawConfetti(ctx, t, seed, pattern === 'wind' ? 10 : 6, 0.24 + 0.2 * fwAlpha);
}

/* ------------------------------------------------------------------ */

/** Deterministic poster frame render. Same path for preview/GIF/MP4. */
export function renderPosterFrame(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  ctx.save();
  ctx.clearRect(0, 0, POSTER_W, POSTER_H);
  switch (config.effect) {
    case 'power':
      renderPower(ctx, t, config, assets);
      break;
    case 'beam':
      renderBeam(ctx, t, config, assets);
      break;
    case 'cloud': {
      if (config.fanOutlet && config.windRegion && t > 0.6 && t < 3.4) {
        const seed = hashSeed(config.id);
        const windEnv = seg(t, 0.6, 1.2) * (1 - seg(t, 2.8, 3.4));
        drawWindStreaks(ctx, t, config.fanOutlet, config.windRegion, windEnv, seed);
      }
      renderAssemblyScene(ctx, t, config, assets, 'wind');
      break;
    }
    case 'steam':
      renderAssemblyScene(ctx, t, config, assets, 'steam');
      break;
  }
  ctx.restore();
}
