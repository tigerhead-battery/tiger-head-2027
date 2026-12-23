import type { SceneId } from '../types';
import { mulberry32, hashSeed } from '../utils/prng';

const W = 1080;
const H = 1080;

/** Floor line of the gala stage (design coords). */
export const FLOOR_Y = 800;

type Ctx = CanvasRenderingContext2D;

function canvas(): { c: HTMLCanvasElement; ctx: Ctx } {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return { c, ctx: c.getContext('2d')! };
}

function skyGradient(ctx: Ctx, stops: [number, string][], y1 = H): void {
  const g = ctx.createLinearGradient(0, 0, 0, y1);
  for (const [p, col] of stops) g.addColorStop(p, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, y1);
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function star4(ctx: Ctx, x: number, y: number, s: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(0, -s * 0.18, s, 0);
  ctx.quadraticCurveTo(s * 0.18, 0, 0, s);
  ctx.quadraticCurveTo(0, s * 0.18, -s, 0);
  ctx.quadraticCurveTo(-s * 0.18, 0, 0, -s);
  ctx.fill();
  ctx.restore();
}

function glowDot(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/* -------------------- gala stage building blocks -------------------- */

/** Static golden firework bursts painted into the sky. */
function paintedFireworks(ctx: Ctx, seed: string, count: number): void {
  const rnd = mulberry32(hashSeed(seed));
  for (let b = 0; b < count; b++) {
    const cx = 120 + rnd() * (W - 240);
    const cy = 60 + rnd() * 300;
    const rays = 22 + Math.floor(rnd() * 10);
    const len = 40 + rnd() * 60;
    const hue = rnd() > 0.3 ? '#FFD666' : '#FF9D36';
    ctx.save();
    ctx.strokeStyle = hue;
    ctx.lineCap = 'round';
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + rnd() * 0.2;
      const l = len * (0.7 + rnd() * 0.5);
      ctx.globalAlpha = 0.35 + rnd() * 0.45;
      ctx.lineWidth = 1.4 + rnd() * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * l * 0.25, cy + Math.sin(a) * l * 0.25);
      ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l);
      ctx.stroke();
    }
    // core
    glowDot(ctx, cx, cy, 16, '#FFF3C4', 0.9);
    ctx.restore();
  }
}

/** Falling gold confetti ribbons (static, deterministic). */
function paintedConfetti(ctx: Ctx, seed: string, count: number): void {
  const rnd = mulberry32(hashSeed(seed));
  for (let i = 0; i < count; i++) {
    const x = rnd() * W;
    const y = rnd() * 760;
    const len = 14 + rnd() * 16;
    const rot = rnd() * Math.PI * 2;
    const hue = rnd() > 0.25 ? '#FFD666' : '#FFF0C0';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.55 + rnd() * 0.4;
    ctx.strokeStyle = hue;
    ctx.lineWidth = 3.2 + rnd() * 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.quadraticCurveTo(0, len * 0.35, len / 2, 0);
    ctx.stroke();
    ctx.restore();
  }
}

function smallStars(ctx: Ctx, seed: string, count: number, maxY: number): void {
  const rnd = mulberry32(hashSeed(seed));
  for (let i = 0; i < count; i++) {
    star4(ctx, rnd() * W, rnd() * maxY, 1.2 + rnd() * 2.4, '#FFF6D8', 0.2 + rnd() * 0.45);
  }
}

/** Reflective dark gala floor with golden sheen. */
function galaFloor(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
  g.addColorStop(0, '#1A2452');
  g.addColorStop(0.25, '#141C42');
  g.addColorStop(1, '#080C24');
  ctx.fillStyle = g;
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  // horizon highlight
  const hg = ctx.createLinearGradient(0, FLOOR_Y, 0, FLOOR_Y + 40);
  hg.addColorStop(0, 'rgba(255,214,120,0.18)');
  hg.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, FLOOR_Y, W, 40);
  // golden sheen pools under the numeral area
  const sheen = ctx.createRadialGradient(760, FLOOR_Y + 30, 0, 760, FLOOR_Y + 30, 420);
  sheen.addColorStop(0, 'rgba(255,196,90,0.16)');
  sheen.addColorStop(1, 'rgba(255,196,90,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(340, FLOOR_Y, W - 340, H - FLOOR_Y);
  const sheen2 = ctx.createRadialGradient(240, FLOOR_Y + 24, 0, 240, FLOOR_Y + 24, 300);
  sheen2.addColorStop(0, 'rgba(255,196,90,0.1)');
  sheen2.addColorStop(1, 'rgba(255,196,90,0)');
  ctx.fillStyle = sheen2;
  ctx.fillRect(0, FLOOR_Y, 560, H - FLOOR_Y);
}

function galaSky(ctx: Ctx, seed: string, fireworks: number, confetti: number): void {
  skyGradient(ctx, [
    [0, '#0A1238'],
    [0.5, '#101C4C'],
    [0.8, '#16265E'],
    [1, '#1D3070'],
  ]);
  smallStars(ctx, seed + '-stars', 70, 500);
  paintedFireworks(ctx, seed + '-fw', fireworks);
  paintedConfetti(ctx, seed + '-conf', confetti);
}

/* ------------------------------ scenes ------------------------------ */

/** Unified gala night stage — power products (garden/garage/campsite). */
function paintGala(seed: string): HTMLCanvasElement {
  const { c, ctx } = canvas();
  galaSky(ctx, seed, 5, 26);
  galaFloor(ctx);
  return c;
}

/** Fan scene: gala night sky with drifting clouds along the horizon. */
function paintMeadow(): HTMLCanvasElement {
  const { c, ctx } = canvas();
  galaSky(ctx, 'fan', 3, 20);
  // horizon clouds
  const rnd = mulberry32(hashSeed('fan-clouds'));
  for (let i = 0; i < 6; i++) {
    const x = rnd() * W;
    const y = 620 + rnd() * 140;
    const s = 60 + rnd() * 70;
    cloudShape(ctx, x, y, s, 'rgba(190,214,245,0.28)');
  }
  galaFloor(ctx);
  return c;
}

function cloudShape(ctx: Ctx, x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.6, 0, Math.PI * 2);
  ctx.arc(x + s * 0.55, y - s * 0.22, s * 0.5, 0, Math.PI * 2);
  ctx.arc(x + s * 1.05, y, s * 0.55, 0, Math.PI * 2);
  ctx.arc(x + s * 0.5, y + s * 0.12, s * 0.62, 0, Math.PI * 2);
  ctx.fill();
}

/** Clip light: same gala stage (dark room feel comes from the overlay). */
function paintCabin(): HTMLCanvasElement {
  const { c, ctx } = canvas();
  galaSky(ctx, 'cabin', 4, 22);
  galaFloor(ctx);
  return c;
}

/** Fufu: warm night bokeh + wooden table + kente placemat. */
function paintKitchen(): HTMLCanvasElement {
  const { c, ctx } = canvas();
  // deep warm night
  skyGradient(ctx, [
    [0, '#170F2E'],
    [0.5, '#241640'],
    [1, '#33204E'],
  ]);
  // warm bokeh lights
  const rnd = mulberry32(hashSeed('bokeh'));
  for (let i = 0; i < 16; i++) {
    const col = rnd() > 0.4 ? '#FFB35C' : '#FFD666';
    glowDot(ctx, rnd() * W, 40 + rnd() * 500, 14 + rnd() * 30, col, 0.08 + rnd() * 0.12);
  }
  smallStars(ctx, 'kitchen-stars', 40, 420);
  paintedFireworks(ctx, 'kitchen-fw', 3);
  // wooden table
  const tg = ctx.createLinearGradient(0, 760, 0, H);
  tg.addColorStop(0, '#8A5A30');
  tg.addColorStop(0.12, '#7A4E28');
  tg.addColorStop(1, '#4E3016');
  ctx.fillStyle = tg;
  ctx.fillRect(0, 760, W, H - 760);
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 3;
  for (let y = 806; y < H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // subtle wood grain
  ctx.strokeStyle = 'rgba(255,220,160,0.07)';
  ctx.lineWidth = 2;
  const wrnd = mulberry32(hashSeed('grain'));
  for (let i = 0; i < 22; i++) {
    const y = 770 + wrnd() * 300;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(300, y + wrnd() * 8 - 4, 700, y + wrnd() * 8 - 4, W, y);
    ctx.stroke();
  }
  // kente placemat under the bowl area
  drawKente(ctx, 545, 788, 360, 178);
  return c;
}

/** West-African kente cloth strip. */
function drawKente(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const colors = ['#C8452C', '#D9A441', '#3E7A5A', '#7A4A8C', '#2A2A6E'];
  const rnd = mulberry32(hashSeed('kente'));
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#A83A26';
  ctx.fillRect(x, y, w, h);
  let cx = x;
  while (cx < x + w) {
    const bw = 26 + rnd() * 40;
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(cx, y, bw * 0.55, h);
    // weave stripes
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    for (let yy = y + 8; yy < y + h; yy += 22) {
      ctx.fillRect(cx, yy, bw, 5);
    }
    cx += bw;
  }
  // fringe
  ctx.globalAlpha = 1;
  ctx.restore();
}

const PAINTERS: Record<SceneId, () => HTMLCanvasElement> = {
  garden: () => paintGala('garden'),
  garage: () => paintGala('garage'),
  campsite: () => paintGala('campsite'),
  meadow: paintMeadow,
  cabin: paintCabin,
  kitchen: paintKitchen,
};

const bgCache = new Map<SceneId, HTMLCanvasElement>();

/** Static scene background, painted once and cached. */
export function paintBackground(scene: SceneId): HTMLCanvasElement {
  let c = bgCache.get(scene);
  if (!c) {
    c = PAINTERS[scene]();
    bgCache.set(scene, c);
  }
  return c;
}

/** Red velvet + gold display platform drawn under a product. */
export function drawPlatform(ctx: Ctx, cx: number, baseY: number, width: number): void {
  const w = width;
  const h = Math.max(34, w * 0.16);
  // shadow on the floor
  const sg = ctx.createRadialGradient(cx, baseY + h, 0, cx, baseY + h, w * 0.7);
  sg.addColorStop(0, 'rgba(0,0,0,0.5)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + h, w * 0.66, h * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // gold trim ring (bottom)
  roundRect(ctx, cx - w / 2 - 6, baseY + h * 0.42, w + 12, h * 0.66, h * 0.3, '#C98A2B');
  // red cushion body
  const bodyGrad = ctx.createLinearGradient(0, baseY, 0, baseY + h);
  bodyGrad.addColorStop(0, '#E8534A');
  bodyGrad.addColorStop(0.5, '#C93230');
  bodyGrad.addColorStop(1, '#8F1D22');
  roundRect(ctx, cx - w / 2, baseY, w, h, h * 0.32, '');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, baseY, w, h, h * 0.32);
  ctx.fill();
  // cushion top highlight
  roundRect(ctx, cx - w / 2 + 8, baseY + 4, w - 16, h * 0.34, h * 0.16, 'rgba(255,150,140,0.5)');
  // gold rim line
  ctx.strokeStyle = '#F5C85C';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2 - 6, baseY + h * 0.42, w + 12, h * 0.66, h * 0.3);
  ctx.stroke();
}
