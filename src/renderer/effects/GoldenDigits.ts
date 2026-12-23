import type { NumberSprites, Rect } from '../../types';
import { tintMask, blurCanvas } from '../numbers';

export interface GoldDigit {
  rect: Rect;
  canvas: HTMLCanvasElement;
  pad: number;
}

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

/** Brushed-metal 3D gold digit: extruded depth, metallic body, brushed streaks. */
export function buildGoldenDigits(numbers: NumberSprites): GoldDigit[] {
  return numbers.digits.map((d) => {
    const mask = d.canvas;
    const pad = Math.ceil(Math.max(mask.width, mask.height) * 0.3);
    const depth = Math.max(6, Math.round(mask.width * 0.07));
    const c = document.createElement('canvas');
    c.width = mask.width + pad * 2;
    c.height = mask.height + pad * 2 + depth;
    const ctx = c.getContext('2d')!;
    const cx = pad + mask.width / 2;
    const cy = pad + mask.height / 2;

    // soft warm glow behind
    ctx.globalCompositeOperation = 'lighter';
    const glow = blurCanvas(tintMask(mask, '#FFC84D'), 16);
    ctx.globalAlpha = 0.55;
    ctx.drawImage(glow, cx - glow.width / 2, cy - glow.height / 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // 3D extrusion (down-right, dark bronze)
    for (let i = depth; i >= 1; i--) {
      const k = i / depth;
      const ext = tintMask(mask, mix('#8A5A14', '#4A3008', k));
      ctx.drawImage(ext, pad + i * 0.8, pad + i);
    }

    // face: diagonal metallic gradient
    const grad = ctx.createLinearGradient(pad, pad, pad + mask.width, pad + mask.height);
    grad.addColorStop(0, '#F9DC85');
    grad.addColorStop(0.3, '#EFBE45');
    grad.addColorStop(0.55, '#D89A22');
    grad.addColorStop(0.8, '#B57712');
    grad.addColorStop(1, '#8F5A0C');
    const face = tintMask(mask, grad);
    ctx.drawImage(face, pad, pad);

    // brushed metal streaks clipped to the face
    const streak = document.createElement('canvas');
    streak.width = mask.width;
    streak.height = mask.height;
    const sctx = streak.getContext('2d')!;
    for (let y = 0; y < mask.height; y += 3) {
      const a = 0.04 + 0.05 * Math.abs(Math.sin(y * 0.35));
      sctx.fillStyle = y % 6 === 0 ? `rgba(255,255,255,${a})` : `rgba(120,70,10,${a})`;
      sctx.fillRect(0, y, mask.width, 1.4);
    }
    sctx.globalCompositeOperation = 'destination-in';
    sctx.drawImage(mask, 0, 0);
    ctx.drawImage(streak, pad, pad);

    // top-left bevel highlight
    const hl = tintMask(scaledMask(mask, 0.94), 'rgba(255,248,220,0.22)');
    ctx.drawImage(hl, cx - hl.width / 2, cy - hl.height / 2 - mask.height * 0.02);

    return { rect: d.rect, canvas: c, pad };
  });
}

function mix(a: string, b: string, k: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * k));
  return `#${((1 << 24) + (c[0] << 16) + (c[1] << 8) + c[2]).toString(16).slice(1)}`;
}

/** Mirrored floor reflection of the whole golden group. */
export function buildGoldReflection(digits: GoldDigit[], bounds: Rect): { canvas: HTMLCanvasElement; pad: number } {
  const pad = 26;
  const w = Math.ceil(bounds.width + pad * 2);
  const h = Math.ceil(bounds.height + pad * 2);
  const group = document.createElement('canvas');
  group.width = w;
  group.height = h;
  const gctx = group.getContext('2d')!;
  for (const d of digits) {
    gctx.drawImage(d.canvas, d.rect.x - bounds.x + pad - d.pad, d.rect.y - bounds.y + pad - d.pad);
  }
  const refl = document.createElement('canvas');
  refl.width = w;
  refl.height = h;
  const rctx = refl.getContext('2d')!;
  rctx.translate(0, h);
  rctx.scale(1, -1);
  rctx.drawImage(group, 0, 0);
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  rctx.globalCompositeOperation = 'destination-in';
  const fade = rctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,0.42)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  rctx.fillStyle = fade;
  rctx.fillRect(0, 0, w, h);
  return { canvas: blurCanvas(refl, 3), pad };
}

/** Draw golden digits with per-digit alpha (0..1). */
export function drawGoldenDigits(
  ctx: CanvasRenderingContext2D,
  digits: GoldDigit[],
  alphas: number[],
  reflection?: { canvas: HTMLCanvasElement; pad: number; y: number; alpha: number },
): void {
  if (reflection) {
    const avg = alphas.reduce((a, b) => a + b, 0) / Math.max(1, alphas.length);
    if (avg > 0.01) {
      const bounds = digitBounds(digits);
      ctx.save();
      ctx.globalAlpha = reflection.alpha * avg;
      ctx.drawImage(
        reflection.canvas,
        bounds.x - reflection.pad + 2,
        reflection.y,
        bounds.width + reflection.pad * 2 - 4,
        bounds.height * 0.55,
      );
      ctx.restore();
    }
  }
  for (let i = 0; i < digits.length; i++) {
    const a = alphas[i] ?? 1;
    if (a <= 0.003) continue;
    const d = digits[i];
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(d.canvas, d.rect.x - d.pad, d.rect.y - d.pad);
    ctx.restore();
  }
}

function digitBounds(digits: GoldDigit[]): Rect {
  const minX = Math.min(...digits.map((d) => d.rect.x));
  const minY = Math.min(...digits.map((d) => d.rect.y));
  const maxX = Math.max(...digits.map((d) => d.rect.x + d.rect.width));
  const maxY = Math.max(...digits.map((d) => d.rect.y + d.rect.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
