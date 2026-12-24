import { mulberry32 } from '../../utils/prng';
import { clamp01 } from '../Timeline';
import { starSprite, stamp } from './Particles';
import type { Rect } from '../../types';

interface Burst {
  x: number;
  y: number;
  t0: number;
  hue: string;
  rays: { ang: number; spd: number; size: number; wobble: number }[];
}

const PALETTE = ['#FFD666', '#FF9D36', '#FF6B5E', '#A9E1F4', '#83D8B6', '#FFE9B0'];

function buildBursts(seed: number, area: Rect, tStart: number, tEnd: number): Burst[] {
  const rnd = mulberry32(seed);
  const bursts: Burst[] = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const t0 = tStart + ((tEnd - tStart) * (i + 0.35)) / count + rnd() * 0.18;
    const rays = [] as Burst['rays'];
    const n = 26 + Math.floor(rnd() * 14);
    for (let r = 0; r < n; r++) {
      rays.push({
        ang: (r / n) * Math.PI * 2 + rnd() * 0.3,
        spd: 120 + rnd() * 150,
        size: 3.5 + rnd() * 4.5,
        wobble: rnd() * Math.PI * 2,
      });
    }
    bursts.push({
      x: area.x + area.width * (0.12 + rnd() * 0.76),
      y: area.y + area.height * (0.1 + rnd() * 0.55),
      t0,
      hue: PALETTE[Math.floor(rnd() * PALETTE.length)],
      rays,
    });
  }
  return bursts;
}

/**
 * Deterministic fireworks: given t, all burst states derive from seed.
 * Draws nothing before tStart / after tEnd.
 */
export function drawFireworks(
  ctx: CanvasRenderingContext2D,
  t: number,
  tStart: number,
  tEnd: number,
  area: Rect,
  seed: number,
  globalAlpha = 1,
): void {
  if (t < tStart || t > tEnd + 1.6 || globalAlpha <= 0) return;
  const bursts = buildBursts(seed, area, tStart, tEnd);
  const star = starSprite(48);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bursts) {
    const age = t - b.t0;
    if (age < 0 || age > 1.6) continue;
    const life = clamp01(age / 1.6);
    const fade = (1 - life) * (1 - life) * globalAlpha;
    for (const ray of b.rays) {
      const d = ray.spd * (1 - Math.pow(1 - life, 2)) * 1.15;
      const x = b.x + Math.cos(ray.ang) * d + Math.sin(age * 6 + ray.wobble) * 3;
      const y = b.y + Math.sin(ray.ang) * d + 60 * life * life;
      const sc = (ray.size / 24) * (1 - life * 0.4);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.drawImage(star, x - 24 * sc, y - 24 * sc, 48 * sc, 48 * sc);
      ctx.restore();
    }
    // core flash
    if (age < 0.25) {
      const flash = (1 - age / 0.25) * 0.9 * globalAlpha;
      ctx.save();
      ctx.globalAlpha = flash;
      const fs = 60 + 90 * (age / 0.25);
      ctx.drawImage(star, b.x - fs / 2, b.y - fs / 2, fs, fs);
      ctx.restore();
    }
  }
  ctx.restore();
}

interface TwinkleStar {
  x: number;
  y: number;
  phase: number;
  speed: number;
  size: number;
}

/** Gentle twinkling star field (deterministic). */
export function drawTwinklingStars(
  ctx: CanvasRenderingContext2D,
  t: number,
  area: Rect,
  seed: number,
  count: number,
  alpha = 1,
  duration = 6,
): void {
  if (alpha <= 0) return;
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  const stars: TwinkleStar[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: area.x + rnd() * area.width,
      y: area.y + rnd() * area.height,
      phase: rnd() * Math.PI * 2,
      // integer cycles per loop → the field is perfectly loop-closed
      speed: (1 + Math.floor(rnd() * 3)) * ((Math.PI * 2) / duration),
      size: 6 + rnd() * 14,
    });
  }
  const star = starSprite(48);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of stars) {
    const tw = 0.35 + 0.65 * Math.pow(Math.sin(t * s.speed + s.phase) * 0.5 + 0.5, 2);
    stamp(ctx, star, s.x, s.y, s.size / 24, tw * alpha);
  }
  ctx.restore();
}
