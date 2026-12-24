import { drawBulbs } from './marquee';
import { drawFanWeather } from './fanWeather';
import type { PosterAssets, PosterConfig } from './types';
import { POSTER_W, POSTER_H } from './types';
import { drawEnergyFlow, drawBeamDust } from './posterEffects';
import { drawTwinklingStars } from '../renderer/effects/Fireworks';
import { drawConfetti } from '../renderer/effects/Confetti';
import { drawFxOnce } from './fxSprites';
import { drawFufu } from './fufu';
import { seg, easeInOutCubic } from '../renderer/Timeline';
import { hashSeed } from '../utils/prng';
import { softCircleSprite, starSprite } from '../renderer/effects/Particles';

import { DESIGN_DURATION as POSTER_DURATION, designTime } from './posterTiming';

export { POSTER_W, POSTER_H };
export { PLAYBACK_DURATION as POSTER_DURATION } from './posterTiming';

const RESET_START = 7.65;
const RESET_END = 7.97;

/* ------------------------------------------------------------------ */
function renderPower(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);
  drawBulbs(ctx, config.id, t);
  if (config.wire && t > 0.6 && t < 2.2) {
    drawEnergyFlow(ctx, config.wire, t, seed, { start: 0.6, end: 1.7 });
  }

  const fwAlpha = seg(t, 4.85, 5.25) * (1 - seg(t, 6.4, 7.6));
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x31, 7, 0.3 + 0.25 * fwAlpha, POSTER_DURATION);
  }
  // real fireworks clips at two staggered sky positions
  const fwA = assets.fx['fireworks-a'];
  const fwB = assets.fx['fireworks-b'];
  if (fwA && config.skyRegions[0]) {
    const r = config.skyRegions[0];
    drawFxOnce(ctx, fwA, t, 4.85, r.x, r.y - 10, r.width, r.width * 0.56, fwAlpha * 0.9, 'lighter');
  }
  if (fwB && config.skyRegions[1]) {
    const r = config.skyRegions[1];
    drawFxOnce(ctx, fwB, t, 5.55, r.x, r.y - 8, r.width, r.width * 0.56, fwAlpha * 0.8, 'lighter');
  }
  drawConfetti(ctx, t, seed, 9, 0.26 + 0.2 * fwAlpha, POSTER_DURATION);
}

/* ------------------------------------------------------------------ */
/* cloud — fog bank covers the digits, wind blows it away to reveal them */
/* ------------------------------------------------------------------ */

function renderCloud(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  ctx.drawImage(assets.bg, 0, 0, POSTER_W, POSTER_H + 1);
  drawFanWeather(ctx, assets.bg, t);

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
  drawFufu(ctx, t, assets);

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
  seconds: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const t = designTime(seconds);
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
