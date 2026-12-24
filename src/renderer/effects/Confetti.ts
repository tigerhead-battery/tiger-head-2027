import { mulberry32, hashSeed } from '../../utils/prng';

/** Falling gold confetti ribbons — deterministic in t. */
export function drawConfetti(
  ctx: CanvasRenderingContext2D,
  t: number,
  seed: number,
  count: number,
  alpha: number,
  duration = 6,
  area = { x: 0, y: 0, width: 1080, height: 820 },
): void {
  if (alpha <= 0.01) return;
  const rnd = mulberry32(hashSeed(seed, 'confetti'));
  const colors = ['#FFD666', '#FFF0C0', '#FF9D36', '#F5C85C'];
  ctx.save();
  ctx.lineCap = 'round';
  const span = area.height + 160;
  for (let i = 0; i < count; i++) {
    // integer falls per loop → positions are identical at t=0 and t=duration
    const falls = 1 + Math.floor(rnd() * 3);
    const cycle = ((t / duration) * falls * span + rnd() * 2000) % span - 80;
    const x = area.x + rnd() * area.width + Math.sin(t * (0.6 + rnd()) + rnd() * 6) * 26;
    const y = area.y + cycle;
    if (y < -40 || y > area.y + area.height + 40) continue;
    const len = 10 + rnd() * 14;
    const rot = t * (0.8 + rnd() * 1.6) + rnd() * 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha * (0.5 + rnd() * 0.5);
    ctx.strokeStyle = colors[Math.floor(rnd() * colors.length)];
    ctx.lineWidth = 2.6 + rnd() * 1.4;
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.quadraticCurveTo(0, len * 0.4, len / 2, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
