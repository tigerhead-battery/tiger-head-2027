import type { NumberSprites, Rect } from '../../types';
import { mulberry32, hashSeed } from '../../utils/prng';
import { cloudPuffSprites } from './Particles';
import { clamp01 } from '../Timeline';

export interface CloudBlob {
  x: number;
  y: number;
  scale: number;
  sprite: number;
  threshold: number;
  swayPhase: number;
  swayAmp: number;
  flyAngle: number;
  flySpeed: number;
  spin: number;
}

export interface CloudField {
  blobs: CloudBlob[];
  bounds: Rect;
}

/**
 * Build a field of cloud puffs covering the digit strokes.
 * Deterministic per (numbers, seed).
 */
export function buildCloudField(numbers: NumberSprites, seed: number): CloudField {
  const rnd = mulberry32(hashSeed(seed, 'clouds'));
  const bounds = numbers.bounds;
  const blobs: CloudBlob[] = [];
  for (const p of numbers.samples) {
    if (rnd() < 0.7) continue; // thin out — keep the blob count drawable
    const n = 1 + (rnd() < 0.35 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const xnorm = clamp01((p.x - bounds.x) / bounds.width);
      blobs.push({
        x: p.x + (rnd() - 0.5) * 14,
        y: p.y + (rnd() - 0.5) * 12,
        scale: 0.28 + rnd() * 0.2,
        sprite: Math.floor(rnd() * 3),
        threshold: xnorm * 0.4 + rnd() * 0.1,
        swayPhase: rnd() * Math.PI * 2,
        swayAmp: 1 + rnd() * 1.6,
        flyAngle: -0.35 + rnd() * 0.55,
        flySpeed: 620 + rnd() * 700,
        spin: (rnd() - 0.5) * 1.6,
      });
    }
  }
  // edge volume blobs around the digit group
  const extra = Math.floor(numbers.samples.length * 0.05);
  for (let i = 0; i < extra; i++) {
    const d = numbers.digits[Math.floor(rnd() * numbers.digits.length)];
    const x = d.rect.x + rnd() * d.rect.width;
    const y = d.rect.y + (rnd() < 0.5 ? rnd() * d.rect.height * 0.25 : d.rect.height * (0.75 + rnd() * 0.25));
    const xnorm = clamp01((x - bounds.x) / bounds.width);
    blobs.push({
      x,
      y,
      scale: 0.2 + rnd() * 0.16,
      sprite: Math.floor(rnd() * 3),
      threshold: xnorm * 0.4 + rnd() * 0.1,
      swayPhase: rnd() * Math.PI * 2,
      swayAmp: 0.8 + rnd() * 1.4,
      flyAngle: -0.4 + rnd() * 0.6,
      flySpeed: 540 + rnd() * 620,
      spin: (rnd() - 0.5) * 1.2,
    });
  }
  return { blobs, bounds };
}

/**
 * Draw cloud digits given erosion progress E in 0..1 (reversible for looping).
 * Blobs whose threshold < E are blown away to the right and fade out.
 */
export function drawCloudDigits(
  ctx: CanvasRenderingContext2D,
  field: CloudField,
  t: number,
  erosion: number,
  globalAlpha = 1,
): void {
  if (globalAlpha <= 0) return;
  const sprites = cloudPuffSprites();
  for (const b of field.blobs) {
    const sprite = sprites[b.sprite];
    if (erosion <= b.threshold) {
      // attached: gentle sway
      const sx = b.x + Math.sin(t * 0.9 + b.swayPhase) * b.swayAmp;
      const sy = b.y + Math.cos(t * 0.7 + b.swayPhase * 1.3) * b.swayAmp * 0.6;
      drawPuff(ctx, sprite, sx, sy, b.scale, 0.97 * globalAlpha, 0);
    } else {
      const age = erosion - b.threshold; // 0..~0.5
      const k = age / 0.42;
      if (k >= 1) continue; // fully gone
      const dist = b.flySpeed * age * (1 + age * 3);
      const x = b.x + Math.cos(b.flyAngle) * dist + k * k * 120;
      const y = b.y + Math.sin(b.flyAngle) * dist - k * k * 60;
      const scale = b.scale * (1 + k * 0.9);
      const alpha = (1 - k) * (1 - k) * 0.95 * globalAlpha;
      drawPuff(ctx, sprite, x, y, scale, alpha, b.spin * k);
    }
  }
}

function drawPuff(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  rotation: number,
): void {
  if (alpha <= 0.01) return;
  const w = sprite.width * scale;
  const h = sprite.height * scale;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
  ctx.restore();
}
