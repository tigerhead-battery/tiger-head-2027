/** Scene keyframes remain on the original eight-second timeline. */
export const DESIGN_DURATION = 8;
export const PLAYBACK_DURATION = 7.4;

export function designTime(seconds: number): number {
  return (seconds / PLAYBACK_DURATION) * DESIGN_DURATION;
}

/** Round absolute frame boundaries so quantization cannot shorten the loop. */
export function frameTick(index: number, frames: number, unitsPerSecond: number): number {
  return Math.round((index / frames) * PLAYBACK_DURATION * unitsPerSecond);
}
