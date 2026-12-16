import { describe, expect, it } from 'vitest';
import { WheelReader, wheelSource } from '../src/game/wheel';

const ev = (deltaX: number, deltaY: number, wheelDeltaY?: number, deltaMode = 0) => ({ deltaX, deltaY, deltaMode, wheelDeltaY });
describe('wheel source', () => {
  it('recognises mouse wheels', () => {
    expect(wheelSource(ev(0, 100, -120))).toBe('wheel'); // Chrome, Windows
    expect(wheelSource(ev(0, 4.000244140625, -120))).toBe('wheel'); // Chrome, macOS
    expect(wheelSource(ev(0, 3, undefined, 1))).toBe('wheel'); // Firefox, lines
  });
  it('recognises touchpads', () => {
    expect(wheelSource(ev(0, 2, -6))).toBe('touchpad');
    expect(wheelSource(ev(0, 40, -120))).toBe('touchpad'); // fast swipe that lands on 120
    expect(wheelSource(ev(-7, 12, -36))).toBe('touchpad');
    expect(wheelSource(ev(0, 3))).toBe('touchpad');
  });
  it('does not change its mind during a gesture', () => {
    const r = new WheelReader();
    expect(r.read(ev(0, 5, -15), 0)).toBe('touchpad');
    expect(r.read(ev(0, 100, -120), 20)).toBe('touchpad');
    expect(r.read(ev(0, 100, -120), 900)).toBe('wheel');
  });
});
