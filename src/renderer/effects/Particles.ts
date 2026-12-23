/** Shared pre-rendered particle sprites + deterministic helpers. */

let softCircleCache: HTMLCanvasElement | null = null;
let starCache: HTMLCanvasElement | null = null;
let puffCache: HTMLCanvasElement[] | null = null;

/** Soft radial-gradient circle (white), tinted by caller via globalAlpha/composite. */
export function softCircleSprite(size = 64): HTMLCanvasElement {
  if (softCircleCache && softCircleCache.width === size) return softCircleCache;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  softCircleCache = c;
  return c;
}

/** Four-point sparkle star sprite. */
export function starSprite(size = 48): HTMLCanvasElement {
  if (starCache && starCache.width === size) return starCache;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const s = size / 2;
  ctx.translate(s, s);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,244,200,0.9)');
  g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(0, -s * 0.18, s, 0);
  ctx.quadraticCurveTo(s * 0.18, 0, 0, s);
  ctx.quadraticCurveTo(0, s * 0.18, -s, 0);
  ctx.quadraticCurveTo(-s * 0.18, 0, 0, -s);
  ctx.fill();
  starCache = c;
  return c;
}

/** Cloud puff sprite variants (soft white blobs with subtle bottom shading). */
export function cloudPuffSprites(): HTMLCanvasElement[] {
  if (puffCache) return puffCache;
  const out: HTMLCanvasElement[] = [];
  const sizes = [72, 96, 128];
  for (const size of sizes) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const s = size / 2;
    // main body
    let g = ctx.createRadialGradient(s, s * 0.86, s * 0.1, s, s, s);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.55, 'rgba(250,253,255,0.82)');
    g.addColorStop(0.85, 'rgba(228,240,252,0.35)');
    g.addColorStop(1, 'rgba(220,235,250,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s, s, s * 0.98, 0, Math.PI * 2);
    ctx.fill();
    // top highlight
    g = ctx.createRadialGradient(s * 0.8, s * 0.62, 0, s * 0.8, s * 0.62, s * 0.6);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s * 0.8, s * 0.62, s * 0.6, 0, Math.PI * 2);
    ctx.fill();
    out.push(c);
  }
  puffCache = out;
  return out;
}

/** Tinted stamp of a sprite. */
export function stamp(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  rotation = 0,
): void {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.scale(scale, scale);
  ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
  ctx.restore();
}
