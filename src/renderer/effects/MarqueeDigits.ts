import type { NumberSprites, Point, Rect } from '../../types';
import { tintMask, blurCanvas } from '../numbers';
import { mulberry32, hashSeed } from '../../utils/prng';

export interface MarqueeBulb extends Point {
  phase: number;
  speed: number;
  r: number;
}

export interface MarqueeDigit {
  rect: Rect;
  unlit: HTMLCanvasElement;
  lit: HTMLCanvasElement;
  pad: number;
  bulbs: MarqueeBulb[];
  stand: { cx: number; y: number; w: number };
}

export interface MarqueeSet {
  digits: MarqueeDigit[];
  bounds: Rect;
  reflection: HTMLCanvasElement;
  reflectionPad: number;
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

function drawCentered(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, cx: number, cy: number): void {
  ctx.drawImage(sprite, cx - sprite.width / 2, cy - sprite.height / 2);
}

/** Pick evenly spaced bulb positions along the digit strokes. */
function pickBulbs(samples: Point[], rect: Rect, seed: number): MarqueeBulb[] {
  const rnd = mulberry32(hashSeed(seed, 'bulbs'));
  const sorted = [...samples].sort((a, b) => a.y - b.y || a.x - b.x);
  const picked: Point[] = [];
  const minDist = Math.max(26, rect.width * 0.19);
  for (const p of sorted) {
    let ok = true;
    for (const q of picked) {
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      if (dx * dx + dy * dy < minDist * minDist) {
        ok = false;
        break;
      }
    }
    if (ok) picked.push(p);
  }
  return picked.map((p) => ({
    x: p.x - rect.x,
    y: p.y - rect.y,
    phase: rnd() * Math.PI * 2,
    speed: 2 + rnd() * 2.4,
    r: 7 + rnd() * 2.4,
  }));
}

function goldGradient(ctx: CanvasRenderingContext2D, y0: number, y1: number, lit: boolean): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  if (lit) {
    g.addColorStop(0, '#FFF0B8');
    g.addColorStop(0.4, '#F5C85C');
    g.addColorStop(0.75, '#D9982B');
    g.addColorStop(1, '#A86B14');
  } else {
    g.addColorStop(0, '#8A6A30');
    g.addColorStop(0.5, '#6B4E20');
    g.addColorStop(1, '#4A3414');
  }
  return g;
}

function buildDigitSprites(
  mask: HTMLCanvasElement,
  bulbs: MarqueeBulb[],
): { unlit: HTMLCanvasElement; lit: HTMLCanvasElement; pad: number } {
  const pad = Math.ceil(Math.max(mask.width, mask.height) * 0.34);
  const mk = (lit: boolean): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = mask.width + pad * 2;
    c.height = mask.height + pad * 2;
    const ctx = c.getContext('2d')!;
    const cx = c.width / 2;
    const cy = c.height / 2;

    if (lit) {
      // warm halo behind everything
      ctx.globalCompositeOperation = 'lighter';
      const halo = blurCanvas(tintMask(mask, '#FF7A3C'), 14);
      ctx.globalAlpha = 0.32;
      drawCentered(ctx, halo, cx, cy);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // gold outer frame (dilated)
    const frame = tintMask(scaledMask(mask, 1.12), goldGradient(ctx, cy - mask.height * 0.56, cy + mask.height * 0.56, lit));
    drawCentered(ctx, frame, cx, cy);
    // red body
    const bodyGrad = ctx.createLinearGradient(0, cy - mask.height / 2, 0, cy + mask.height / 2);
    if (lit) {
      bodyGrad.addColorStop(0, '#F0563C');
      bodyGrad.addColorStop(0.55, '#E84036');
      bodyGrad.addColorStop(1, '#A81A1A');
    } else {
      bodyGrad.addColorStop(0, '#571C1C');
      bodyGrad.addColorStop(0.55, '#431414');
      bodyGrad.addColorStop(1, '#2E0D0D');
    }
    const body = tintMask(scaledMask(mask, 0.97), bodyGrad);
    drawCentered(ctx, body, cx, cy);
    // inner depth
    const depth = tintMask(scaledMask(mask, 0.8), lit ? 'rgba(120,10,10,0.55)' : 'rgba(20,6,6,0.6)');
    drawCentered(ctx, depth, cx, cy);

    // bulbs
    for (const b of bulbs) {
      const bx = cx - mask.width / 2 + (b.x * mask.width) / mask.width;
      const by = cy - mask.height / 2 + (b.y * mask.height) / mask.height;
      // socket ring
      ctx.fillStyle = lit ? '#F5C85C' : '#5A4A28';
      ctx.beginPath();
      ctx.arc(bx, by, b.r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      // bulb glass
      if (lit) {
        const g = ctx.createRadialGradient(bx - b.r * 0.25, by - b.r * 0.3, 0, bx, by, b.r * 1.15);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.45, '#FFE9A8');
        g.addColorStop(1, '#F5A623');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = '#4A4030';
      }
      ctx.beginPath();
      ctx.arc(bx, by, b.r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        // glow halo
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g2 = ctx.createRadialGradient(bx, by, 0, bx, by, b.r * 2.6);
        g2.addColorStop(0, 'rgba(255,220,140,0.4)');
        g2.addColorStop(1, 'rgba(255,220,140,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(bx - b.r * 3, by - b.r * 3, b.r * 6, b.r * 6);
        ctx.restore();
      } else {
        // dim bulb top highlight
        ctx.fillStyle = 'rgba(180,170,150,0.35)';
        ctx.beginPath();
        ctx.arc(bx - b.r * 0.28, by - b.r * 0.32, b.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return c;
  };
  return { unlit: mk(false), lit: mk(true), pad };
}

export function buildMarqueeSet(numbers: NumberSprites, seed = 1): MarqueeSet {
  const digits: MarqueeDigit[] = numbers.digits.map((d, i) => {
    const localSamples = numbers.samples.filter(
      (p) => p.x >= d.rect.x - 2 && p.x <= d.rect.x + d.rect.width + 2 && p.y >= d.rect.y - 2 && p.y <= d.rect.y + d.rect.height + 2,
    );
    const bulbs = pickBulbs(localSamples, d.rect, seed + i * 17);
    const { unlit, lit, pad } = buildDigitSprites(d.canvas, bulbs);
    return {
      rect: d.rect,
      unlit,
      lit,
      pad,
      bulbs: bulbs.map((b) => ({ ...b, x: b.x + d.rect.x, y: b.y + d.rect.y })),
      stand: { cx: d.rect.x + d.rect.width / 2, y: d.rect.y + d.rect.height + 6, w: d.rect.width * 0.66 },
    };
  });

  // reflection of the lit group
  const pad = 30;
  const w = Math.ceil(numbers.bounds.width + pad * 2);
  const h = Math.ceil(numbers.bounds.height + pad * 2);
  const group = document.createElement('canvas');
  group.width = w;
  group.height = h;
  const gctx = group.getContext('2d')!;
  for (const d of digits) {
    gctx.drawImage(d.lit, d.rect.x - numbers.bounds.x + pad - d.pad, d.rect.y - numbers.bounds.y + pad - d.pad);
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
  fade.addColorStop(0, 'rgba(0,0,0,0.5)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  rctx.fillStyle = fade;
  rctx.fillRect(0, 0, w, h);
  const reflection = blurCanvas(refl, 3);

  return { digits, bounds: numbers.bounds, reflection, reflectionPad: pad };
}

export interface MarqueeDrawOptions {
  reflectionY?: number;
  reflectionAlpha?: number;
}

function drawStand(ctx: CanvasRenderingContext2D, d: MarqueeDigit, lit: number): void {
  const { cx, y, w } = d.stand;
  const h = Math.max(10, w * 0.1);
  // base plate
  const g = ctx.createLinearGradient(0, y, 0, y + h * 2);
  g.addColorStop(0, '#F5C85C');
  g.addColorStop(0.5, '#D9982B');
  g.addColorStop(1, '#7A5210');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, y + h, w / 2, h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,190,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, y + h * 0.62, w / 2.4, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (lit > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25 * lit;
    const gg = ctx.createRadialGradient(cx, y + h, 0, cx, y + h, w * 0.7);
    gg.addColorStop(0, '#FFD666');
    gg.addColorStop(1, 'rgba(255,214,102,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(cx - w * 0.7, y - w * 0.35, w * 1.4, w * 0.8);
    ctx.restore();
  }
}

/** Draw the marquee group; intensity[i] in 0..1 per digit. t drives bulb twinkle. */
export function drawMarquee(
  ctx: CanvasRenderingContext2D,
  set: MarqueeSet,
  intensities: number[],
  t: number,
  opts: MarqueeDrawOptions = {},
): void {
  // floor reflection
  if (opts.reflectionY !== undefined) {
    const avg = intensities.reduce((a, b) => a + b, 0) / intensities.length;
    if (avg > 0.01) {
      ctx.save();
      ctx.globalAlpha = (opts.reflectionAlpha ?? 0.35) * avg;
      ctx.drawImage(
        set.reflection,
        set.bounds.x - set.reflectionPad + 2,
        opts.reflectionY,
        set.bounds.width + set.reflectionPad * 2 - 4,
        set.bounds.height * 0.6,
      );
      ctx.restore();
    }
  }

  for (let i = 0; i < set.digits.length; i++) {
    drawStand(ctx, set.digits[i], intensities[i] ?? 0);
  }
  for (let i = 0; i < set.digits.length; i++) {
    const d = set.digits[i];
    ctx.drawImage(d.unlit, d.rect.x - d.pad, d.rect.y - d.pad);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < set.digits.length; i++) {
    const k = intensities[i];
    if (k <= 0.003) continue;
    const d = set.digits[i];
    ctx.globalAlpha = Math.min(1, k);
    ctx.drawImage(d.lit, d.rect.x - d.pad, d.rect.y - d.pad);
  }
  // bulb twinkle overlay
  for (let i = 0; i < set.digits.length; i++) {
    const k = intensities[i];
    if (k <= 0.05) continue;
    for (const b of set.digits[i].bulbs) {
      const tw = 0.5 + 0.5 * Math.sin(t * b.speed + b.phase);
      ctx.globalAlpha = k * tw * 0.28;
      const r = b.r * (1.8 + tw * 0.8);
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
      g.addColorStop(0, 'rgba(255,240,190,0.8)');
      g.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = g;
      ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);
    }
  }
  ctx.restore();
}
