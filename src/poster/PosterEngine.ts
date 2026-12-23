import type { PosterAssets, PosterConfig } from './types';
import { POSTER_W, POSTER_H } from './types';
import {
  drawEnergyFlow,
  drawDigitBrighten,
  drawReflectionSync,
  drawBeamDust,
  drawMetallicBreathing,
  drawCloudWisps,
  drawSteamWisps,
} from './posterEffects';
import { drawFireworks, drawTwinklingStars } from '../renderer/effects/Fireworks';
import { drawConfetti } from '../renderer/effects/Confetti';
import { drawWindStreaks } from '../renderer/effects/Wind';
import { seg, clamp01 } from '../renderer/Timeline';
import { hashSeed } from '../utils/prng';

export { POSTER_W, POSTER_H };
export const POSTER_DURATION = 6;

/**
 * Deterministic poster frame render — original poster untouched,
 * restrained local overlay effects on top. Same code path drives
 * preview, GIF and MP4 export.
 */
export function renderPosterFrame(
  ctx: CanvasRenderingContext2D,
  t: number,
  config: PosterConfig,
  assets: PosterAssets,
): void {
  const seed = hashSeed(config.id);
  ctx.save();
  ctx.clearRect(0, 0, POSTER_W, POSTER_H);
  // base poster (source is 1920×1081 — the bottom 1px row is cropped)
  ctx.drawImage(assets.poster, 0, 0, POSTER_W, POSTER_H + 1);

  // gentle star twinkle in the sky regions (always subtle)
  for (const region of config.skyRegions) {
    drawTwinklingStars(ctx, t, region, seed ^ 0x31, 8, 0.4);
  }

  switch (config.effect) {
    case 'power': {
      if (config.wire) drawEnergyFlow(ctx, config.wire, t, seed);
      const avg = config.digits ? drawDigitBrighten(ctx, config.digits, t) : 0;
      if (config.reflection) drawReflectionSync(ctx, config.reflection, avg);
      // restrained celebration fireworks
      const fwAlpha = seg(t, 3.0, 3.4) * (1 - seg(t, 5.4, 5.9));
      for (const region of config.skyRegions) {
        drawFireworks(ctx, t, 3.0, 5.5, region, seed, clamp01(fwAlpha) * 0.7);
      }
      drawConfetti(ctx, t, seed, 10, 0.3 + 0.3 * fwAlpha);
      break;
    }
    case 'beam': {
      if (config.beam) drawBeamDust(ctx, t, config.beam, seed);
      if (config.digits) drawMetallicBreathing(ctx, config.digits, t);
      if (config.reflection) drawReflectionSync(ctx, config.reflection, 0.25 + 0.2 * Math.sin((t / 6) * Math.PI * 2));
      const fwAlpha = 0.25 + 0.15 * Math.sin((t / 6) * Math.PI * 2 + 1);
      for (const region of config.skyRegions) {
        drawFireworks(ctx, t, 1.0, 5.8, region, seed, clamp01(fwAlpha) * 0.4);
      }
      drawConfetti(ctx, t, seed, 8, 0.28);
      break;
    }
    case 'cloud': {
      // airflow from the fan across the cloud 2027
      if (config.fanOutlet && config.windRegion) {
        drawWindStreaks(ctx, t, config.fanOutlet, config.windRegion, 0.5 + 0.2 * Math.sin((t / 6) * Math.PI * 2), seed);
      }
      if (config.cloudRegion) drawCloudWisps(ctx, t, config.cloudRegion, seed);
      const fwAlpha = 0.3 + 0.15 * Math.sin((t / 6) * Math.PI * 2 + 2);
      for (const region of config.skyRegions) {
        drawFireworks(ctx, t, 1.0, 5.8, region, seed, clamp01(fwAlpha) * 0.45);
      }
      drawConfetti(ctx, t, seed, 10, 0.3);
      break;
    }
    case 'steam': {
      if (config.steamRegion && config.steamSource) {
        drawSteamWisps(ctx, t, config.steamRegion, config.steamSource, seed);
      }
      const fwAlpha = 0.28 + 0.14 * Math.sin((t / 6) * Math.PI * 2 + 2.4);
      for (const region of config.skyRegions) {
        drawFireworks(ctx, t, 1.0, 5.8, region, seed, clamp01(fwAlpha) * 0.4);
      }
      drawConfetti(ctx, t, seed, 6, 0.22);
      break;
    }
  }
  ctx.restore();
}
