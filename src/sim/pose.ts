// What a soldier is doing at this instant, for the renderer. Reads the world, never changes it.
import { TICKS_PER_SECOND, type Company, type Soldier, type World } from './types';
import { UNITS } from './data';

export type Pose =
  /** Out of combat, standing. */
  | { kind: 'rest' }
  /** Company is fighting; this soldier is between blows. */
  | { kind: 'guard' }
  | { kind: 'walk' }
  /** t runs 0..1 and reaches 1 exactly when the blow lands or the shot leaves. */
  | { kind: 'windup'; t: number }
  /** t runs 0..1 from that moment: follow-through, then recovery to guard. */
  | { kind: 'strike'; t: number };

/** `alpha` is the render interpolation between the last tick and the next. */
export function poseOf(w: World, c: Company, s: Soldier, alpha: number): Pose {
  if (s.anim === 'walk') return { kind: 'walk' };
  // Heavy, slow units wind up and recover for longer.
  const beat = UNITS[s.type].cooldown * TICKS_PER_SECOND;
  const since = (w.tick - s.attackTick + alpha) / Math.round(beat * 0.45);
  if (since >= 0 && since < 1) return { kind: 'strike', t: since };
  const windup = Math.round(beat * 0.35), left = s.cooldown - alpha;
  if (s.aimTick === w.tick && s.cooldown > 0 && left <= windup) return { kind: 'windup', t: Math.min(1, 1 - left / windup) };
  return { kind: c.state === 'fighting' ? 'guard' : 'rest' };
}
