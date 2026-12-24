import { expect, test } from '@playwright/test';
import { bulbIntensity } from '../src/poster/bulbTiming';

const positions = [0, 0.25, 0.5, 0.75, 1];
const seeds = [0, 0.5, 1];

test('bulbs start dark, hold full brightness and reset before looping', () => {
  for (const position of positions) {
    for (const seed of seeds) {
      const sample = (t: number) => bulbIntensity(t, position, seed);
      expect([0, 0.35, 0.7, 7.95, 8].map(sample)).toEqual([0, 0, 0, 0, 0]);
      expect([5, 5.75, 6.5].map(sample)).toEqual([1, 1, 1]);
    }
  }
});

test('bulbs warm up in sequence without flashes or abrupt on/off transitions', () => {
  for (const seed of seeds) {
    const midpoints = positions.map(position => {
      const frames = Array.from({ length: 241 }, (_, i) => bulbIntensity(i / 30, position, seed));
      expect(frames.every(v => v >= 0 && v <= 1)).toBe(true);
      expect(frames.slice(1, 151).every((v, i) => v >= frames[i])).toBe(true);
      expect(frames.slice(196).every((v, i) => v <= frames[i + 195])).toBe(true);
      const inTransition = (v: number) => v > 0 && v < 1;
      expect(frames.slice(0, 150).filter(inTransition).length).toBeGreaterThan(1);
      expect(frames.slice(195).filter(inTransition).length).toBeGreaterThan(1);
      return frames.findIndex(v => v >= 0.5);
    });
    expect(midpoints.slice(1).every((frame, i) => frame > midpoints[i])).toBe(true);
  }
});
