import type { WireConfig } from '../../types';
import { cubicBezier } from '../Timeline';
import { mulberry32, hashSeed } from '../../utils/prng';
import { softCircleSprite, starSprite } from './Particles';

/** Draw the golden energy cable between product and numerals (gala style). */
export function drawWire(
  ctx: CanvasRenderingContext2D,
  wire: WireConfig,
  alpha = 1,
  color = '#D9982B',
): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  // shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(wire.from.x, wire.from.y + 4);
  ctx.bezierCurveTo(wire.cp1.x, wire.cp1.y + 4, wire.cp2.x, wire.cp2.y + 4, wire.to.x, wire.to.y + 4);
  ctx.stroke();
  // glow pass
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255,200,90,0.4)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(wire.from.x, wire.from.y);
  ctx.bezierCurveTo(wire.cp1.x, wire.cp1.y, wire.cp2.x, wire.cp2.y, wire.to.x, wire.to.y);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  // cable body
  ctx.strokeStyle = color;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(wire.from.x, wire.from.y);
  ctx.bezierCurveTo(wire.cp1.x, wire.cp1.y, wire.cp2.x, wire.cp2.y, wire.to.x, wire.to.y);
  ctx.stroke();
  // cable highlight
  ctx.strokeStyle = 'rgba(255,236,180,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(wire.from.x, wire.from.y - 2);
  ctx.bezierCurveTo(wire.cp1.x, wire.cp1.y - 2, wire.cp2.x, wire.cp2.y - 2, wire.to.x, wire.to.y - 2);
  ctx.stroke();
  // plug ends
  ctx.fillStyle = '#B57E1C';
  ctx.strokeStyle = 'rgba(60,36,6,0.5)';
  ctx.lineWidth = 2;
  for (const p of [wire.from, wire.to]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F5C85C';
    ctx.beginPath();
    ctx.arc(p.x - 1.5, p.y - 1.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#B57E1C';
  }
  ctx.restore();
}

export interface CurrentDrawOptions {
  /** 0..1 travel progress of the energy pulse along the wire. */
  progress: number;
  t: number;
  seed?: number;
  color?: string;
  intensity?: number;
}

/**
 * Golden energy pulse travelling along the bezier wire:
 * moving bright head + fading trail + spark particles + arrival flash.
 */
export function drawElectricCurrent(
  ctx: CanvasRenderingContext2D,
  wire: WireConfig,
  opts: CurrentDrawOptions,
): void {
  const { progress, t } = opts;
  if (progress <= 0.001) return;
  const seed = opts.seed ?? 7;
  const intensity = opts.intensity ?? 1;
  const head = Math.min(1, progress);
  const soft = softCircleSprite(64);
  const star = starSprite(48);
  const rnd = mulberry32(hashSeed(seed, 'current'));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // trail: N points behind the head with decreasing alpha
  const trailLen = 0.32;
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const u = head - (trailLen * i) / steps;
    if (u <= 0) break;
    const p = cubicBezier(wire.from, wire.cp1, wire.cp2, wire.to, u);
    const k = 1 - i / steps;
    const jitter = Math.sin(t * 22 + i * 2.3) * 2.2 * k;
    const size = (10 + 26 * k) * intensity;
    ctx.globalAlpha = 0.5 * k * k * intensity;
    ctx.drawImage(soft, p.x - size / 2, p.y - size / 2 + jitter, size, size);
  }

  // spark particles along the travelled section
  const sparkCount = Math.floor(18 * Math.min(1, head * 2));
  for (let i = 0; i < sparkCount; i++) {
    const u = rnd() * head;
    const p = cubicBezier(wire.from, wire.cp1, wire.cp2, wire.to, u);
    const a = rnd() * Math.PI * 2;
    const r = 6 + rnd() * 16;
    const drift = ((t * (0.5 + rnd())) + rnd() * 10) % 1;
    const x = p.x + Math.cos(a) * r * drift * 2;
    const y = p.y + Math.sin(a) * r * drift * 2 - drift * 14;
    const alpha = (1 - drift) * 0.8 * intensity * (rnd() > 0.5 ? 1 : 0.4);
    const s = 4 + rnd() * 7;
    ctx.globalAlpha = alpha;
    ctx.drawImage(star, x - s / 2, y - s / 2, s, s);
  }

  // bright head
  const hp = cubicBezier(wire.from, wire.cp1, wire.cp2, wire.to, head);
  const headPulse = 1 + 0.18 * Math.sin(t * 30);
  const hs = 34 * headPulse * intensity;
  ctx.globalAlpha = Math.min(1, 0.95 * intensity);
  ctx.drawImage(soft, hp.x - hs / 2, hp.y - hs / 2, hs, hs);
  const core = 12 * headPulse * intensity;
  ctx.globalAlpha = 1;
  ctx.drawImage(star, hp.x - core, hp.y - core, core * 2, core * 2);

  // arrival flash
  if (progress >= 0.995) {
    const flashT = Math.min(1, (progress - 0.995) / 0.005);
    const fs = 60 + 30 * flashT;
    ctx.globalAlpha = 0.9 * (1 - flashT * 0.4) * intensity;
    ctx.drawImage(star, wire.to.x - fs / 2, wire.to.y - fs / 2, fs, fs);
  }
  ctx.restore();
}
