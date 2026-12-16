export type ScrollMode = 'auto' | 'pan' | 'zoom';
export type WheelSource = 'touchpad' | 'wheel';
export interface WheelLike { deltaX: number; deltaY: number; deltaMode: number; wheelDeltaY?: number }

/**
 * Browsers do not say what produced a wheel event. A notched mouse wheel reports lines, or whole
 * 120-unit clicks straight up or down; touchpads report small pixel steps, often with some sideways drift.
 */
export function wheelSource(e: WheelLike): WheelSource {
  if (e.deltaMode !== 0) return 'wheel';
  if (e.deltaX !== 0) return 'touchpad';
  const w = e.wheelDeltaY;
  if (!w) return Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 50 ? 'wheel' : 'touchpad';
  // Chrome and Safari scale touchpad pixels by exactly three, so a fast swipe can also land on a multiple of 120.
  return w % 120 === 0 && Math.abs(w + 3 * e.deltaY) > 0.01 ? 'wheel' : 'touchpad';
}

/** Keeps one verdict for a whole gesture, so a swipe never flips between panning and zooming. */
export class WheelReader {
  private last: { source: WheelSource; t: number } | null = null;
  read(e: WheelLike, now: number): WheelSource {
    let source = wheelSource(e);
    if (this.last && now - this.last.t < 250 && this.last.source !== source) {
      // Sideways movement settles it; otherwise the gesture keeps its first verdict.
      if (e.deltaX === 0 || e.deltaMode !== 0) source = this.last.source;
    }
    this.last = { source, t: now };
    return source;
  }
}

const KEY = 'immortal.scroll.v1';
export function loadScrollMode(): ScrollMode {
  try { const v = localStorage.getItem(KEY); if (v === 'pan' || v === 'zoom') return v; } catch { /* storage unavailable */ }
  return 'auto';
}
export function saveScrollMode(m: ScrollMode): void {
  try { localStorage.setItem(KEY, m); } catch { /* storage unavailable */ }
}
