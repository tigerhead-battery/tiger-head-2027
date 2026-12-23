import type { SceneModule, SceneRenderArgs, SceneResources } from './types';
import { paintBackground, FLOOR_Y } from '../backgrounds';
import { buildGoldenDigits, buildGoldReflection, drawGoldenDigits, type GoldDigit } from '../effects/GoldenDigits';
import {
  buildBeamMask,
  drawDarknessWithBeam,
  drawVolumetricBeam,
  drawLedFlare,
} from '../effects/LightBeam';
import { drawTwinklingStars } from '../effects/Fireworks';
import { drawConfetti } from '../effects/Confetti';
import { drawProductWithPlatform, drawMascot, drawBranding } from '../layers';
import { seg, easeOutCubic, clamp01 } from '../Timeline';
import { hashSeed } from '../../utils/prng';
import { tintMask } from '../numbers';
import { DESIGN_W, DESIGN_H } from '../layers';
import type { Rect } from '../../types';

/** Engine C — clip light beam reveals the hidden golden 2027 on the gala stage. */
export const LightScene: SceneModule = {
  stillTime: 4.8,

  prepare(product, res: SceneResources): void {
    res.gold = buildGoldenDigits(res.numbers);
    const bounds = digitBounds(res.gold);
    res.goldReflection = buildGoldReflection(res.gold, bounds);
    if (product.light) {
      res.beam = buildBeamMask(product.light, DESIGN_W, DESIGN_H);
    }
  },

  render({ ctx, t, product, assets, res }: SceneRenderArgs): void {
    const gold = res.gold!;
    const beam = res.beam!;
    const reflection = res.goldReflection!;
    const cfg = product.light!;
    const seed = hashSeed(product.id);
    const bounds = res.numbers.bounds;

    // gala stage
    ctx.drawImage(paintBackground('cabin'), 0, 0);

    // faint hidden silhouette of the numerals
    const silhouette = seg(t, 0, 0.6) * 0.3 * (1 - seg(t, 2.2, 3.2) * 0.5);
    if (silhouette > 0) {
      ctx.save();
      ctx.globalAlpha = silhouette;
      for (const d of res.numbers.digits) {
        ctx.drawImage(tintMask(d.canvas, '#8a7a52'), d.rect.x, d.rect.y);
      }
      ctx.restore();
    }

    // beam reach and per-digit illumination following the beam front
    const reach = easeOutCubic(seg(t, 1.5, 3.0)) * (1 - easeOutCubic(seg(t, 5.55, 5.95)));
    const frontX = cfg.source.x + Math.cos(cfg.direction) * cfg.beamLength * reach;
    const fadeAll = 1 - seg(t, 5.5, 5.95);
    const alphas = gold.map((d) => clamp01((frontX - (d.rect.x - 40)) / 160) * fadeAll);

    // warm pool of light on the floor
    const pool = reach * fadeAll;
    if (pool > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(720, FLOOR_Y + 30, 0, 720, FLOOR_Y + 30, 320);
      g.addColorStop(0, `rgba(255,220,150,${0.2 * pool})`);
      g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g;
      ctx.fillRect(400, FLOOR_Y - 120, 640, 400);
      ctx.restore();
    }

    // product (skipped when the mascot already holds it)
    if (!product.hideProduct) {
      drawProductWithPlatform(ctx, assets.product, product.placement, product.platform !== false);
    }

    // darkness overlay cut by the beam (loop-safe)
    const adaptDown = seg(t, 3.0, 3.9);
    const restore = seg(t, 5.55, 5.95);
    const darkness = Math.min(0.86, 0.86 - 0.24 * adaptDown + 0.24 * restore * adaptDown);
    drawDarknessWithBeam(ctx, beam, reach, darkness, DESIGN_W, DESIGN_H);

    // illuminated golden numerals revealed by the beam (drawn above the dark veil)
    drawGoldenDigits(ctx, gold, alphas, {
      canvas: reflection.canvas,
      pad: reflection.pad,
      y: bounds.y + bounds.height + 14,
      alpha: 0.35,
    });

    // volumetric beam + LED flare
    drawVolumetricBeam(ctx, cfg, reach, t);
    const ledOn = seg(t, 1.0, 1.35) * fadeAll;
    drawLedFlare(ctx, cfg.source.x, cfg.source.y, ledOn, t, cfg.color);

    // mascot above the darkness
    drawMascot(ctx, assets.mascot, product.mascot, t);

    // twinkling stars + confetti when lit
    const starAlpha = seg(t, 3.8, 4.1) * (1 - seg(t, 5.5, 5.9));
    drawTwinklingStars(
      ctx,
      t,
      { x: bounds.x - 40, y: bounds.y - 90, width: bounds.width + 80, height: bounds.height + 60 },
      seed,
      16,
      starAlpha * 0.75,
    );
    drawConfetti(ctx, t, seed, 14, 0.3 + 0.4 * seg(t, 3.6, 4.2) * (1 - seg(t, 5.6, 6.0)));

    drawBranding(ctx, assets);
  },
};

function digitBounds(digits: GoldDigit[]): Rect {
  const minX = Math.min(...digits.map((d) => d.rect.x));
  const minY = Math.min(...digits.map((d) => d.rect.y));
  const maxX = Math.max(...digits.map((d) => d.rect.x + d.rect.width));
  const maxY = Math.max(...digits.map((d) => d.rect.y + d.rect.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
