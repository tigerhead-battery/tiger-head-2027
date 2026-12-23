import type { AssetSet, Placement, Rect } from '../types';
import { CARD_TAGLINE, BRAND_NAME, BRAND_SLOGAN } from '../data/i18n';
import { DIGIT_FONT_STACK } from './numbers';

export const DESIGN_W = 1080;
export const DESIGN_H = 1080;

/** Fit an image into a placement rect keeping its aspect ratio. */
export function fitRect(
  img: HTMLImageElement,
  placement: Placement,
): Rect {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  let w = placement.width;
  let h = (w * ih) / iw;
  if (placement.maxHeight && h > placement.maxHeight) {
    h = placement.maxHeight;
    w = (h * iw) / ih;
  }
  return { x: placement.x, y: placement.y, width: w, height: h };
}

/** Soft ellipse ground shadow. */
export function drawShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.28,
): void {
  ctx.save();
  const g = ctx.createRadialGradient(cx, y, 0, cx, y, rx);
  g.addColorStop(0, `rgba(20,16,40,${alpha})`);
  g.addColorStop(0.7, `rgba(20,16,40,${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(20,16,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Product layer: shadow + aspect-preserved image. Returns the drawn rect. */
export function drawProduct(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  placement: Placement,
  shadowAlpha = 0.3,
): Rect {
  const r = fitRect(img, placement);
  drawShadow(ctx, r.x + r.width / 2, r.y + r.height + 14, r.width * 0.52, 20, shadowAlpha);
  ctx.drawImage(img, r.x, r.y, r.width, r.height);
  return r;
}

/** Mascot layer: gentle idle bob + floor contact shadow + soft reflection. */
export function drawMascot(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cfg: { x: number; y: number; width: number },
  t: number,
): Rect {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const w = cfg.width;
  const h = (w * ih) / iw;
  const bob = Math.sin(t * 1.4) * 3.5;
  const r: Rect = { x: cfg.x, y: cfg.y + bob, width: w, height: h };
  drawShadow(ctx, cfg.x + w / 2, cfg.y + h + 8, w * 0.44, 14, 0.4);
  // soft floor reflection
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.translate(0, 2 * (cfg.y + h) + 6);
  ctx.scale(1, -1);
  ctx.drawImage(img, cfg.x, cfg.y, w, h);
  ctx.restore();
  ctx.drawImage(img, r.x, r.y, r.width, r.height);
  return r;
}

import { drawPlatform } from './backgrounds';

/** Product on the red gala platform. Returns the drawn product rect. */
export function drawProductWithPlatform(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  placement: Placement,
  platform = true,
): Rect {
  const r = fitRect(img, placement);
  if (platform) {
    drawPlatform(ctx, r.x + r.width / 2, r.y + r.height - 6, Math.max(180, r.width * 1.18));
  } else {
    drawShadow(ctx, r.x + r.width / 2, r.y + r.height + 10, r.width * 0.5, 18, 0.35);
  }
  ctx.drawImage(img, r.x, r.y, r.width, r.height);
  return r;
}

export interface BrandingOptions {
  title?: string;
  titleColor?: string;
  taglineColor?: string;
  sloganColor?: string;
  dark?: boolean;
}

function shadeColor(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const r = Math.min(255, Math.max(0, parseInt(h.slice(0, 2), 16) + amt));
  const g = Math.min(255, Math.max(0, parseInt(h.slice(2, 4), 16) + amt));
  const b = Math.min(255, Math.max(0, parseInt(h.slice(4, 6), 16) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/** Branding layer: official logo + Happy New Year + blessing + slogan. */
export function drawBranding(
  ctx: CanvasRenderingContext2D,
  assets: AssetSet,
  opts: BrandingOptions = {},
): void {
  const titleColor = opts.titleColor ?? '#FFF6E0';
  const taglineColor = opts.taglineColor ?? 'rgba(255,246,224,0.92)';
  const sloganColor = opts.sloganColor ?? 'rgba(255,246,224,0.75)';

  // full brand strip (all five brand logos) on a soft cream plate
  const logo = assets.logo;
  const lh = 50;
  const lw = (lh * (logo.naturalWidth || logo.width)) / (logo.naturalHeight || logo.height);
  ctx.save();
  const padX = 14;
  const padY = 11;
  const bx = 40;
  const by = 36;
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#FFF9EA';
  ctx.beginPath();
  ctx.roundRect(bx, by, lw + padX * 2, lh + padY * 2, 18);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.drawImage(logo, bx + padX, by + padY, lw, lh);
  ctx.restore();

  // Happy New Year
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 62px ${DIGIT_FONT_STACK}`;
  const tx = 632;
  const ty = 88;
  ctx.shadowColor = 'rgba(60,30,0,0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  const grad = ctx.createLinearGradient(tx - 220, ty - 30, tx + 220, ty + 30);
  if (opts.dark) {
    grad.addColorStop(0, shadeColor(titleColor, 30));
    grad.addColorStop(0.5, titleColor);
    grad.addColorStop(1, shadeColor(titleColor, -18));
  } else {
    grad.addColorStop(0, '#FFE9A8');
    grad.addColorStop(0.5, titleColor);
    grad.addColorStop(1, '#FFC65C');
  }
  ctx.fillStyle = grad;
  ctx.fillText(opts.title ?? 'Happy New Year', tx, ty);
  ctx.restore();

  // bottom blessing
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 30px ${DIGIT_FONT_STACK}`;
  ctx.fillStyle = taglineColor;
  ctx.fillText(CARD_TAGLINE, 540, 992);
  ctx.font = `700 26px ${DIGIT_FONT_STACK}`;
  ctx.fillStyle = sloganColor;
  ctx.fillText(`${BRAND_NAME} · ${BRAND_SLOGAN}`, 540, 1036);
  ctx.restore();
}
