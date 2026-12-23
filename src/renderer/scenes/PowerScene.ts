import type { SceneModule, SceneRenderArgs, SceneResources } from './types';
import { paintBackground } from '../backgrounds';
import { buildMarqueeSet, drawMarquee } from '../effects/MarqueeDigits';
import { drawAmbientGlow } from '../effects/NeonLights';
import { drawWire, drawElectricCurrent } from '../effects/ElectricCurrent';
import { drawFireworks, drawTwinklingStars } from '../effects/Fireworks';
import { drawConfetti } from '../effects/Confetti';
import { drawProductWithPlatform, drawMascot, drawBranding } from '../layers';
import { seg, easeOutCubic, clamp01 } from '../Timeline';
import { hashSeed } from '../../utils/prng';

/**
 * Engine A — power-on animation (gala marquee style).
 * Shared by dry batteries / automotive batteries / portable power stations.
 */
export const PowerScene: SceneModule = {
  stillTime: 4.8,

  prepare(product, res: SceneResources): void {
    res.marquee = buildMarqueeSet(res.numbers, hashSeed(product.id));
  },

  render({ ctx, t, product, assets, res }: SceneRenderArgs): void {
    const marquee = res.marquee!;
    const seed = hashSeed(product.id);
    const intensity = product.effectOptions.intensity ?? 1;

    // Layer 01: gala night stage
    ctx.drawImage(paintBackground(product.scene), 0, 0);

    // Layer 03: twinkling stars
    drawTwinklingStars(ctx, t, { x: 0, y: 0, width: 1080, height: 460 }, seed, 22, 0.5);

    // Layer 05: product on the red platform
    if (!product.hideProduct) {
      drawProductWithPlatform(ctx, assets.product, product.placement, product.platform !== false);
    }

    // Layer 06: golden energy cable
    const wireAlpha = seg(t, 0.15, 0.5) * (1 - seg(t, 5.62, 5.95));
    if (product.wire) {
      drawWire(ctx, product.wire, wireAlpha);
    }

    // Layer 07-08: marquee numerals
    const fadeOut = 1 - seg(t, 5.5, 5.95);
    const lightAt = [1.8, 2.2, 2.6, 3.0];
    const intensities = marquee.digits.map((_, i) => {
      const ramp = seg(t, lightAt[i], lightAt[i] + 0.38);
      let k = easeOutCubic(ramp);
      if (ramp > 0 && ramp < 1) {
        k *= 0.75 + 0.25 * Math.sin(t * 47 + i * 13);
      }
      if (ramp >= 1) {
        k *= 0.94 + 0.06 * Math.sin(t * 2.2 + i * 1.7);
      }
      return k * fadeOut * intensity;
    });

    const avg = intensities.reduce((a, b) => a + b, 0) / intensities.length;
    drawAmbientGlow(ctx, marquee.bounds, avg * 0.8, product.effectOptions.color);

    drawMarquee(ctx, marquee, intensities, t, {
      reflectionY: marquee.bounds.y + marquee.bounds.height + 16,
      reflectionAlpha: 0.4,
    });

    // electric current pulse
    if (product.wire) {
      const progress = easeOutCubic(seg(t, 0.8, 1.78)) * (1 - seg(t, 1.78, 1.92));
      if (progress > 0.003) {
        drawElectricCurrent(ctx, product.wire, { progress, t, seed, intensity: intensity * wireAlpha });
      }
    }

    // Layer 10: mascot (left side)
    drawMascot(ctx, assets.mascot, product.mascot, t);

    // Layer 11: celebration
    const fireAlpha = seg(t, 3.4, 3.7) * (1 - seg(t, 5.5, 5.9));
    drawFireworks(ctx, t, 3.4, 5.45, { x: 420, y: 40, width: 620, height: 340 }, seed, clamp01(fireAlpha));
    drawConfetti(ctx, t, seed, 16, 0.35 + 0.45 * seg(t, 2.4, 3.4) * (1 - seg(t, 5.6, 6.0)));

    // Layer 12: branding
    drawBranding(ctx, assets);
  },
};
