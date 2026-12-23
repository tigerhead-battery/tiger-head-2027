import type { NumberSprites, Rect } from '../../types';
import { tintMask, blurCanvas } from '../numbers';

export interface NeonDigit {
  rect: Rect;
  unlit: HTMLCanvasElement;
  lit: HTMLCanvasElement;
  litPad: number;
}

export interface NeonSet {
  digits: NeonDigit[];
  bounds: Rect;
  reflection: HTMLCanvasElement;
  reflectionPad: number;
}

const GOLD_CORE = '#FFF6D8';
const GOLD_MID = '#FFD666';
const GOLD_DEEP = '#FF9D36';

function scaledMask(mask: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const w = Math.max(2, Math.round(mask.width * scale));
  const h = Math.max(2, Math.round(mask.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mask, 0, 0, w, h);
  return c;
}

function drawCentered(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  cx: number,
  cy: number,
): void {
  ctx.drawImage(sprite, cx - sprite.width / 2, cy - sprite.height / 2);
}

/** Unlit neon tube: dark metal rim + glass body + faint inner highlight. */
function buildUnlit(mask: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = mask.width;
  c.height = mask.height;
  const ctx = c.getContext('2d')!;
  const cx = c.width / 2;
  const cy = c.height / 2;

  // metal rim (full size, dark blue-gray)
  ctx.drawImage(tintMask(mask, '#1c2438'), 0, 0);
  // glass body
  const body = tintMask(scaledMask(mask, 0.86), '#3a4767');
  drawCentered(ctx, body, cx, cy);
  // inner tube depth
  const inner = tintMask(scaledMask(mask, 0.68), '#2c3650');
  drawCentered(ctx, inner, cx, cy);
  // glass highlight (thin bright core line, slightly upper)
  const hl = tintMask(scaledMask(mask, 0.3), 'rgba(126,148,190,0.85)');
  drawCentered(ctx, hl, cx, cy - c.height * 0.05);
  return c;
}

/** Fully lit neon tube with halo, glow, gradient body and hot core. */
function buildLit(mask: HTMLCanvasElement): { canvas: HTMLCanvasElement; pad: number } {
  const pad = Math.ceil(Math.max(mask.width, mask.height) * 0.45);
  const c = document.createElement('canvas');
  c.width = mask.width + pad * 2;
  c.height = mask.height + pad * 2;
  const ctx = c.getContext('2d')!;
  const cx = c.width / 2;
  const cy = c.height / 2;

  ctx.globalCompositeOperation = 'lighter';
  // outer halo
  const halo = blurCanvas(tintMask(mask, GOLD_MID), 24);
  ctx.globalAlpha = 0.5;
  drawCentered(ctx, halo, cx, cy);
  // mid glow
  const glow = blurCanvas(tintMask(mask, GOLD_MID), 9);
  ctx.globalAlpha = 0.8;
  drawCentered(ctx, glow, cx, cy);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // tube body with warm vertical gradient
  const bodyGrad = ctx.createLinearGradient(0, cy - mask.height / 2, 0, cy + mask.height / 2);
  bodyGrad.addColorStop(0, GOLD_CORE);
  bodyGrad.addColorStop(0.4, GOLD_MID);
  bodyGrad.addColorStop(1, GOLD_DEEP);
  const body = tintMask(scaledMask(mask, 0.94), bodyGrad);
  drawCentered(ctx, body, cx, cy);
  // hot core
  const core = tintMask(scaledMask(mask, 0.3), 'rgba(255,250,230,0.9)');
  drawCentered(ctx, core, cx, cy);
  return { canvas: c, pad };
}

export function buildNeonSet(numbers: NumberSprites): NeonSet {
  const digits: NeonDigit[] = numbers.digits.map((d) => {
    const unlit = buildUnlit(d.canvas);
    const { canvas: lit, pad } = buildLit(d.canvas);
    return { rect: d.rect, unlit, lit, litPad: pad };
  });

  // floor / ground reflection of the whole lit group
  const pad = 30;
  const w = Math.ceil(numbers.bounds.width + pad * 2);
  const h = Math.ceil(numbers.bounds.height + pad * 2);
  const group = document.createElement('canvas');
  group.width = w;
  group.height = h;
  const gctx = group.getContext('2d')!;
  for (const d of digits) {
    gctx.drawImage(d.lit, d.rect.x - numbers.bounds.x + pad - d.litPad, d.rect.y - numbers.bounds.y + pad - d.litPad);
  }
  const refl = document.createElement('canvas');
  refl.width = w;
  refl.height = h;
  const rctx = refl.getContext('2d')!;
  rctx.translate(0, h);
  rctx.scale(1, -1);
  rctx.drawImage(group, 0, 0);
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  // vertical fade
  rctx.globalCompositeOperation = 'destination-in';
  const fade = rctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,0.55)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  rctx.fillStyle = fade;
  rctx.fillRect(0, 0, w, h);
  const blur = blurCanvas(refl, 4);
  return { digits, bounds: numbers.bounds, reflection: blur, reflectionPad: pad };
}

export interface NeonDrawOptions {
  /** draw floor reflection anchored at the bottom of the digit group */
  reflectionY?: number;
  reflectionAlpha?: number;
}

/** Draw the full neon group; intensity[i] in 0..1 per digit. */
export function drawNeon(
  ctx: CanvasRenderingContext2D,
  set: NeonSet,
  intensities: number[],
  opts: NeonDrawOptions = {},
): void {
  // reflection first (under the digits)
  if (opts.reflectionY !== undefined) {
    const avg = intensities.reduce((a, b) => a + b, 0) / intensities.length;
    if (avg > 0.01) {
      ctx.save();
      ctx.globalAlpha = (opts.reflectionAlpha ?? 0.3) * avg;
      ctx.drawImage(
        set.reflection,
        set.bounds.x - set.reflectionPad + 2,
        opts.reflectionY,
        set.bounds.width + set.reflectionPad * 2 - 4,
        set.bounds.height * 0.62,
      );
      ctx.restore();
    }
  }

  // unlit tubes always visible
  for (let i = 0; i < set.digits.length; i++) {
    const d = set.digits[i];
    ctx.drawImage(d.unlit, d.rect.x, d.rect.y);
  }
  // lit pass (additive)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < set.digits.length; i++) {
    const k = intensities[i];
    if (k <= 0.003) continue;
    const d = set.digits[i];
    ctx.globalAlpha = Math.min(1, k);
    ctx.drawImage(d.lit, d.rect.x - d.litPad, d.rect.y - d.litPad);
  }
  ctx.restore();
}

/** Soft ambient light wash cast by the lit numerals onto the scene. */
export function drawAmbientGlow(
  ctx: CanvasRenderingContext2D,
  bounds: Rect,
  intensity: number,
  color = GOLD_MID,
): void {
  if (intensity <= 0.01) return;
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const r = Math.max(bounds.width, bounds.height) * 1.15;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.34 * intensity;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color);
  g.addColorStop(0.6, color + '55');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}
