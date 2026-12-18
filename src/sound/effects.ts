import { COMBAT } from './combat';
import { HEAL } from './heal';
import { MEN } from './men';
import { POKES } from './speakers';
import { type Rng, blank, dice, finish, hiss, pluck, ring, thump } from './synth';
import { BEASTS } from './wild';

/** A horn call, drawn note by note: it opens up as it is blown and closes as it ends. */
function horn(out: Float32Array, at: number, hz: number, length: number, amp: number): void {
  const from = Math.round(at * 44100), count = Math.round((length + 0.12) * 44100);
  let phase = 0;
  for (let i = 0; i < count && from + i < out.length; i++) {
    const t = i / 44100, up = Math.min(1, t / 0.05), down = Math.min(1, Math.max(0, (length + 0.12 - t) / 0.14)), e = up * down, open = e * (0.75 + 0.25 * Math.min(1, t / 0.25));
    phase += 2 * Math.PI * hz * (1 - 0.02 * Math.exp(-t / 0.03) + 0.003 * Math.sin(33 * t) * Math.min(1, t)) / 44100;
    let v = 0;
    for (let n = 1; n <= 10; n++) v += Math.sin(phase * n) * Math.exp(-((n - 1) * (n - 1)) * (0.09 - 0.065 * open)) / Math.sqrt(n);
    out[from + i] += v * e * amp * 0.4;
  }
}
/** A bell, with the low hum and the sad third that church bells have. */
const bell = (hz: number, amp: number, decay: number): [number, number, number][] => ([[0.5, 0.35, 1], [1, 0.6, 0.8], [1.19, 0.4, 0.65], [1.5, 0.22, 0.5], [2, 0.5, 0.4], [2.52, 0.18, 0.25], [3.01, 0.14, 0.18], [4.1, 0.1, 0.1]] as const).map(([f, a, d]) => [hz * f, amp * a, decay * d]);
const near = (rng: Rng, v: number, by = 0.12) => v * (1 + (rng() * 2 - 1) * by);

export interface Recipe { seconds: number; /** Which dial it obeys, if not the one for sound effects. */ dial?: 'voices'; /** Loudness beside the others, 0 to 1. */ level: number; /** How many different ones to make. */ kinds?: number; make(out: Float32Array, rng: Rng): void }

/** Every sound the game makes, apart from music. */
export const EFFECTS = {
  // A fight
  // Blows, arrows and falls, made by Astra: see combat.ts.
  ...COMBAT,
  ember: { seconds: 0.7, level: 0.36, kinds: 3, make(o, r) {
    hiss(o, 0, r, { hz: [near(r, 380), 1500], q: 0.7, attack: 0.07, decay: 0.45, amp: 0.8 });
    for (let i = 0; i < 9; i++) hiss(o, r() * 0.45, r, { hz: [near(r, 3400, 0.4), 2400], decay: 0.012, amp: 0.45 });
  } },
  burn: { seconds: 0.75, level: 0.5, kinds: 3, make(o, r) {
    thump(o, 0, near(r, 130), 52, 0.22, 0.8); hiss(o, 0, r, { hz: [1500, 280], decay: 0.42, amp: 1, low: true });
    for (let i = 0; i < 14; i++) hiss(o, r() * 0.5, r, { hz: [near(r, 3000, 0.5), 2000], decay: 0.01, amp: 0.4 });
  } },
  // A priest's blessing, made by Astra: see heal.ts.
  heal: HEAL,
  crash: { seconds: 0.9, level: 0.62, kinds: 4, make(o, r) {
    thump(o, 0, near(r, 100), 46, 0.3, 1); hiss(o, 0, r, { hz: [1000, 300], decay: 0.3, amp: 1, low: true });
    for (let i = 0; i < 10; i++) { const t = 0.03 + r() * 0.5, f = near(r, 800, 0.6); ring(o, t, [[f, 0.16, 0.04], [f * 1.7, 0.1, 0.03]]); hiss(o, t, r, { hz: [1800, 900], decay: 0.03, amp: 0.25 }); }
  } },
  // Soldiers who answer, shout and get hurt; faces that are clicked too often; beasts. All made by Astra: see men.ts, speakers.ts and wild.ts.
  ...MEN, ...POKES, ...BEASTS,
  // On the march
  step: { seconds: 0.12, level: 0.085, kinds: 6, make(o, r) { thump(o, 0, near(r, 120), 70, 0.05, 0.5); hiss(o, 0, r, { hz: [near(r, 900, 0.3), 450], attack: 0.006, decay: 0.07, amp: 0.8 }); if (r() < 0.4) ring(o, 0.01, [[near(r, 3100, 0.3), 0.05, 0.04]]); } },
  hoof: { seconds: 0.2, level: 0.13, kinds: 5, make(o, r) { for (const t of [0, near(r, 0.085)]) { thump(o, t, near(r, 170), 85, 0.07, 0.8); ring(o, t, [[near(r, 560), 0.18, 0.04]]); hiss(o, t, r, { hz: [800, 400], decay: 0.04, amp: 0.4 }); } } },
  // News
  horn: { seconds: 1.5, level: 0.4, make(o) { horn(o, 0, 220, 0.22, 0.8); horn(o, 0.27, 293.7, 0.85, 1); } },
  rally: { seconds: 1.5, level: 0.42, make(o) { horn(o, 0, 220, 0.14, 0.8); horn(o, 0.18, 293.7, 0.14, 0.9); horn(o, 0.36, 440, 0.8, 1); } },
  rout: { seconds: 1.7, level: 0.42, make(o) { horn(o, 0, 293.7, 0.25, 1); horn(o, 0.3, 261.6, 0.25, 0.9); horn(o, 0.6, 196, 0.8, 0.9); } },
  lost: { seconds: 2, level: 0.5, make(o, r) { for (const t of [0, 0.45]) { thump(o, t, 95, 48, 0.6, 1); hiss(o, t, r, { hz: [500, 200], decay: 0.1, amp: 0.4, low: true }); } horn(o, 0.45, 146.8, 1.2, 0.35); } },
  muster: { seconds: 1.3, level: 0.36, make(o, r) { for (const [t, a] of [[0, 0.6], [0.12, 0.35], [0.24, 0.7], [0.36, 0.35], [0.48, 1]]) { thump(o, t, 210, 120, 0.16, a); hiss(o, t, r, { hz: [2300, 1500], decay: 0.05, amp: a * 0.5 }); } } },
  alarm: { seconds: 2.6, level: 0.46, make(o, r) { for (let i = 0; i < 5; i++) { ring(o, i * 0.24, bell(622, 0.7, 1.5)); hiss(o, i * 0.24, r, { hz: [3000, 2000], decay: 0.015, amp: 0.3 }); } } },
  bell: { seconds: 3.2, level: 0.34, make(o) { ring(o, 0, bell(440, 0.9, 3)); } },
  taken: { seconds: 2.4, level: 0.46, make(o, r) { thump(o, 0, 100, 55, 0.5, 0.8); hiss(o, 0, r, { hz: [4500, 6000], decay: 0.6, amp: 0.15 }); horn(o, 0, 293.7, 0.2, 0.8); horn(o, 0.24, 293.7, 0.1, 0.8); horn(o, 0.36, 370, 0.2, 0.9); horn(o, 0.6, 440, 1.3, 0.9); horn(o, 0.6, 293.7, 1.3, 0.6); } },
  fallen: { seconds: 2.6, level: 0.5, make(o) { thump(o, 0, 90, 44, 0.8, 1); horn(o, 0, 220, 0.5, 0.8); horn(o, 0.55, 207.7, 0.5, 0.8); horn(o, 1.1, 146.8, 1.1, 0.8); thump(o, 1.1, 90, 44, 0.8, 1); } },
  hammer: { seconds: 1.2, level: 0.34, kinds: 2, make(o, r) { for (const t of [0, 0.3, 0.6]) { const f = near(r, 620, 0.06); ring(o, t, [[f, 0.5, 0.07], [f * 2.3, 0.25, 0.05], [f * 4.6, 0.16, 0.12]]); thump(o, t, 240, 140, 0.07, 0.6); hiss(o, t, r, { hz: [2600, 1500], decay: 0.02, amp: 0.5 }); } } },
  coins: { seconds: 0.8, level: 0.26, kinds: 2, make(o, r) { for (let i = 0; i < 7; i++) { const f = near(r, 4300, 0.2); ring(o, i * 0.055 + r() * 0.04, [[f, 0.4, 0.16], [f * 1.43, 0.25, 0.12], [f * 2.02, 0.1, 0.06]]); } } },
  pick: { seconds: 0.8, level: 0.34, make(o, r) { for (const t of [0, 0.34]) { ring(o, t, [[2900, 0.4, 0.14], [4350, 0.25, 0.1], [1250, 0.3, 0.04]]); hiss(o, t, r, { hz: [1600, 900], decay: 0.05, amp: 0.7 }); } } },
  chime: { seconds: 2.2, level: 0.3, make(o, r) { [293.7, 370, 440, 587.3].forEach((f, i) => pluck(o, i * 0.11, f, 0.8, 1.7, r, 0.5)); } },
  failed: { seconds: 2, level: 0.34, make(o, r) { [440, 349.2, 293.7].forEach((f, i) => pluck(o, i * 0.2, f, 0.8, 1.4, r, 0.3)); } },
  // In the hand
  click: { seconds: 0.09, level: 0.16, kinds: 3, make(o, r) { ring(o, 0, [[near(r, 1150, 0.05), 0.5, 0.035], [near(r, 2700, 0.05), 0.25, 0.02]]); thump(o, 0, 300, 180, 0.03, 0.4); } },
  page: { seconds: 0.4, level: 0.17, kinds: 3, make(o, r) { hiss(o, 0, r, { hz: [near(r, 2400), 4200], q: 0.6, attack: 0.07, decay: 0.16, amp: 0.7 }); hiss(o, 0.12, r, { hz: [3200, 1800], q: 0.6, attack: 0.04, decay: 0.12, amp: 0.6 }); } },
  select: { seconds: 0.3, level: 0.2, kinds: 3, make(o, r) { hiss(o, 0, r, { hz: [900, 600], attack: 0.01, decay: 0.07, amp: 0.8 }); for (let i = 0; i < 3; i++) ring(o, 0.02 + i * 0.035, [[near(r, 2800, 0.2), 0.16, 0.08], [near(r, 4400, 0.2), 0.08, 0.06]]); } },
  march: { seconds: 0.45, level: 0.32, kinds: 2, make(o, r) { for (const [t, a] of [[0, 0.6], [0.14, 1]]) { thump(o, t, near(r, 180, 0.04), 100, 0.17, a); hiss(o, t, r, { hz: [1500, 900], decay: 0.03, amp: a * 0.5 }); } } },
  charge: { seconds: 0.6, level: 0.42, kinds: 2, make(o, r) { for (const [t, a] of [[0, 0.6], [0.1, 0.6], [0.2, 1]]) { thump(o, t, near(r, 150, 0.04), 72, 0.24, a); hiss(o, t, r, { hz: [2200, 1200], decay: 0.05, amp: a * 0.6 }); } } },
  back: { seconds: 0.5, level: 0.32, kinds: 2, make(o, r) { for (const [t, f] of [[0, 190], [0.17, 130]]) { thump(o, t, near(r, f, 0.04), f * 0.55, 0.18, 1); hiss(o, t, r, { hz: [1200, 700], decay: 0.03, amp: 0.4 }); } } },
  refuse: { seconds: 0.3, level: 0.28, make(o) { for (const t of [0, 0.1]) { ring(o, t, [[196, 0.6, 0.07], [311, 0.35, 0.05]]); thump(o, t, 150, 95, 0.07, 0.6); } } },
  // The land
  bird: { seconds: 1, level: 0.07, kinds: 6, make(o, r) {
    const base = near(r, 3300, 0.25), notes = 2 + Math.floor(r() * 4), bend = r() < 0.5 ? 1.18 : 0.86;
    for (let n = 0, t = 0; n < notes; n++, t += 0.1 + r() * 0.08) {
      const len = 0.05 + r() * 0.06, from = Math.round(t * 44100), count = Math.round(len * 44100), f = base * near(r, 1, 0.08);
      let phase = 0;
      for (let i = 0; i < count && from + i < o.length; i++) { const p = i / count; phase += 2 * Math.PI * f * bend ** p / 44100; o[from + i] += Math.sin(phase) * Math.sin(Math.PI * p) ** 2 * 0.6; }
    }
  } },
} satisfies Record<string, Recipe>;
export type Effect = keyof typeof EFFECTS;

/** How many versions of a sound there are. */
export const kindsOf = (name: Effect): number => (EFFECTS[name] as Recipe).kinds ?? 1;
/** One version of a sound, ready to play. */
export function version(name: Effect, i: number): Float32Array {
  const { seconds, level, make }: Recipe = EFFECTS[name], seed = [...name].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 99991, out = blank(seconds);
  make(out, dice(seed + i * 101));
  return finish(out, level);
}
/** All of them. */
export const render = (name: Effect): Float32Array[] => Array.from({ length: kindsOf(name) }, (_, i) => version(name, i));
