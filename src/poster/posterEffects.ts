import type { Point, Rect } from '../types';
import type { PosterWire } from './types';
import { cubicBezier, seg, clamp01 } from '../renderer/Timeline';
import { mulberry32, hashSeed } from '../utils/prng';
import { softCircleSprite, starSprite } from '../renderer/effects/Particles';

/**
 * Poster overlay effects — restrained local motion on top of the
 * untouched commercial poster. All effects return to their baseline
 * by t=6s so the loop is seamless and the poster is always readable.
 */

/** Moving golden energy pulse along the existing wire path. */
export function drawEnergyFlow(
  ctx: CanvasRenderingContext2D,
  wire: PosterWire,
  t: number,
  seed: number,
  window: { start: number; end: number } = { start: 0.8, end: 2.6 },
): void {
  const travel = seg(t, window.start, window.end);
  if (travel <= 0.001) return;
  const soft = softCircleSprite(64);
  const star = starSprite(48);
  const rnd = mulberry32(hashSeed(seed, 'flow'));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const head = travel;
  const pointAt = (u: number): Point => {
    const { from, cp1, cp2, joint, cp3, cp4, to } = wire;
    return u < 0.5
      ? cubicBezier(from, cp1, cp2, joint, u * 2)
      : cubicBezier(joint, cp3, cp4, to, u * 2 - 1);
  };
  // trail
  for (let i = 0; i < 18; i++) {
    const u = head - (0.3 * i) / 18;
    if (u <= 0) break;
    const p = pointAt(u);
    const k = 1 - i / 18;
    const size = 6 + 14 * k;
    ctx.globalAlpha = 0.5 * k * k;
    ctx.drawImage(soft, p.x - size / 2, p.y - size / 2, size, size);
  }
  // head
  const hp = pointAt(head);
  const hs = 26 + 4 * Math.sin(t * 18);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(soft, hp.x - hs / 2, hp.y - hs / 2, hs, hs);
  ctx.globalAlpha = 0.9;
  const cs = 8 + 2 * Math.sin(t * 24);
  ctx.drawImage(star, hp.x - cs, hp.y - cs, cs * 2, cs * 2);
  // sparse sparks along travelled path
  for (let i = 0; i < 8; i++) {
    const u = rnd() * head;
    const p = pointAt(u);
    const drift = ((t * (0.4 + rnd() * 0.6)) + rnd() * 8) % 1;
    const s = 3 + rnd() * 4;
    ctx.globalAlpha = (1 - drift) * 0.6;
    ctx.drawImage(star, p.x + (rnd() - 0.5) * 20 - s / 2, p.y - drift * 16 - s / 2, s, s);
  }
  // arrival glow at the first digit base
  if (travel > 0.96) {
    const k = clamp01((travel - 0.96) / 0.04);
    const g = 40 + 20 * k;
    ctx.globalAlpha = 0.5 * k;
    ctx.drawImage(star, wire.to.x - g / 2, wire.to.y - g / 2, g, g);
  }
  ctx.restore();
}

/** Group brightness lift for the digit regions (left to right, then back). */
export function digitBrightness(t: number, index: number): number {
  const up = seg(t, 2.6 + index * 0.28, 3.3 + index * 0.28);
  const down = seg(t, 5.1, 5.9);
  const breathe = 0.92 + 0.08 * Math.sin(t * 3.1 + index * 1.7);
  return up * (1 - down) * breathe;
}

export function drawDigitBrighten(
  ctx: CanvasRenderingContext2D,
  digits: Rect[],
  t: number,
): number {
  let sum = 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < digits.length; i++) {
    const k = digitBrightness(t, i);
    sum += k;
    if (k <= 0.004) continue;
    const r = digits[i];
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    // warm radial lift centred on the digit
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(r.width, r.height) * 0.72);
    g.addColorStop(0, `rgba(255,214,120,${0.42 * k})`);
    g.addColorStop(0.65, `rgba(255,170,60,${0.2 * k})`);
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(r.x - r.width * 0.3, r.y - r.height * 0.2, r.width * 1.6, r.height * 1.4);
  }
  ctx.restore();
  return sum / Math.max(1, digits.length);
}

/** Floor reflection responding to digit brightness. */
export function drawReflectionSync(
  ctx: CanvasRenderingContext2D,
  region: Rect,
  amount: number,
): void {
  if (amount <= 0.004) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(
    region.x + region.width / 2,
    region.y + region.height * 0.3,
    0,
    region.x + region.width / 2,
    region.y + region.height * 0.3,
    region.width * 0.55,
  );
  g.addColorStop(0, `rgba(255,200,100,${0.22 * amount})`);
  g.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = g;
  ctx.fillRect(region.x, region.y, region.width, region.height);
  ctx.restore();
}

/** Gentle floating dust inside an existing light beam wedge. */
export function drawBeamDust(
  ctx: CanvasRenderingContext2D,
  t: number,
  beam: { source: Point; direction: number; angle: number; length: number },
  seed: number,
): void {
  const rnd = mulberry32(hashSeed(seed, 'dust'));
  const soft = softCircleSprite(32);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 30; i++) {
    const u = rnd();
    const wob = rnd() * Math.PI * 2;
    const speed = 0.012 + rnd() * 0.02;
    const dist = ((u + t * speed) % 1) * beam.length;
    const spread = (dist / beam.length) * (beam.angle / 2);
    const ang = beam.direction + (rnd() - 0.5) * spread * 1.6;
    const x = beam.source.x + Math.cos(ang) * dist + Math.sin(t * 0.5 + wob) * 4;
    const y = beam.source.y + Math.sin(ang) * dist + Math.cos(t * 0.4 + wob) * 4;
    const tw = 0.3 + 0.7 * Math.pow(Math.sin(t * (0.5 + rnd()) + wob) * 0.5 + 0.5, 2);
    const s = 2.5 + rnd() * 4;
    ctx.globalAlpha = 0.4 * tw * clamp01(dist / (beam.length * 0.15));
    ctx.drawImage(soft, x - s, y - s, s * 2, s * 2);
  }
  ctx.restore();
}

/** Slow brightness breathing for metallic digits (one 6s cycle). */
export function drawMetallicBreathing(
  ctx: CanvasRenderingContext2D,
  digits: Rect[],
  t: number,
): void {
  const cycle = 0.5 + 0.5 * Math.sin((t / 6) * Math.PI * 2 - Math.PI / 2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < digits.length; i++) {
    const r = digits[i];
    const local = 0.6 + 0.4 * Math.sin((t / 6) * Math.PI * 2 + i * 0.8);
    const k = cycle * local;
    const g = ctx.createRadialGradient(
      r.x + r.width / 2,
      r.y + r.height * 0.3,
      0,
      r.x + r.width / 2,
      r.y + r.height * 0.3,
      r.width * 0.75,
    );
    g.addColorStop(0, `rgba(255,240,190,${0.13 * k})`);
    g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(r.x - r.width * 0.2, r.y - r.height * 0.2, r.width * 1.4, r.height * 1.4);
  }
  ctx.restore();
}

/** Drifting white wisps at the edges of the cloud 2027 (keeps shape readable). */
export function drawCloudWisps(
  ctx: CanvasRenderingContext2D,
  t: number,
  region: Rect,
  seed: number,
  duration = 6,
): void {
  const rnd = mulberry32(hashSeed(seed, 'cloudwisp'));
  const soft = softCircleSprite(96);
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const speed = (8 + rnd() * 14) * (6 / duration);
    const span = region.width + 200;
    const cycle = ((t * speed + rnd() * 2000) % span) - 100;
    const x = region.x + cycle;
    const yEdge = rnd() < 0.5 ? region.y + rnd() * region.height * 0.22 : region.y + region.height * (0.78 + rnd() * 0.22);
    const y = yEdge + Math.sin(t * 0.6 + rnd() * 6) * 8;
    const fadeIn = clamp01(cycle / 80);
    const fadeOut = clamp01((span - 100 - cycle) / 80);
    const s = 40 + rnd() * 60;
    ctx.globalAlpha = 0.14 * fadeIn * fadeOut;
    ctx.drawImage(soft, x - s / 2, y - s / 2, s, s);
  }
  ctx.restore();
}

/** Rising heat wisps inside the steam 2027 strokes (fufu scene). */
export function drawSteamWisps(
  ctx: CanvasRenderingContext2D,
  t: number,
  region: Rect,
  source: Point,
  seed: number,
  duration = 6,
): void {
  const rnd = mulberry32(hashSeed(seed, 'steamwisp'));
  const soft = softCircleSprite(80);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    // loop-safe: every wisp completes an integer number of rises per loop
    const speed = 1 + Math.floor(rnd() * 2);
    const cycle = ((t / duration) * speed + rnd()) % 1;
    const sx = source.x + (rnd() - 0.5) * region.width * 0.7;
    const x = sx + Math.sin(t * 0.5 + rnd() * 6) * 26 * cycle;
    const y = source.y - cycle * (source.y - region.y - 20);
    const s = (26 + rnd() * 40) * (0.7 + cycle * 0.7);
    const alpha = Math.sin(cycle * Math.PI) * 0.12;
    ctx.globalAlpha = alpha;
    ctx.drawImage(soft, x - s / 2, y - s / 2, s, s);
  }
  ctx.restore();
}
