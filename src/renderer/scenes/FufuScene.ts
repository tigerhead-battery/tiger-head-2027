import type { SceneModule, SceneRenderArgs, SceneResources } from './types';
import { paintBackground } from '../backgrounds';
import { buildGoldenDigits, drawGoldenDigits } from '../effects/GoldenDigits';
import { buildSteamField, drawSteam } from '../effects/Steam';
import { drawTwinklingStars, drawFireworks } from '../effects/Fireworks';
import { drawConfetti } from '../effects/Confetti';
import { drawProduct, drawMascot, drawBranding, drawShadow } from '../layers';
import { seg, clamp01 } from '../Timeline';
import { hashSeed } from '../../utils/prng';

/** Engine D — steam rises from fresh fufu and forms the golden 2027. */
export const FufuScene: SceneModule = {
  stillTime: 4.8,

  prepare(product, res: SceneResources): void {
    res.gold = buildGoldenDigits(res.numbers);
    const origin = product.steam?.origin ?? product.effectOrigin;
    const width = product.steam?.width ?? 200;
    res.steam = buildSteamField(origin, width, res.numbers.samples, hashSeed(product.id));
  },

  render({ ctx, t, product, assets, res }: SceneRenderArgs): void {
    const gold = res.gold!;
    const steam = res.steam!;
    const seed = hashSeed(product.id);
    const origin = product.steam?.origin ?? product.effectOrigin;

    // warm night kitchen with wooden table + kente mat
    ctx.drawImage(paintBackground('kitchen'), 0, 0);

    // fufu machine (sits directly on the table)
    if (!product.hideProduct) {
      drawProduct(ctx, assets.product, product.placement, 0.4);
    }

    // bowl of fufu with stew (official prop image)
    if (assets.prop) {
      const bw = 360;
      const bh = (bw * (assets.prop.naturalHeight || assets.prop.height)) / (assets.prop.naturalWidth || assets.prop.width);
      drawShadow(ctx, origin.x, 798, bw * 0.48, 16, 0.35);
      ctx.drawImage(assets.prop, origin.x - bw / 2, 795 - bh, bw, bh);
    }

    // steam digits
    const visibility = (1 - seg(t, 5.5, 5.95)) * seg(t, 0.7, 0.9);
    drawSteam(ctx, steam, {
      t,
      emitStart: 0.8,
      attractStart: 2.0,
      attractEnd: 3.5,
      visibility,
      // steam thickens then thins to reveal the golden numerals
      convergeAlpha: 0.85 - 0.55 * seg(t, 3.8, 4.3),
    });

    // golden transformation 3.5-4.0s
    const goldK = seg(t, 3.5, 4.0) * (1 - seg(t, 5.55, 5.95));
    const goldAlphas = gold.map((_, i) => clamp01(goldK * (1.02 + i * 0.03)));
    drawGoldenDigits(ctx, gold, goldAlphas);

    // mascot (left)
    drawMascot(ctx, assets.mascot, product.mascot, t);

    // celebration
    const bounds = res.numbers.bounds;
    const sparkAlpha = seg(t, 3.8, 4.1) * (1 - seg(t, 5.5, 5.9));
    drawTwinklingStars(
      ctx,
      t,
      { x: bounds.x - 50, y: bounds.y - 70, width: bounds.width + 100, height: bounds.height + 110 },
      seed,
      16,
      sparkAlpha * 0.7,
    );
    drawFireworks(ctx, t, 3.6, 5.4, { x: 60, y: 40, width: 420, height: 260 }, seed, clamp01(sparkAlpha));
    drawConfetti(ctx, t, seed, 12, 0.3 + 0.35 * seg(t, 3.6, 4.2) * (1 - seg(t, 5.6, 6.0)));

    drawBranding(ctx, assets);
  },
};
