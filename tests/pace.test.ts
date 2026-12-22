import { describe, expect, it } from 'vitest';
import { FULL, QUIET, pacer } from '../src/game/pace';

/** Frames drawn a second on a screen of `hz`, whose clock is off by up to `shake` milliseconds, and the longest wait between two. */
function play(hz: number, rate: number, shake = 0.4) {
  const wanted = pacer(), drawn: number[] = [];
  for (let i = 0; i < hz * 10; i++) { const now = 5000 + (i * 1000) / hz + shake * Math.sin(i * 12.9898); if (wanted(now, rate)) drawn.push(now); }
  return { fps: drawn.length / 10, wait: Math.max(...drawn.slice(1).map((t, i) => t - drawn[i])) };
}

describe('pace', () => {
  it('draws every frame a screen of up to 120 Hz offers, and never misses one', () => {
    for (const hz of [60, 90, 119.88, 120, 120.5]) {
      const { fps, wait } = play(hz, FULL);
      expect(fps).toBeGreaterThan(hz - 1);
      expect(wait).toBeLessThan(1000 / hz + 1);
    }
  });
  it('holds faster screens to about 120 a second', () => {
    for (const hz of [144, 165, 240, 360, 1000]) expect(Math.abs(play(hz, FULL).fps - 120), `${hz} Hz`).toBeLessThan(3);
  });
  it('drops to 30 a second, and picks up again at once', () => {
    for (const hz of [60, 120, 240]) expect(Math.abs(play(hz, QUIET).fps - 30), `${hz} Hz`).toBeLessThan(1);
    const wanted = pacer();
    expect(wanted(1000, QUIET)).toBe(true);
    expect(wanted(1008.4, QUIET)).toBe(false);
    expect(wanted(1016.7, FULL)).toBe(false);
    expect(wanted(1025, FULL)).toBe(true);
  });
});
