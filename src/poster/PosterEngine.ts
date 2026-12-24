import type { DigitLayer, PosterAssets, PosterConfig } from './types';
import { POSTER_W, POSTER_H } from './types';
import { drawEnergyFlow, drawBeamDust, drawCloudWisps, drawSteamWisps } from './posterEffects';
import { drawFireworks, drawTwinklingStars } from '../renderer/effects/Fireworks';
import { drawConfetti } from '../renderer/effects/Confetti';
import { drawWindStreaks } from '../renderer/effects/Wind';
import { drawFxOnce, drawFxLoop } from './fxSprites';
import { fxLumaCanvas, type FxSprite } from './fxSprites';
import { seg, clamp01, easeOutCubic, easeInOutCubic } from '../renderer/Timeline';
import { hashSeed, mulberry32 } from '../utils/prng';
import { softCircleSprite, starSprite, cloudPuffSprites } from '../renderer/effects/Particles';

export { POSTER_W, POSTER_H };
/** 8-second loop: 0–0.6 setup · 0.6–1.5 activate · 1.5–4.2 form · 4.2–7.7 hold · 7.7–8 quick soft out */
export const POSTER_DURATION = 8;

const RESET_START = 7.65;
const RESET_END = 7.97;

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

interface SteamDigit extends AssemblyDigit {
  density?: Float32Array;
}

/** Assembly digit with real-smoke density sampled from a sprite tile. */
function prepareSteamDigit(
  layer: DigitLayer,
  seed: number,
  fx: FxSprite | undefined,
  index: number,
): SteamDigit {
  const d = prepareAssembly(layer, seed, 0, -1, 0.6) as SteamDigit;
  if (d.density === undefined && fx) {
    const tileIndex = Math.floor(
      mulberry32(hashSeed(seed, 'tile', index))() * fx.meta.frameCount,
    );
    const tile = fxLumaCanvas(fx, tileIndex);
    const w = d.imageData.width;
    const h = d.imageData.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cc = c.getContext('2d')!;
    cc.drawImage(tile, 0, 0, w, h);
    const data = cc.getImageData(0, 0, w, h).data;
    const dens = new Float32Array(w * h);
    for (let p = 0; p < dens.length; p++) dens[p] = data[p * 4] / 255;
    d.density = dens;
  }
  return d;
}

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
  t = 0,
): void {
  if (alpha <= 0.01) return;
  const { base, threshold, imageData } = d;
  const out = imageData.data;
  const sharp = 16;
  const p = progress;
  const dens = (d as SteamDigit).density;
  const w = imageData.width;
  const h = imageData.height;
  const off = dens ? Math.floor((t / POSTER_DURATION) * h) % h : 0;
  // density influence fades after formation → restore original texture
  const mixW = 0.55 * (1 - seg(t, 4.8, 5.5));
  for (let y = 0; y < h; y++) {
    const drow = dens ? ((y - off + h) % h) * w : 0;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      const rel = (p - threshold[i]) * sharp;
      let k = rel <= 0 ? 0 : rel >= 1 ? 1 : rel;
      if (dens && k > 0 && mixW > 0.001) {
        k *= 1 - mixW + mixW * dens[drow + x];
      }
      const o = i * 4;
      out[o] = base[o];
      out[o + 1] = base[o + 1];
      out[o + 2] = base[o + 2];
      out[o + 3] = base[o + 3] * k;
    }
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
  ctx.fillStyle = '#465272';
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
  dimBody: HTMLCanvasElement;
  bulbs: HTMLCanvasElement;
  bulbsAssembly: AssemblyDigit;
  assembly: AssemblyDigit;
  reflection: HTMLCanvasElement;
  reflAnchorY: number;
}

const powerCache = new WeakMap<DigitLayer, PowerDigit>();

/** Split a marquee digit into its physical frame (kept hue, unlit) and bulbs. */
function splitBulbs(img: HTMLImageElement): { dimBody: HTMLCanvasElement; bulbs: HTMLCanvasElement } {
  const w = img.width;
  const h = img.height;
  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sctx = src.getContext('2d')!;
  sctx.drawImage(img, 0, 0);
  const data = sctx.getImageData(0, 0, w, h);
  const px = data.data;

  const dim = document.createElement('canvas');
  dim.width = w;
  dim.height = h;
  const dctx = dim.getContext('2d')!;
  const dimData = dctx.createImageData(w, h);

  const bulbs = document.createElement('canvas');
  bulbs.width = w;
  bulbs.height = h;
  const bctx = bulbs.getContext('2d')!;
  const bulbData = bctx.createImageData(w, h);

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    const a = px[i + 3];
    const isBulb = a > 70 && Math.min(r, g, b) > 158;
    if (isBulb) {
      // bulbs keep their original warm glass pixels
      bulbData.data[i] = r;
      bulbData.data[i + 1] = g;
      bulbData.data[i + 2] = b;
      bulbData.data[i + 3] = a;
      // frame gets a dark unlit glass dot in their place (kept hue)
      dimData.data[i] = 46;
      dimData.data[i + 1] = 30;
      dimData.data[i + 2] = 24;
      dimData.data[i + 3] = a;
    } else {
      // physical frame: dark maroon tube / bronze edge — hue preserved
      dimData.data[i] = Math.round(r * 0.42 + 8);
      dimData.data[i + 1] = Math.round(g * 0.36 + 6);
      dimData.data[i + 2] = Math.round(b * 0.36 + 6);
      dimData.data[i + 3] = a;
    }
  }
  dctx.putImageData(dimData, 0, 0);
  bctx.putImageData(bulbData, 0, 0);
  return { dimBody: dim, bulbs };
}

function canvasToImage(c: HTMLCanvasElement): HTMLImageElement {
  const img = new Image();
  img.src = c.toDataURL();
  return img;
}

function preparePowerDigit(layer: DigitLayer, index: number): PowerDigit {
  let p = powerCache.get(layer);
  if (!p) {
    const { dimBody, bulbs } = splitBulbs(layer.img);
    const bulbsLayer: DigitLayer = { img: canvasToImage(bulbs), x: layer.x, y: layer.y };
    p = {
      layer,
      unlit: buildUnlit(layer.img),
      dimBody,
      bulbs,
      bulbsAssembly: prepareAssembly(bulbsLayer, hashSeed('power', 'bulbs', index), 1, 0, 1),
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
  const dim = seg(t, 7.75, RESET_END);
  let k = ramp * (1 - dim);
  // gentle warm-up breath right after ignition — smooth, never twitchy
  if (ramp > 0 && ramp < 1) {
    k *= 0.93 + 0.07 * Math.sin(t * 9 + i * 2.1);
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

  // physical lamp frame stays visible (dark maroon tubes, bronze edge)
  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i];
    const kBody = clamp01((lights[i] - 0.25) / 0.75);
    ctx.save();
    ctx.globalAlpha = 1 - kBody * 0.85;
    ctx.drawImage(p.dimBody, p.layer.x, p.layer.y);
    ctx.restore();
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
    // bulbs ignite first along the bulb path…
    drawReveal(ctx, p.bulbsAssembly, k, 0, 0, 1);
    // …then the tube/frame follows with a short lag to full original texture
    const kBody = clamp01((k - 0.25) / 0.75);
    if (kBody > 0.003) {
      drawReveal(ctx, p.assembly, kBody, 0, 0, 1);
    }
  }

  // ambient recovery (clip-light style): once every bulb is lit the whole
  // scene warms back to the original poster's richness.
  const ambient = seg(t, 4.5, 5.5) * (1 - seg(t, RESET_START, RESET_END));
  if (ambient > 0.01) {
    const bx = prepared[0].layer.x;
    const bx2 = prepared[prepared.length - 1].layer;
    const cx = (bx + bx2.x + bx2.img.width) / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, 520, 0, cx, 520, 780);
    g.addColorStop(0, `rgba(255,196,96,${0.1 * ambient})`);
    g.addColorStop(0.6, `rgba(255,170,70,${0.045 * ambient})`);
    g.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);
    ctx.restore();
  }

  const fwAlpha = seg(t, 4.2, 4.6) * (1 - seg(t, 6.4, 7.6));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x31, 7, 0.3 + 0.25 * fwAlpha, POSTER_DURATION);
  }
  // real fireworks clips at two staggered sky positions
  const fwA = assets.fx['fireworks-a'];
  const fwB = assets.fx['fireworks-b'];
  if (fwA && config.skyRegions[0]) {
    const r = config.skyRegions[0];
    drawFxOnce(ctx, fwA, t, 4.3, r.x, r.y - 10, r.width, r.width * 0.56, fwAlpha * 0.9, 'lighter');
  }
  if (fwB && config.skyRegions[1]) {
    const r = config.skyRegions[1];
    drawFxOnce(ctx, fwB, t, 5.1, r.x, r.y - 8, r.width, r.width * 0.56, fwAlpha * 0.8, 'lighter');
  }
  drawConfetti(ctx, t, seed, 9, 0.26 + 0.2 * fwAlpha, POSTER_DURATION);
}

/* ------------------------------------------------------------------ */
/* cloud — fog bank covers the digits, wind blows it away to reveal them */
/* ------------------------------------------------------------------ */

interface FogBlob {
  x: number;
  y: number;
  scale: number;
  sprite: number;
  threshold: number;
  swayPhase: number;
  swayAmp: number;
  flyAngle: number;
  flySpeed: number;
  spin: number;
  stagger: number;
}

let fogFieldCache: FogBlob[] | null = null;

function buildFogField(seed: number): FogBlob[] {
  if (fogFieldCache) return fogFieldCache;
  const rnd = mulberry32(hashSeed(seed, 'fog'));
  const blobs: FogBlob[] = [];
  // cover the digit region (x 760–1980, y 120–620) with overlapping puffs
  const cols = 9;
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = 700 + (c / (cols - 1)) * 1240 + (rnd() - 0.5) * 90;
      const y = 160 + (r / (rows - 1)) * 420 + (rnd() - 0.5) * 70;
      const xnorm = clamp01((x - 700) / 1240);
      blobs.push({
        x,
        y,
        scale: 1.6 + rnd() * 1.4,
        sprite: Math.floor(rnd() * 3),
        threshold: xnorm * 0.82 + rnd() * 0.14,
        swayPhase: rnd() * Math.PI * 2,
        swayAmp: 2 + rnd() * 3,
        flyAngle: -0.28 + rnd() * 0.5,
        flySpeed: 700 + rnd() * 620,
        spin: (rnd() - 0.5) * 1.2,
        stagger: (1 - xnorm) * 0.55,
      });
    }
  }
  // extra wisps filling gaps
  for (let i = 0; i < 12; i++) {
    const x = 780 + rnd() * 1150;
    const y = 150 + rnd() * 440;
    const xnorm = clamp01((x - 760) / 1180);
    blobs.push({
      x,
      y,
      scale: 0.8 + rnd() * 0.9,
      sprite: Math.floor(rnd() * 3),
      threshold: xnorm * 0.82 + rnd() * 0.14,
      swayPhase: rnd() * Math.PI * 2,
      swayAmp: 1.5 + rnd() * 2.5,
      flyAngle: -0.3 + rnd() * 0.55,
      flySpeed: 640 + rnd() * 560,
      spin: (rnd() - 0.5) * 1.4,
      stagger: (1 - xnorm) * 0.55,
    });
  }
  fogFieldCache = blobs;
  return blobs;
}

function drawFogBlob(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  b: FogBlob,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  rotation: number,
): void {
  if (alpha <= 0.01) return;
  const w = sprite.width * scale;
  const h = sprite.height * scale;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function renderCloud(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);
  const sprites = cloudPuffSprites();
  const blobs = buildFogField(seed);

  // fog bank: arrival (7.0–7.97 from the left) → cover → erosion (1.4–3.4)
  const erosion = easeOutCubic(seg(t, 1.4, 3.4));
  for (const b of blobs) {
    const sprite = sprites[b.sprite];
    // arrival: slide in from the left with stagger, then stay as the new cover
    const arriveK = easeOutCubic(seg(t, 6.9 + b.stagger * 0.4, 7.45 + b.stagger * 0.4));
    if (t >= 6.9) {
      const ax = b.x - (1 - arriveK) * 760;
      drawFogBlob(ctx, sprite, b, ax, b.y, b.scale, Math.max(0.15, arriveK) * 0.97, 0);
      continue;
    }
    if (erosion <= b.threshold) {
      // covered state: gentle billow
      const sx = b.x + Math.sin(t * 0.8 + b.swayPhase) * b.swayAmp;
      const sy = b.y + Math.cos(t * 0.6 + b.swayPhase * 1.3) * b.swayAmp * 0.6;
      drawFogBlob(ctx, sprite, b, sx, sy, b.scale, 0.97, 0);
    } else {
      // blown away: accelerate right + up, fade out
      const age = erosion - b.threshold;
      const k = age / 0.5;
      if (k >= 1) continue;
      const dist = b.flySpeed * age * (1 + age * 2.6);
      const x = b.x + Math.cos(b.flyAngle) * dist + k * k * 130;
      const y = b.y + Math.sin(b.flyAngle) * dist - k * k * 60;
      const alpha = (1 - k) * (1 - k) * 0.96;
      drawFogBlob(ctx, sprite, b, x, y, b.scale * (1 + k * 0.7), alpha, b.spin * k);
    }
  }

  // clean airflow lines from the fan outlet
  if (config.fanOutlet && config.windRegion) {
    const windEnv = seg(t, 0.6, 1.2) * (1 - seg(t, 2.9, 3.6));
    if (windEnv > 0.01) {
      drawWindStreaks(ctx, t, config.fanOutlet, config.windRegion, windEnv, seed);
    }
  }

  const fwAlpha = seg(t, 4.2, 4.6) * (1 - seg(t, 6.4, 7.6));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x55, 6, 0.28 + 0.22 * fwAlpha, POSTER_DURATION);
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

  const src = config.steamSource ?? { x: 900, y: 760 };
  const reset = seg(t, RESET_START, RESET_END);
  const fadeReset = 1 - reset;

  // Layer 1 — real steam rising from the hot food in the bowl
  const bowlFx = assets.fx['steam-bowl'];
  if (bowlFx) {
    const ramp = seg(t, 0, 0.9);
    const bob = Math.sin((t / POSTER_DURATION) * Math.PI * 4) * 6;
    const bw = 420;
    const bh = bw * 0.56;
    drawFxLoop(ctx, bowlFx, t, src.x - bw / 2, src.y - bh * 0.78 + bob, bw, bh, 0.5 * ramp * fadeReset, 'lighter');
  }

  // Layer 2 — transition plumes drifting up toward the digit zone
  const wispsFx = assets.fx['steam-wisps'];
  if (wispsFx) {
    const env = seg(t, 0.8, 1.6) * fadeReset;
    const drift = ((t / POSTER_DURATION) * 2 * 70) % 70;
    drawFxLoop(ctx, wispsFx, t * 0.8, src.x - 260, src.y - 430 - drift, 300, 169, 0.34 * env, 'lighter');
    // mirrored plume with a different speed and scale
    ctx.save();
    ctx.translate(src.x + 150, src.y - 520 - drift * 1.4);
    ctx.scale(-1.15, 1.15);
    drawFxLoop(ctx, wispsFx, t * 0.65, 0, 0, 260, 146, 0.26 * env, 'lighter');
    ctx.restore();
  }

  // Layer 3 — original steam digits forming with real smoke density inside
  const prepared = assets.digits.map((layer, i) => ({
    d: prepareSteamDigit(layer, hashSeed(seed, 'steam', i), wispsFx, i),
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
    drawReveal(ctx, d, p, xOff, yOff, alpha, t);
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

  // single light envelope: extend 0.7–4.0s, quick soft retract at loop end
  const reach = easeInOutCubic(seg(t, 0.7, 4.0)) * (1 - easeInOutCubic(seg(t, RESET_START, RESET_END)));

  // ambient fill light: recovers the remaining dark area once the direct
  // beam finished its main pass. Fades in 4.2–5.2s, holds, fades 6.6–7.5s
  // BEFORE the direct beam retracts.
  const ambientIn = easeInOutCubic(seg(t, 4.2, 5.2));
  const ambientOut = 1 - easeInOutCubic(seg(t, 7.55, RESET_END));
  const ambientLight = ambientIn * ambientOut;
  const veilOpacity = 0.92 * (1 - ambientLight);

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
  ctx.globalAlpha = veilOpacity;
  ctx.drawImage(veilWork, 0, 0, POSTER_W, POSTER_H);
  ctx.restore();

  // ambient recovery hole: the lit area reveals first, surroundings follow.
  // The hole grows from the digit group centre outward with a soft edge.
  if (ambientIn > 0.001 && veilOpacity > 0.01) {
    const hs = VEIL_SCALE;
    const aw = document.createElement('canvas');
    aw.width = veilWork.width;
    aw.height = veilWork.height;
    const actx = aw.getContext('2d')!;
    actx.drawImage(veilWork, 0, 0);
    const cx = 1180 * hs;
    const cy = 520 * hs;
    const radius = (240 + 1300 * ambientIn) * hs;
    actx.globalCompositeOperation = 'destination-out';
    actx.filter = `blur(${Math.max(4, 26 * hs)}px)`;
    const rg = actx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius);
    rg.addColorStop(0, `rgba(0,0,0,${0.98 * ambientLight})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    actx.fillStyle = rg;
    actx.fillRect(0, 0, aw.width, aw.height);
    ctx.save();
    ctx.globalAlpha = Math.min(1, ambientLight * 1.05);
    ctx.drawImage(aw, 0, 0, POSTER_W, POSTER_H);
    ctx.restore();
  }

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
