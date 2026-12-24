import { expect, test } from '@playwright/test';
import { PLAYBACK_DURATION, designTime, frameTick } from '../src/poster/posterTiming';

test('retiming preserves every part of the original eight-second animation', () => {
  expect(PLAYBACK_DURATION).toBe(7.4);
  for (const cue of [0, 0.7, 1.68, 3.3, 4, 4.85, 6.5, 7.65, 7.97, 8]) {
    expect(designTime(cue * 7.4 / 8)).toBeCloseTo(cue, 10);
  }
});

for (const [fps, units, count, total] of [[12, 100, 89, 740], [30, 1_000_000, 222, 7_400_000]]) {
  test('export at ' + fps + ' fps lasts exactly one loop without accumulated rounding', () => {
    const frames = Math.round(PLAYBACK_DURATION * fps);
    expect(frames).toBe(count);
    const ticks = Array.from({ length: frames + 1 }, (_, i) => frameTick(i, frames, units));
    expect(ticks[0]).toBe(0);
    expect(ticks[frames]).toBe(total);
    const deltas = ticks.slice(1).map((tick, i) => tick - ticks[i]);
    expect(Math.min(...deltas)).toBe(Math.floor(total / frames));
    expect(Math.max(...deltas)).toBe(Math.ceil(total / frames));
  });
}
