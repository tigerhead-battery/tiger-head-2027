import type { DigitLayer, PosterAssets, PosterConfig } from './types';
import { POSTER_W, POSTER_H } from './types';
import { drawEnergyFlow, drawBeamDust, drawCloudWisps, drawSteamWisps } from './posterEffects';
import { drawFireworks, drawTwinklingStars } from '../renderer/effects/Fireworks';
import { drawConfetti } from '../renderer/effects/Confetti';
import { drawWindStreaks } from '../renderer/effects/Wind';
import { seg, clamp01, easeOutCubic, easeInOutCubic } from '../renderer/Timeline';
import { hashSeed, mulberry32 } from '../utils/prng';
import { softCircleSprite, starSprite } from '../renderer/effects/Particles';

export { POSTER_W, POSTER_H };
/** 8-second loop: 0–0.6 setup · 0.6–1.5 activate · 1.5–4.2 form · 4.2–6.6 hold · 6.6–8 reset */
export const POSTER_DURATION = 8;

const RESET_START = 6.6;
const RESET_END = 7.9;

/* ------------------------------------------------------------------ */
/* smooth threshold reveal (no block artifacts)                        */
/* ------------------------------------------------------------------ */

interface AssemblyDigit {
  layer: DigitLayer;
  canvas: HTMLCanvasElement;
  actx: CanvasRenderingContext2D;
  base: Uint8ClampedArray;
  threshold: Float32Array;
  imageData: ImageData;
  scale: number;
}

/** Bilinear-interpolated value noise (continuous, no squares). */
function smoothNoise(gw: number, gh: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const grid = new Float32Array(gw * gh);
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  const out = new Float32Array(gw * gh);
  // two passes of 3-tap smoothing make it organic
  for (let pass = 0; pass < 2; pass++) {
    const src = new Float32Array(out.map((_, i) => grid[i]));
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x;
        const l = src[y * gw + Math.max(0, x - 1)];
        const r = src[y * gw + Math.min(gw - 1, x + 1)];
        const u = src[Math.max(0, y - 1) * gw + x];
        const d = src[Math.min(gh - 1, y + 1) * gw + x];
        out[i] = (src[i] * 4 + l + r + u + d) / 8;
      }
    }
    grid.set(out);
  }
  return out;
}

function buildThreshold(w: number, h: number, seed: number, dirX: number, dirY: number): Float32Array {
  const gw = Math.max(6, Math.round(w / 26));
  const gh = Math.max(6, Math.round(h / 26));
  const noise = smoothNoise(gw, gh, seed);
  const th = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = Math.min(gw - 1, Math.floor((x / w) * gw));
      const gy = Math.min(gh - 1, Math.floor((y / h) * gh));
      const n = noise[gy * gw + gx];
      const dir = dirX * (x / w) + dirY * (y / h);
      th[y * w + x] = dir * 0.72 + n * 0.28;
    }
  }
  return th;
}

const assemblyCache = new WeakMap<DigitLayer, AssemblyDigit>();

function prepareAssembly(layer: DigitLayer, seed: number, dirX: number, dirY: number, scale = 1): AssemblyDigit {
  let d = assemblyCache.get(layer);
  if (d) return d;
  const w = Math.max(2, Math.round(layer.img.width * scale));
  const h = Math.max(2, Math.round(layer.img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const actx = canvas.getContext('2d')!;
  actx.drawImage(layer.img, 0, 0, w, h);
  const imageData = actx.getImageData(0, 0, w, h);
  const base = new Uint8ClampedArray(imageData.data);
  d = {
    layer,
    canvas,
    actx,
    base,
    threshold: buildThreshold(w, h, seed, dirX, dirY),
    imageData,
    scale,
  };
  assemblyCache.set(layer, d);
  return d;
}

/** Draw the digit with per-pixel smooth reveal; progress 0..1. */
function drawReveal(
  ctx: CanvasRenderingContext2D,
  d: AssemblyDigit,
  progress: number,
  xOff: number,
  yOff: number,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  const { base, threshold, imageData } = d;
  const out = imageData.data;
  const sharp = 16;
  const p = progress;
  for (let i = 0; i < threshold.length; i++) {
    const rel = (p - threshold[i]) * sharp;
    const k = rel <= 0 ? 0 : rel >= 1 ? 1 : rel;
    const o = i * 4;
    out[o] = base[o];
    out[o + 1] = base[o + 1];
    out[o + 2] = base[o + 2];
    out[o + 3] = base[o + 3] * k;
  }
  d.actx.putImageData(imageData, 0, 0);
  const dw = d.layer.img.width;
  const dh = d.layer.img.height;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(d.canvas, 0, 0, dw * d.scale, dh * d.scale, d.layer.x + xOff, d.layer.y + yOff, dw, dh);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* shared helpers                                                      */
/* ------------------------------------------------------------------ */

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

function buildSoftReflection(img: HTMLImageElement): HTMLCanvasElement {
  const h = Math.round(img.height * 0.6);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.translate(0, h);
  ctx.scale(1, -1);
  ctx.drawImage(img, 0, img.height - h, img.width, h, 0, 0, img.width, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // strong vertical fade + heavy blur: soft golden band, not a readable copy
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,0.42)');
  fade.addColorStop(0.6, 'rgba(0,0,0,0.16)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, img.width, h);
  const soft = document.createElement('canvas');
  soft.width = c.width + 24;
  soft.height = c.height + 24;
  const sctx = soft.getContext('2d')!;
  sctx.filter = 'blur(9px)';
  sctx.drawImage(c, 12, 12);
  return soft;
}

interface PowerDigit {
  layer: DigitLayer;
  unlit: HTMLCanvasElement;
  assembly: AssemblyDigit;
  reflection: HTMLCanvasElement;
  reflAnchorY: number;
}

const powerCache = new WeakMap<DigitLayer, PowerDigit>();

function preparePowerDigit(layer: DigitLayer, index: number): PowerDigit {
  let p = powerCache.get(layer);
  if (!p) {
    p = {
      layer,
      unlit: buildUnlit(layer.img),
      // bulb-level progression along the bulb path (x), crisp full scale
      assembly: prepareAssembly(layer, hashSeed('power', index), 1, 0, 1),
      reflection: buildSoftReflection(layer.img),
      reflAnchorY: layer.y + layer.img.height - 26,
    };
    powerCache.set(layer, p);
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
  g.addColorStop(0, `rgba(255,190,90,${0.34 * intensity})`);
  g.addColorStop(0.55, `rgba(255,150,50,${0.13 * intensity})`);
  g.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

/* ------------------------------------------------------------------ */
/* power — energy arrival → bulb progression → stable light → dim      */
/* ------------------------------------------------------------------ */

/** Light level of digit i at time t (8s loop). */
function digitLight(t: number, i: number): number {
  // first digit ignites when the energy pulse arrives (~1.75s)
  const start = 1.75 + i * 0.55;
  const ramp = easeOutCubic(seg(t, start, start + 0.55));
  const dim = seg(t, RESET_START + 0.15, RESET_END);
  let k = ramp * (1 - dim);
  // short low-amplitude warm-up right after ignition, then stable
  if (ramp > 0 && ramp < 1) {
    k *= 0.82 + 0.18 * Math.sin(t * 38 + i * 9);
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
  const prepared = assets.digits.map((layer, i) => preparePowerDigit(layer, i));

  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);
  if (assets.wire) {
    ctx.drawImage(assets.wire.img, assets.wire.x, assets.wire.y);
  }
  // energy pulse: arrives at ~1.7s, then hands over to the first digit
  if (config.wire && t > 0.6 && t < 2.2) {
    drawEnergyFlow(ctx, config.wire, t, seed, { start: 0.6, end: 1.7 });
  }

  const lights = prepared.map((_, i) => digitLight(t, i));

  // unlit structure
  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i];
    const a = 0.5 * (1 - lights[i]);
    if (a > 0.02) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.drawImage(p.unlit, p.layer.x, p.layer.y);
      ctx.restore();
    }
  }

  // soft golden reflections share the same brightness progress
  ctx.save();
  for (let i = 0; i < prepared.length; i++) {
    const k = lights[i];
    if (k <= 0.01) continue;
    const p = prepared[i];
    ctx.globalAlpha = 0.5 * k;
    ctx.drawImage(p.reflection, p.layer.x - 12, p.reflAnchorY - 14);
  }
  ctx.restore();

  // lit digits: bulbs progress along the digit, then glow + halo
  for (let i = 0; i < prepared.length; i++) {
    const k = lights[i];
    if (k <= 0.004) continue;
    const p = prepared[i];
    const cx = p.layer.x + p.layer.img.width / 2;
    const cy = p.layer.y + p.layer.img.height / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, cx, cy, Math.max(p.layer.img.width, p.layer.img.height) * 0.8, k * 0.8);
    ctx.restore();
    drawReveal(ctx, p.assembly, k, 0, 0, 1);
  }

  const fwAlpha = seg(t, 4.2, 4.6) * (1 - seg(t, 6.4, 7.6));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x31, 7, 0.3 + 0.25 * fwAlpha, POSTER_DURATION);
    drawFireworks(ctx, t, 4.2, 6.8, region, seed, clamp01(fwAlpha) * 0.65);
  }
  drawConfetti(ctx, t, seed, 9, 0.26 + 0.2 * fwAlpha, POSTER_DURATION);
}

/* ------------------------------------------------------------------ */
/* cloud — wind from the fan gathers clouds into the 2027              */
/* ------------------------------------------------------------------ */

function renderCloud(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);

  // airflow out of the fan outlet, drawn above the background
  if (config.fanOutlet && config.windRegion) {
    const windEnv = seg(t, 0.6, 1.2) * (1 - seg(t, 2.9, 3.6));
    if (windEnv > 0.01) {
      drawWindStreaks(ctx, t, config.fanOutlet, config.windRegion, windEnv, seed);
    }
  }
  // thin ambient wisps keep the sky alive
  if (config.cloudRegion) {
    drawCloudWisps(ctx, t, config.cloudRegion, seed, POSTER_DURATION);
  }

  const reset = seg(t, RESET_START, RESET_END);
  const prepared = assets.digits.map((layer, i) => ({
    d: prepareAssembly(layer, hashSeed(seed, 'cloud', i), 1, 0, 0.6),
    i,
  }));

  for (const { d, i } of prepared) {
    const formStart = 1.5 + i * 0.55;
    const form = easeOutCubic(seg(t, formStart, formStart + 1.4));
    // whole-digit drift: slight approach from the left while forming,
    // gentle sway in hold (period matches the 8s loop)
    let xOff = (1 - form) * -110 + Math.sin((t / POSTER_DURATION) * Math.PI * 2 + i * 1.4) * 2.5;
    const yOff = Math.cos((t / POSTER_DURATION) * Math.PI * 2 + i * 1.9) * 1.8;
    let p = form;
    // scattered wisps also fade in from zero → loop closes at t=0
    let alpha = 0.12 * seg(t, 0, 0.6) + 0.88 * form;
    if (reset > 0) {
      // wind keeps pushing right: loosen and drift away
      const k = easeInOutCubic(reset);
      p = form * (1 - k);
      xOff += k * 170;
      alpha *= 1 - k;
    }
    drawReveal(ctx, d, p, xOff, yOff, alpha);
  }

  const fwAlpha = seg(t, 4.2, 4.6) * (1 - seg(t, 6.4, 7.6));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x55, 6, 0.28 + 0.22 * fwAlpha, POSTER_DURATION);
    drawFireworks(ctx, t, 4.2, 6.8, region, seed, clamp01(fwAlpha) * 0.5);
  }
  drawConfetti(ctx, t, seed, 9, 0.24 + 0.18 * fwAlpha, POSTER_DURATION);
}

/* ------------------------------------------------------------------ */
/* steam — heat rises from the bowl and gathers into the 2027          */
/* ------------------------------------------------------------------ */

function renderSteam(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);

  // continuous heat wisps from the bowl mouth, linked to the source
  if (config.steamRegion && config.steamSource && t < 6.9) {
    drawSteamWisps(ctx, t, config.steamRegion, config.steamSource, seed, POSTER_DURATION);
  }

  const reset = seg(t, RESET_START, RESET_END);
  const prepared = assets.digits.map((layer, i) => ({
    d: prepareAssembly(layer, hashSeed(seed, 'steam', i), 0, -1, 0.6),
    i,
  }));

  for (const { d, i } of prepared) {
    const formStart = 1.6 + i * 0.5;
    const form = easeOutCubic(seg(t, formStart, formStart + 1.5));
    // wisps rise into the strokes; steam never slides in as a card
    let yOff = (1 - form) * 70 + Math.sin((t / POSTER_DURATION) * Math.PI * 2 + i * 1.2) * 2.2;
    const xOff = Math.cos((t / POSTER_DURATION) * Math.PI * 2 + i * 1.7) * 1.6;
    let p = form;
    // ambient steam also fades in from zero → loop closes at t=0
    let alpha = 0.12 * seg(t, 0, 0.6) + 0.88 * form;
    if (reset > 0) {
      // keeps rising and disperses upward — never sinks back to the bowl
      const k = easeInOutCubic(reset);
      p = form * (1 - k);
      yOff -= k * 150;
      alpha *= 1 - k;
    }
    drawReveal(ctx, d, p, xOff, yOff, alpha);
  }

  const fwAlpha = seg(t, 4.2, 4.6) * (1 - seg(t, 6.4, 7.6));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x66, 5, 0.26 + 0.2 * fwAlpha, POSTER_DURATION);
  }
  drawConfetti(ctx, t, seed, 5, 0.2 + 0.15 * fwAlpha, POSTER_DURATION);
}

/* ------------------------------------------------------------------ */
/* beam — unified light mask drives veil, beam, floor and dust         */
/* ------------------------------------------------------------------ */

let veilCache: { canvas: HTMLCanvasElement } | null = null;
const VEIL_SCALE = 0.5;

function getVeil(): HTMLCanvasElement {
  if (veilCache) return veilCache.canvas;
  const c = document.createElement('canvas');
  c.width = Math.round(POSTER_W * VEIL_SCALE);
  c.height = Math.round(POSTER_H * VEIL_SCALE);
  const ctx = c.getContext('2d')!;
  const s = VEIL_SCALE;
  const edge = ctx.createLinearGradient(560 * s, 0, 690 * s, 0);
  edge.addColorStop(0, 'rgba(8,12,34,0)');
  edge.addColorStop(1, 'rgba(8,12,34,1)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#080c22';
  ctx.fillRect(690 * s, 0, c.width - 690 * s, c.height);
  veilCache = { canvas: c };
  return c;
}

/** Reusable work canvas for the per-frame veil cut. */
let veilWork: HTMLCanvasElement | null = null;

function renderBeam(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  const beam = config.beam!;
  const s = VEIL_SCALE;
  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);

  // single light envelope: extend 0.7–4.0s, retract 6.6–8s
  const reach = easeInOutCubic(seg(t, 0.7, 4.0)) * (1 - easeInOutCubic(seg(t, RESET_START, RESET_END)));

  // darkness veil cut by the light envelope (half-res, cached)
  if (!veilWork) {
    veilWork = document.createElement('canvas');
    veilWork.width = Math.round(POSTER_W * s);
    veilWork.height = Math.round(POSTER_H * s);
  }
  const vctx = veilWork.getContext('2d')!;
  vctx.clearRect(0, 0, veilWork.width, veilWork.height);
  vctx.drawImage(getVeil(), 0, 0);
  if (reach > 0.01) {
    const len = beam.length * reach;
    const cutLen = len * 1.22;
    const src = { x: beam.source.x * s, y: beam.source.y * s };
    const tip = {
      x: src.x + Math.cos(beam.direction) * cutLen * s,
      y: src.y + Math.sin(beam.direction) * cutLen * s,
    };
    vctx.save();
    vctx.globalCompositeOperation = 'destination-out';
    vctx.filter = `blur(${Math.max(3, 12 * s)}px)`;
    const a0 = beam.direction - beam.angle / 2;
    const a1 = beam.direction + beam.angle / 2;
    const grad = vctx.createLinearGradient(src.x, src.y, tip.x, tip.y);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.96, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    vctx.fillStyle = grad;
    vctx.beginPath();
    vctx.moveTo(src.x, src.y);
    vctx.lineTo(src.x + Math.cos(a0) * cutLen * s, src.y + Math.sin(a0) * cutLen * s);
    vctx.lineTo(src.x + Math.cos(a1) * cutLen * s, src.y + Math.sin(a1) * cutLen * s);
    vctx.closePath();
    vctx.fill();
    vctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.drawImage(veilWork, 0, 0, POSTER_W, POSTER_H);
  ctx.restore();

  // visible beam, floor pool, dust and LED flare share the same envelope
  if (reach > 0.02) {
    const len = beam.length * reach;
    const tipX = beam.source.x + Math.cos(beam.direction) * len;
    const tipY = beam.source.y + Math.sin(beam.direction) * len;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const layers = [
      { scale: 1.02, alpha: 0.1 },
      { scale: 0.62, alpha: 0.16 },
      { scale: 0.3, alpha: 0.2 },
    ];
    for (const layer of layers) {
      const g = ctx.createLinearGradient(beam.source.x, beam.source.y, tipX, tipY);
      g.addColorStop(0, `rgba(255,233,176,${layer.alpha})`);
      g.addColorStop(1, 'rgba(255,233,176,0)');
      ctx.fillStyle = g;
      const half = (beam.angle * layer.scale) / 2;
      const la0 = beam.direction - half;
      const la1 = beam.direction + half;
      ctx.beginPath();
      ctx.moveTo(beam.source.x, beam.source.y);
      ctx.lineTo(beam.source.x + Math.cos(la0) * len, beam.source.y + Math.sin(la0) * len);
      ctx.lineTo(beam.source.x + Math.cos(la1) * len, beam.source.y + Math.sin(la1) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    drawBeamDust(ctx, t, { ...beam, length: len }, seed);

    const soft = softCircleSprite(64);
    const star = starSprite(48);
    const pulse = 1 + 0.06 * Math.sin(t * 7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let size = 56 * pulse * reach;
    ctx.globalAlpha = 0.45 * reach;
    ctx.drawImage(soft, beam.source.x - size / 2, beam.source.y - size / 2, size, size);
    size = 20 * pulse * reach;
    ctx.globalAlpha = 0.85 * reach;
    ctx.drawImage(star, beam.source.x - size, beam.source.y - size, size * 2, size * 2);
    ctx.restore();
  }

  const pool = seg(t, 3.0, 4.2) * (1 - seg(t, RESET_START, RESET_END));
  if (pool > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(1150, 830, 0, 1150, 830, 420);
    g.addColorStop(0, `rgba(255,210,130,${0.11 * pool})`);
    g.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(700, 560, 1100, 520);
    ctx.restore();
  }

  const fwAlpha = seg(t, 4.2, 4.6) * (1 - seg(t, 6.4, 7.6));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x77, 6, 0.28 + 0.2 * fwAlpha, POSTER_DURATION);
  }
  drawConfetti(ctx, t, seed, 7, 0.24 + 0.16 * fwAlpha, POSTER_DURATION);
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
    case 'cloud':
      renderCloud(ctx, t, config, assets);
      break;
    case 'steam':
      renderSteam(ctx, t, config, assets);
      break;
  }
  ctx.restore();
}
