/** A short incandescent warm-up with slightly different thermal inertia per bulb. */
function smooth(x: number): number {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
}

export function bulbIntensity(t: number, progress: number, seed: number): number {
  const start = 1.68 + progress * 2.92;
  const warm = smooth((t - start) / (0.19 + seed * 0.08));
  const cool = smooth((t - 7.19 - progress * 0.12) / 0.62);
  return warm * (1 - cool);
}
