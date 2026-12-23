import type { LightEffectConfig } from '../../types';
import { mulberry32, hashSeed } from '../../utils/prng';
import { clamp01 } from '../Timeline';
import { softCircleSprite } from './Particles';

export interface BeamMask {
  canvas: HTMLCanvasElement;
  source: { x: number; y: number };
  direction: number;
  length: number;
}

function beamPolygon(
  source: { x: number; y: number },
  direction: number,
  angle: number,
  length: number,
): { x: number; y: number }[] {
  const a0 = direction - angle / 2;
  const a1 = direction + angle / 2;
  return [
    source,
    { x: source.x + Math.cos(a0) * length, y: source.y + Math.sin(a0) * length },
    { x: source.x + Math.cos(a1) * length, y: source.y + Math.sin(a1) * length },
  ];
}

/** Pre-render the full-length soft beam mask (white = light). */
export function buildBeamMask(
  cfg: LightEffectConfig,
  canvasW: number,
  canvasH: number,
): BeamMask {
  const c = document.createElement('canvas');
  c.width = canvasW;
  c.height = canvasH;
  const ctx = c.getContext('2d')!;
  const poly = beamPolygon(cfg.source, cfg.direction, cfg.beamAngle, cfg.beamLength);
  const endX = cfg.source.x + Math.cos(cfg.direction) * cfg.beamLength;
  const endY = cfg.source.y + Math.sin(cfg.direction) * cfg.beamLength;
  const grad = ctx.createLinearGradient(cfg.source.x, cfg.source.y, endX, endY);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0.25)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(poly[0].x, poly[0].y);
  ctx.lineTo(poly[1].x, poly[1].y);
  ctx.lineTo(poly[2].x, poly[2].y);
  ctx.closePath();
  ctx.fill();
  // soften edges
  const soft = document.createElement('canvas');
  soft.width = canvasW;
  soft.height = canvasH;
  const sctx = soft.getContext('2d')!;
  sctx.filter = 'blur(14px)';
  sctx.drawImage(c, 0, 0);
  sctx.filter = 'none';
  sctx.globalAlpha = 0.9;
  sctx.drawImage(c, 0, 0);
  return { canvas: soft, source: cfg.source, direction: cfg.direction, length: cfg.beamLength };
}

/** Mask limited to a given reach (0..1 along the beam), with soft tip. */
export function maskWithReach(mask: BeamMask, reach: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = mask.canvas.width;
  c.height = mask.canvas.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(mask.canvas, 0, 0);
  if (reach < 1) {
    const tipX = mask.source.x + Math.cos(mask.direction) * mask.length * reach;
    const tipY = mask.source.y + Math.sin(mask.direction) * mask.length * reach;
    ctx.globalCompositeOperation = 'destination-in';
    const g = ctx.createLinearGradient(mask.source.x, mask.source.y, tipX, tipY);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(Math.max(0.01, 0.96), 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

/**
 * Darkness overlay cut by the beam mask.
 * Returns nothing; draws the dark layer onto ctx.
 */
export function drawDarknessWithBeam(
  ctx: CanvasRenderingContext2D,
  mask: BeamMask,
  reach: number,
  darkness: number,
  canvasW: number,
  canvasH: number,
  darkColor = 'rgba(8,12,38,0.94)',
): void {
  if (darkness <= 0) return;
  const layer = document.createElement('canvas');
  layer.width = canvasW;
  layer.height = canvasH;
  const lctx = layer.getContext('2d')!;
  lctx.fillStyle = darkColor;
  lctx.globalAlpha = darkness;
  lctx.fillRect(0, 0, canvasW, canvasH);
  lctx.globalAlpha = 1;
  if (reach > 0.01) {
    lctx.globalCompositeOperation = 'destination-out';
    const m = maskWithReach(mask, reach);
    lctx.drawImage(m, 0, 0);
    // source glow hole
    const s = softCircleSprite(64);
    lctx.drawImage(s, mask.source.x - 60, mask.source.y - 60, 120, 120);
  }
  ctx.drawImage(layer, 0, 0);
}

/** Visible volumetric beam (additive). reach in 0..1. */
export function drawVolumetricBeam(
  ctx: CanvasRenderingContext2D,
  cfg: LightEffectConfig,
  reach: number,
  t: number,
): void {
  if (reach <= 0.01) return;
  const len = cfg.beamLength * reach;
  const layers = [
    { angle: cfg.beamAngle * 1.05, alpha: 0.1 },
    { angle: cfg.beamAngle * 0.7, alpha: 0.16 },
    { angle: cfg.beamAngle * 0.38, alpha: 0.22 },
  ];
  const endX = cfg.source.x + Math.cos(cfg.direction) * len;
  const endY = cfg.source.y + Math.sin(cfg.direction) * len;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const layer of layers) {
    const poly = beamPolygon(cfg.source, cfg.direction, layer.angle, len);
    const grad = ctx.createLinearGradient(cfg.source.x, cfg.source.y, endX, endY);
    grad.addColorStop(0, hexA(cfg.color, layer.alpha));
    grad.addColorStop(0.7, hexA(cfg.color, layer.alpha * 0.55));
    grad.addColorStop(1, hexA(cfg.color, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    ctx.lineTo(poly[1].x, poly[1].y);
    ctx.lineTo(poly[2].x, poly[2].y);
    ctx.closePath();
    ctx.fill();
  }
  // dust particles inside the beam
  const rnd = mulberry32(hashSeed('beam-dust'));
  const soft = softCircleSprite(32);
  for (let i = 0; i < 26; i++) {
    const u = rnd();
    const wob = rnd() * Math.PI * 2;
    const drift = ((t * 0.05 * (0.5 + rnd())) + u) % 1;
    const dist = drift * len;
    const spread = (dist / len) * (cfg.beamAngle / 2);
    const ang = cfg.direction + (rnd() - 0.5) * spread * 1.7;
    const x = cfg.source.x + Math.cos(ang) * dist + Math.sin(t * 0.8 + wob) * 3;
    const y = cfg.source.y + Math.sin(ang) * dist + Math.cos(t * 0.6 + wob) * 3;
    const tw = 0.3 + 0.7 * Math.pow(Math.sin(t * (0.7 + rnd()) + wob) * 0.5 + 0.5, 2);
    const s = 3 + rnd() * 5;
    ctx.globalAlpha = 0.35 * tw * Math.min(1, reach * 1.4);
    ctx.drawImage(soft, x - s, y - s, s * 2, s * 2);
  }
  ctx.restore();
}

/** LED source flare. */
export function drawLedFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  intensity: number,
  t: number,
  color = '#FFE9B0',
): void {
  if (intensity <= 0.01) return;
  const soft = softCircleSprite(64);
  const pulse = 1 + 0.08 * Math.sin(t * 9);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  let s = 90 * pulse * intensity;
  ctx.globalAlpha = 0.5 * intensity;
  ctx.drawImage(soft, x - s / 2, y - s / 2, s, s);
  s = 40 * pulse * intensity;
  ctx.globalAlpha = 0.9 * intensity;
  ctx.drawImage(soft, x - s / 2, y - s / 2, s, s);
  // cross flare
  ctx.globalAlpha = 0.65 * intensity;
  ctx.strokeStyle = hexA(color, 0.8 * intensity);
  ctx.lineWidth = 2;
  const l = 46 * pulse;
  ctx.beginPath();
  ctx.moveTo(x - l, y);
  ctx.lineTo(x + l, y);
  ctx.moveTo(x, y - l);
  ctx.lineTo(x, y + l);
  ctx.stroke();
  ctx.restore();
}

function hexA(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${clamp01(alpha)})`;
}
