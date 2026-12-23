import type { Point, Rect } from '../../types';
import { mulberry32, hashSeed } from '../../utils/prng';
import { clamp01 } from '../Timeline';

interface Streak {
  cx: number; // control point x
  cy: number;
  ex: number;
  ey: number;
  phase: number;
  speed: number;
  width: number;
  alpha: number;
}

/**
 * Airflow streaks from the fan outlet toward the numeral area.
 * envelope in 0..1 controls visibility. Deterministic in t.
 */
export function drawWindStreaks(
  ctx: CanvasRenderingContext2D,
  t: number,
  outlet: Point,
  targetArea: Rect,
  envelope: number,
  seed = 11,
): void {
  if (envelope <= 0.01) return;
  const rnd = mulberry32(hashSeed(seed, 'wind'));
  const streaks: Streak[] = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const ty = targetArea.y + targetArea.height * (0.1 + 0.8 * (i / (n - 1)) + (rnd() - 0.5) * 0.08);
    streaks.push({
      cx: outlet.x + 90 + rnd() * 60,
      cy: (outlet.y + ty) / 2 + (rnd() - 0.5) * 90,
      ex: targetArea.x + targetArea.width * (0.15 + rnd() * 0.6),
      ey: ty,
      phase: rnd(),
      speed: 0.9 + rnd() * 0.8,
      width: 2.5 + rnd() * 3.5,
      alpha: 0.35 + rnd() * 0.3,
    });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const s of streaks) {
    const head = (t * s.speed * 0.7 + s.phase) % 1;
    const tail = 0.28;
    const segs = 14;
    for (let i = 0; i < segs; i++) {
      const u0 = head - (tail * i) / segs;
      const u1 = head - (tail * (i + 1)) / segs;
      if (u1 < 0 || u0 > 1) continue;
      const a0 = clamp01(u0);
      const a1 = clamp01(u1);
      const p0 = quad(outlet.x, s.cx, s.ex, a0);
      const p0y = quad(outlet.y, s.cy, s.ey, a0);
      const p1 = quad(outlet.x, s.cx, s.ex, a1);
      const p1y = quad(outlet.y, s.cy, s.ey, a1);
      const k = 1 - i / segs;
      ctx.strokeStyle = `rgba(255,255,255,${(s.alpha * k * k * envelope).toFixed(3)})`;
      ctx.lineWidth = s.width * k;
      ctx.beginPath();
      ctx.moveTo(p0, p0y);
      ctx.lineTo(p1, p1y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function quad(a: number, c: number, b: number, t: number): number {
  const u = 1 - t;
  return u * u * a + 2 * u * t * c + t * t * b;
}

/** Small drifting petals/leaves carried by the wind (deterministic). */
export function drawWindPetals(
  ctx: CanvasRenderingContext2D,
  t: number,
  area: Rect,
  envelope: number,
  seed = 23,
): void {
  if (envelope <= 0.01) return;
  const rnd = mulberry32(hashSeed(seed, 'petals'));
  const colors = ['#FFB3C7', '#FFD666', '#A9E1F4', '#83D8B6'];
  const count = 10;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const speed = 0.12 + rnd() * 0.12;
    const cycle = (t * speed + rnd()) % 1;
    const x = area.x + cycle * area.width * 1.2 - area.width * 0.1;
    const y0 = area.y + rnd() * area.height;
    const y = y0 + Math.sin(t * 2 + rnd() * 6) * 18 * cycle;
    const size = 5 + rnd() * 7;
    const rot = t * (1 + rnd() * 2) + rnd() * 6;
    const alpha = Math.sin(cycle * Math.PI) * 0.85 * envelope;
    if (alpha <= 0.02) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
