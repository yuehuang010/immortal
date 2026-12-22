// How often a frame is drawn. The game could draw a thousand a second, but nobody would see them and the battery would pay.

/** The most frames in a second, on any screen. */
export const FULL = 120;
/** Enough while the match stands still, or another window has the player's attention: banners and water still move. */
export const QUIET = 30;
/** Seconds after the last touch of mouse or keys before the pace drops. */
const LINGER = 1;

/** Says of each frame the browser offers whether to draw it, so that no more than `rate` a second are drawn, evenly on every screen. */
export function pacer() {
  let due = -Infinity;
  return (now: number, rate: number) => {
    // Screens are never exactly on time. A pace a touch quicker keeps a 120 Hz screen from missing a frame now and then.
    const gap = 1000 / (rate * 1.01);
    // When the pace has just quickened, the long wait still running is cut short.
    due = Math.min(due, now + gap);
    if (now < due - 1) return false;
    // Keeping to the beat makes 144 Hz come to 120 a second as well. One that has fallen a whole gap behind starts afresh.
    due = now - due > gap ? now + gap : due + gap;
    return true;
  };
}

/** Whether the player has done anything lately: then every frame counts, for a paused map is still dragged about. */
export function attention(target: Pick<Window, 'addEventListener'>) {
  let last = performance.now();
  for (const type of ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup', 'resize']) {
    target.addEventListener(type, () => { last = performance.now(); }, { capture: true, passive: true });
  }
  return () => performance.now() - last < LINGER * 1000;
}
