import type { DigitSprite, NumberSprites, Point, Rect } from '../types';

export const DIGIT_FONT_STACK = 'Nunito, "Arial Black", "Segoe UI", sans-serif';
const DIGITS = ['2', '0', '2', '7'];

/**
 * Build per-digit tightly cropped mask canvases (white glyph on transparency)
 * plus stroke sample points. Deterministic for a given rect.
 */
export function buildNumberSprites(rect: Rect): NumberSprites {
  const measure = document.createElement('canvas');
  const mctx = measure.getContext('2d')!;
  // Fit font size to rect: width first, then height cap.
  let fontSize = rect.height;
  mctx.font = `900 ${fontSize}px ${DIGIT_FONT_STACK}`;
  const spacing = () => fontSize * 0.045;
  let widths = DIGITS.map((d) => mctx.measureText(d).width);
  let total = widths.reduce((a, b) => a + b, 0) + spacing() * (DIGITS.length - 1);
  const scale = Math.min(1, rect.width / total);
  fontSize = Math.floor(fontSize * scale);
  mctx.font = `900 ${fontSize}px ${DIGIT_FONT_STACK}`;
  widths = DIGITS.map((d) => mctx.measureText(d).width);
  total = widths.reduce((a, b) => a + b, 0) + spacing() * (DIGITS.length - 1);

  const startX = rect.x + (rect.width - total) / 2;
  const baseY = rect.y + rect.height / 2; // vertically centered

  const digits: DigitSprite[] = [];
  let cursor = startX;
  const samples: Point[] = [];

  for (let i = 0; i < DIGITS.length; i++) {
    const ch = DIGITS[i];
    const adv = widths[i];
    const pad = Math.ceil(fontSize * 0.16);
    const cw = Math.ceil(adv + pad * 2);
    const chh = Math.ceil(fontSize * 1.25);
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = chh;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.font = `900 ${fontSize}px ${DIGIT_FONT_STACK}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ch, cw / 2, chh / 2 + fontSize * 0.03);

    // tight crop to ink
    const bbox = inkBounds(ctx, cw, chh);
    let sprite = c;
    let offsetX = 0;
    let offsetY = 0;
    if (bbox) {
      sprite = document.createElement('canvas');
      sprite.width = Math.max(1, bbox.w);
      sprite.height = Math.max(1, bbox.h);
      const sctx = sprite.getContext('2d')!;
      sctx.drawImage(c, bbox.x, bbox.y, bbox.w, bbox.h, 0, 0, bbox.w, bbox.h);
      offsetX = bbox.x;
      offsetY = bbox.y;
    }

    const destRect: Rect = {
      x: cursor + offsetX - pad,
      y: baseY - chh / 2 + offsetY,
      width: sprite.width,
      height: sprite.height,
    };
    digits.push({ char: ch, rect: destRect, canvas: sprite });

    // sample stroke points at low resolution
    const sctx = sprite.getContext('2d', { willReadFrequently: true })!;
    const data = sctx.getImageData(0, 0, sprite.width, sprite.height).data;
    const step = Math.max(6, Math.floor(sprite.width / 14));
    for (let y = 0; y < sprite.height; y += step) {
      for (let x = 0; x < sprite.width; x += step) {
        if (data[(y * sprite.width + x) * 4 + 3] > 120) {
          samples.push({ x: destRect.x + x, y: destRect.y + y });
        }
      }
    }
    cursor += adv + spacing();
  }

  const minX = Math.min(...digits.map((d) => d.rect.x));
  const minY = Math.min(...digits.map((d) => d.rect.y));
  const maxX = Math.max(...digits.map((d) => d.rect.x + d.rect.width));
  const maxY = Math.max(...digits.map((d) => d.rect.y + d.rect.height));

  return {
    digits,
    bounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
    samples,
  };
}

function inkBounds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): { x: number; y: number; w: number; h: number } | null {
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/** Draw a digit mask tinted with a solid/gradient paint. */
export function stampTinted(
  ctx: CanvasRenderingContext2D,
  mask: HTMLCanvasElement,
  x: number,
  y: number,
  paint: string | CanvasGradient,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(mask, x, y);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = paint;
  ctx.fillRect(x, y, mask.width, mask.height);
  ctx.restore();
}

/** Render a tinted copy of a mask into its own canvas (cacheable). */
export function tintMask(
  mask: HTMLCanvasElement,
  paint: string | CanvasGradient,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = mask.width;
  c.height = mask.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(mask, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, mask.width, mask.height);
  return c;
}

/** Blur a canvas into a new canvas (deterministic). */
export function blurCanvas(src: HTMLCanvasElement, radius: number, scale = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(src.width * scale) + radius * 4;
  c.height = Math.ceil(src.height * scale) + radius * 4;
  const ctx = c.getContext('2d')!;
  ctx.filter = `blur(${radius}px)`;
  ctx.drawImage(src, radius * 2, radius * 2, src.width * scale, src.height * scale);
  return c;
}
