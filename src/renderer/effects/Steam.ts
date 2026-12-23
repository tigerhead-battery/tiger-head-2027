import type { Point } from '../../types';
import { mulberry32, hashSeed } from '../../utils/prng';
import { clamp01, easeInOutCubic, lerp } from '../Timeline';
import { softCircleSprite } from './Particles';

export interface SteamParticle {
  sx: number;
  sy: number;
  riseSpeed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  spawn: number;
  scale: number;
  target: Point;
  attractDelay: number;
}

export interface SteamField {
  particles: SteamParticle[];
  origin: Point;
}

export function buildSteamField(
  origin: Point,
  emitterWidth: number,
  targets: Point[],
  seed: number,
): SteamField {
  const rnd = mulberry32(hashSeed(seed, 'steam'));
  const particles: SteamParticle[] = [];
  const count = Math.min(110, Math.max(60, targets.length));
  for (let i = 0; i < count; i++) {
    const target = targets[Math.floor(rnd() * targets.length)];
    particles.push({
      sx: origin.x + (rnd() - 0.5) * emitterWidth,
      sy: origin.y + (rnd() - 0.5) * 10,
      riseSpeed: 55 + rnd() * 60,
      swayAmp: 8 + rnd() * 18,
      swayFreq: 0.7 + rnd() * 1.1,
      phase: rnd() * Math.PI * 2,
      spawn: rnd() * 0.9,
      scale: 0.5 + rnd() * 0.9,
      target: { x: target.x + (rnd() - 0.5) * 8, y: target.y + (rnd() - 0.5) * 8 },
      attractDelay: rnd() * 0.5,
    });
  }
  return { particles, origin };
}

export interface SteamDrawOptions {
  t: number;
  /** time steam starts appearing */
  emitStart: number;
  /** time window during which particles get pulled toward digit targets */
  attractStart: number;
  attractEnd: number;
  /** global fade for looping (1 = fully visible) */
  visibility: number;
  /** extra alpha multiplier once converged */
  convergeAlpha?: number;
}

/**
 * Steam particles rising from the fufu plate and converging onto digit
 * sample points to form the 2027 shape. Pure function of t.
 */
export function drawSteam(ctx: CanvasRenderingContext2D, field: SteamField, opts: SteamDrawOptions): void {
  const { t } = opts;
  if (opts.visibility <= 0.01) return;
  const soft = softCircleSprite(64);
  ctx.save();
  for (const p of field.particles) {
    const age = t - opts.emitStart - p.spawn;
    if (age <= 0) continue;

    // free rise path
    const rise = p.riseSpeed * age;
    const freeX = p.sx + Math.sin(t * p.swayFreq + p.phase) * p.swayAmp;
    const freeY = p.sy - rise;

    // attraction toward digit target
    const attract = easeInOutCubic(
      clamp01((t - opts.attractStart - p.attractDelay) / (opts.attractEnd - opts.attractStart)),
    );
    const x = lerp(freeX, p.target.x, attract);
    const y = lerp(freeY, p.target.y, attract);

    // life-cycle alpha
    const fadeIn = clamp01(age / 0.5);
    const freeFade = 1 - clamp01((rise - 260) / 220); // fade as it rises high
    const baseAlpha = lerp(freeFade * 0.55, opts.convergeAlpha ?? 0.8, attract);
    const alpha = fadeIn * baseAlpha * opts.visibility;
    if (alpha <= 0.01) continue;

    const scale = p.scale * lerp(1 + rise / 500, 0.55, attract);
    const s = 46 * scale;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(soft, x - s / 2, y - s / 2, s, s);
  }
  ctx.restore();
}
