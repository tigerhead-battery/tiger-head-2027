import type { SceneModule, SceneRenderArgs, SceneResources } from './types';
import { paintBackground } from '../backgrounds';
import { buildGoldenDigits, buildGoldReflection, drawGoldenDigits, type GoldDigit } from '../effects/GoldenDigits';
import { buildCloudField, drawCloudDigits } from '../effects/Clouds';
import { drawWindStreaks, drawWindPetals } from '../effects/Wind';
import { drawTwinklingStars } from '../effects/Fireworks';
import { drawConfetti } from '../effects/Confetti';
import { drawProductWithPlatform, drawMascot, drawBranding } from '../layers';
import { seg, clamp01 } from '../Timeline';
import { hashSeed } from '../../utils/prng';
import { starSprite } from '../effects/Particles';
import type { Rect } from '../../types';

/** Engine B — fan blows the cloud 2027 away to reveal golden numerals (gala night). */
export const FanScene: SceneModule = {
  stillTime: 4.8,

  prepare(product, res: SceneResources): void {
    res.gold = buildGoldenDigits(res.numbers);
    res.clouds = buildCloudField(res.numbers, hashSeed(product.id));
    const bounds = digitBounds(res.gold);
    res.goldReflection = buildGoldReflection(res.gold, bounds);
  },

  render({ ctx, t, product, assets, res }: SceneRenderArgs): void {
    const gold = res.gold!;
    const clouds = res.clouds!;
    const reflection = res.goldReflection!;
    const seed = hashSeed(product.id);
    const bounds = res.numbers.bounds;

    // gala night sky with horizon clouds
    ctx.drawImage(paintBackground('meadow'), 0, 0);
    drawTwinklingStars(ctx, t, { x: 0, y: 0, width: 1080, height: 420 }, seed, 20, 0.45);

    // golden 2027 revealed as clouds erode
    const reform = seg(t, 5.5, 5.98);
    const erosion = seg(t, 1.5, 3.5) * (1 - reform);
    const goldBase = clamp01(erosion * 1.2);
    const goldPulse = goldBase >= 1 ? 0.05 * Math.sin(t * 2.4) : 0;
    const alphas = gold.map((_, i) =>
      clamp01(goldBase * (1.05 + i * 0.02) + goldPulse) * (1 - reform * 0.15),
    );
    drawGoldenDigits(ctx, gold, alphas, {
      canvas: reflection.canvas,
      pad: reflection.pad,
      y: bounds.y + bounds.height + 14,
      alpha: 0.35,
    });

    // reveal shimmer along the erosion front
    if (erosion > 0.02 && erosion < 0.98) {
      const frontX = bounds.x + bounds.width * erosion;
      const star = starSprite(48);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const y = bounds.y + (bounds.height * (i + 0.5)) / 6;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i * 2.1));
        ctx.globalAlpha = 0.5 * tw * Math.sin(Math.min(1, erosion) * Math.PI);
        const s = 14 + 10 * tw;
        ctx.drawImage(star, frontX - s / 2, y - s / 2, s, s);
      }
      ctx.restore();
    }

    // cloud 2027
    drawCloudDigits(ctx, clouds, t, erosion);

    // product (fan) — image static; motion via airflow
    if (!product.hideProduct) {
      drawProductWithPlatform(ctx, assets.product, product.placement, product.platform !== false);
    }

    // airflow streaks
    const windEnv = seg(t, 0.8, 1.4) * (1 - seg(t, 3.6, 4.1));
    const outlet = product.fan?.outlet ?? product.effectOrigin;
    drawWindStreaks(ctx, t, outlet, bounds, windEnv, seed);
    drawWindPetals(
      ctx,
      t,
      { x: outlet.x, y: 240, width: 1080 - outlet.x, height: 520 },
      clamp01(windEnv + seg(t, 4.0, 4.3) * 0.6),
      seed,
    );

    // mascot (left)
    drawMascot(ctx, assets.mascot, product.mascot, t);

    // celebration
    const sparkAlpha = seg(t, 3.6, 3.9) * (1 - seg(t, 5.5, 5.9));
    drawTwinklingStars(
      ctx,
      t,
      { x: bounds.x - 60, y: bounds.y - 80, width: bounds.width + 120, height: bounds.height + 120 },
      seed ^ 0x55,
      18,
      sparkAlpha * 0.8,
    );
    drawConfetti(ctx, t, seed, 14, 0.3 + 0.4 * seg(t, 3.4, 4.2) * (1 - seg(t, 5.6, 6.0)));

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
