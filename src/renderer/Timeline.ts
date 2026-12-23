/** Timeline helpers: deterministic, pure functions of time. */

export const DURATION = 6;

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Progress of t inside [t0, t1], clamped to 0..1. */
export function seg(t: number, t0: number, t1: number): number {
  return clamp01((t - t0) / (t1 - t0));
}

export function easeOutCubic(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}

export function easeInOutCubic(p: number): number {
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

export function easeOutQuad(p: number): number {
  return 1 - (1 - p) * (1 - p);
}

export function easeInQuad(p: number): number {
  return p * p;
}

export function easeOutBack(p: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

export function lerp(a: number, b: number, p: number): number {
  return a + (b - a) * p;
}

/** Loop-safe wrap of time into [0, duration). */
export function wrapTime(t: number, duration: number = DURATION): number {
  const m = t % duration;
  return m < 0 ? m + duration : m;
}

/** Cubic bezier evaluation. */
export function cubicBezier(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

/** Approximate bezier length by sampling. */
export function bezierLength(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  samples = 40,
): number {
  let len = 0;
  let prev = cubicBezier(p0, p1, p2, p3, 0);
  for (let i = 1; i <= samples; i++) {
    const pt = cubicBezier(p0, p1, p2, p3, i / samples);
    len += Math.hypot(pt.x - prev.x, pt.y - prev.y);
    prev = pt;
  }
  return len;
}
