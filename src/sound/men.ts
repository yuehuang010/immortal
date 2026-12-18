/** The soldiers' voices, made by Astra.
 * The line speaks squarely through a helmet. The rider pinches off his vowels
 * high in the nose, the archer swings up into them. The mage takes his time
 * over a deep clear note. The priest settles softly on the breath, the assassin
 * barely sets his throat going, and the worker bears down with a wide jaw.
 */
import type { Recipe } from './effects';
import { COMBAT } from './combat';
import { HEAL } from './heal';
import { sing, MOUTH_RATE, type Gesture, type Throat } from './mouth';
import { RATE, blank, blow, hiss, pluck, resonate, ring, thump, type Rng } from './synth';

function sound(seconds: number, level: number, kinds: number, make: Recipe['make']) {
  return { seconds, level, kinds, dial: 'voices' as const, make };
}

function mix(out: Float32Array, at: number, part: Float32Array, gain: number) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < part.length && start + i < out.length; i++) out[start + i] += gain * part[i];
}

type Shape = [number, number, number];
const hum: Shape = [245, 1080, 2210], lip: Shape = [320, 840, 2180], tongue: Shape = [335, 1670, 2450];
const open: Shape = [725, 1240, 2490], round: Shape = [450, 880, 2260], front: Shape = [470, 1820, 2520];
const rest: Shape = [510, 1370, 2350];
function point(t: number, pitch: number, level: number, [f1, f2, f3]: Shape, air = 0): Gesture {
  return { at: Math.round(t * MOUTH_RATE), pitch, level, f1, f2, f3, air };
}

function voice(hz: number, pace: number, bend: number, jaw: number, head: number, top: number, rough: number, breath: number) {
  const throat: Throat = { top, rough, breath, wobble: Math.min(0.06, rough * 0.21), loud: 0.14 };
  return { hz, pace, bend, jaw, head, throat };
}
const men = {
  line:     voice(111, 1,    1,    1,    0.97, 3220, 0.28, 0.009),
  rider:    voice(130, 0.83, 0.92, 0.83, 1.06, 3590, 0.19, 0.006),
  archer:   voice(146, 0.96, 1.36, 0.94, 1.09, 3760, 0.16, 0.021),
  mage:     voice(100, 1.24, 0.66, 0.96, 0.91, 3130, 0.07, 0.004),
  priest:   voice(129, 1.13, 0.74, 0.89, 0.94, 3230, 0.13, 0.077),
  assassin: voice(92,  1.07, 0.45, 0.85, 1,    3490, 0.22, 0.18),
  worker:   voice(105, 1.05, 1.14, 1.13, 0.93, 3310, 0.46, 0.034),
};
type Man = keyof typeof men;
type Reply = 'Select' | 'March' | 'Attack' | 'Back' | 'Tired';

function reply(who: Man, intent: Reply, seconds: number, kinds: number, level: number) {
  const v = men[who], quiet = who === 'assassin', tired = intent === 'Tired', ask = intent === 'Select';
  const attack = intent === 'Attack', bark = attack && !quiet && who !== 'priest' && who !== 'mage';
  const back = intent === 'Back';
  return sound(seconds, level, kinds, (out, r) => {
    const points: Gesture[] = [];
    // Most orders take two syllables. Questions and whispers seldom need even that.
    const count = tired ? 1 : quiet || ask ? (r() < (quiet ? 0.6 : 0.51) ? 1 : 2)
      : 1 + Math.floor(1.55 * r() + 0.72);
    const accent = bark || back ? 0 : Math.floor(r() * count);
    const weights = Array.from({ length: count }, (_, i) => (i === accent ? 1.32 : 0.76) + r() * 0.38);
    const minimum = tired ? 0 : ask ? 0.28 : back ? 0.39 : 0.34;
    const first = tired ? 0.205 : back ? 0.36 : ask ? 0.266 : 0.294;
    const duration = (first + (count - 1) * 0.104) * v.pace * (0.97 + r() * 0.21);
    const span = Math.max(minimum, Math.min(seconds - 0.02, duration));
    const unit = span / weights.reduce((a, b) => a + b);
    const base = v.hz + r() * 8 - 4 + (bark ? 13 : attack ? (quiet ? -5 : 4) : back ? -6 : tired ? -8 : 0);
    const rise = ask && r() < 0.83, bend = v.bend * (tired ? 0.28 : 0.74 + r() * 0.47);
    const add = (t: number, hz: number, gain: number, [a, b, c]: Shape, air = 0) =>
      points.push(point(t, quiet ? hz * 0.72 : hz, gain, [a * v.jaw, b * v.head, c * v.head], quiet ? 2.6 * gain + air : air));
    let time = 0, last = base - bend * (who === 'archer' ? 11 : 5);
    for (let i = 0; i < count; i++) {
      const strong = i === accent, final = i === count - 1, length = weights[i] * unit;
      const edge = Math.min(length * 0.23, attack ? 0.014 : 0.023 + r() * 0.023);
      const nasal = r() < (who === 'rider' ? 0.75 : 0.23);
      const entry = nasal ? hum : r() < 0.5 ? lip : tongue;
      const [a, b, c] = bark && strong ? open : [front, round, open, rest][Math.floor(r() * 4)];
      const vowel: Shape = [a + 90 * r() - 45, b + 180 * r() - 90, c + 130 * r() - 65];
      const peak = base + bend * ((strong ? 6 + 8 * r() : -3) - 7 * i / count + (bark ? 7 : 0));
      const gain = strong ? 1 : 0.54 + 0.21 * r();
      if (!i) add(0, last, 0, entry);
      add(time + edge * 0.35, last, nasal ? 0.42 : 0.14, entry, nasal ? 0 : 0.28 + r() * 0.58);
      add(time + edge, (last + peak) / 2, gain * 0.82, vowel, bark ? 0.32 : 0.05);
      add(time + length * (attack ? 0.29 : 0.36 + r() * 0.2), peak, gain, vowel);
      last = final ? base + bend * (rise ? 14 + 10 * r() : -9 - 7 * r()) : peak - bend * (3 + 9 * r());
      time += length;
      add(time - Math.min(0.055, length * 0.25), last, gain * (final ? 0.59 : 0.76),
        [a * (0.69 + 0.25 * r()), b + 400 * r() - 200, c - 130], 0.08);
      add(time, last, final ? 0 : 0.13, who === 'rider' ? hum : lip);
    }
    if (tired) sigh(points, span + 0.076, seconds - 0.025, base, quiet);
    sing(points, out, seed(r), v.throat);
  });
}

const seed = (r: Rng) => Math.floor(r() * 0x1000000);
function sigh(p: Gesture[], start: number, end: number, hz: number, whisper = false) {
  // Let the folds stop vibrating while the mouth is still open.
  p.push(point(start, whisper ? 0 : hz, 0, lip), point(start + 0.06, whisper ? 0 : hz * 0.91, 0.47, rest, 0.75),
    point(start + (end - start) * 0.46, 0, 0.44, round, 1.3), point(end, 0, 0, lip));
}

// Peak trims in reply order compensate for the crest of each voice after sing.
const trims = {
  line:     [0.29, 0.28, 0.35, 0.31, 0.33],
  rider:    [0.23, 0.24, 0.29, 0.23, 0.29],
  archer:   [0.24, 0.24, 0.29, 0.21, 0.28],
  mage:     [0.28, 0.29, 0.30, 0.27, 0.33],
  priest:   [0.26, 0.28, 0.30, 0.27, 0.30],
  assassin: [0.204, 0.209, 0.216, 0.184, 0.229],
  worker:   [0.30, 0.28, 0.38, 0.33, 0.33],
};
function company<T extends Man>(who: T) {
  const [select, march, attack, back, tired] = trims[who];
  return {
    [who + 'Select']: reply(who, 'Select', 0.6, 4, select),
    [who + 'March']: reply(who, 'March', 0.7, 3, march),
    [who + 'Attack']: reply(who, 'Attack', 0.76, 3, attack),
    [who + 'Back']: reply(who, 'Back', 0.7, 2, back),
    [who + 'Tired']: reply(who, 'Tired', 0.82, 2, tired),
  } as Record<`${T}${Reply}`, ReturnType<typeof sound>>;
}

function charge(n: number, seconds: number) {
  return sound(seconds, 0.57, 2, (out, r) => {
    for (let i = 0; i < n; i++) {
      const late = i >= n * 0.65;
      const start = !i ? 0 : late ? 0.19 + r() * 0.16 : r() * 0.115;
      const span = (seconds - start - 0.03) * (i === 0 ? 0.96 : 0.64 + r() * 0.36);
      const hz = 96 + r() * 92, head = 0.87 + r() * 0.24;
      const jaw: Shape = [740 + r() * 170, 1320 * head, 2520 * head];
      const p = [point(0, hz, 0, rest), point(0.029, hz * 1.16, 0.58, open, 0.95)];
      // Independent surges in pressure break up sustained unison.
      for (let t = 0.08; t < span * 0.72; t += 0.077 + r() * 0.118) {
        const push = Math.sin(Math.PI * t / span);
        p.push(point(t, hz * (1.03 + push * 0.26 + r() * 0.18), 0.42 + push * 0.46 + r() * 0.24,
          [jaw[0] + 80 * r(), jaw[1] + 130 * r(), jaw[2]], 0.4 + r() * 0.49));
      }
      p.push(point(span * 0.83, hz * 1.07, 0.54, open, 0.62), point(span, hz * 0.84, 0, rest));
      mix(out, start, sing(p, blank(span + 0.01), seed(r), {
        top: 3450 * head, loud: 0.12, wobble: 0.06, breath: 0.09, rough: 0.55 + r() * 0.31,
      }), 0.68 + 0.32 * r());
    }
  });
}

function hurt(dying: boolean) {
  return sound(dying ? 0.72 : 0.29, 0.19, dying ? 5 : 6, (out, r) => {
    const hz = 92 + 66 * r(), t = (dying ? 0.44 : 0.157) * (1 + 0.54 * r());
    const jaw = dying ? open : r() < 0.5 ? round : hum;
    sing([point(0, hz, 0, lip), point(0.016, hz * 1.18, 0.78, rest, 1.2),
      point(t * 0.24, hz * (dying ? 1.48 : 1.23), 1, jaw, 0.46),
      point(t * (dying ? 0.86 : 0.62), hz * 0.81, 0.54, dying ? rest : hum, 0.63),
      point(t, hz * 0.72, 0, lip)], out, seed(r), { ...men.worker.throat, top: 3050 + r() * 640, breath: 0.14 });
  });
}

// A short part gets its own breath and peak before it joins the scene.
function solo(out: Float32Array, at: number, r: Rng, who: Man, gain: number, p: Gesture[]) {
  const part = blank(p[p.length - 1].at / MOUTH_RATE + 0.015);
  mix(out, at, sing(p, part, seed(r), men[who].throat), gain);
}

export const MEN = {
  ...company('line'), ...company('rider'), ...company('archer'), ...company('mage'),
  ...company('priest'), ...company('assassin'), ...company('worker'),
  cryFew: charge(3, 1.1), cryCompany: charge(8, 1.42), cryHost: charge(20, 1.78),
  grunt: hurt(false), dying: hurt(true),

  jokeLine: sound(4.5, 0.22, 1, (o, r) => {
    // Realm, a dotted beat at 68, a little behind on both changes.
    const notes = [[0, 102, 0], [0.09, 109, 0.49], [0.72, 108, 0.58], [1.31, 106, 0.22],
      [1.46, 143, 0.68], [1.74, 146, 0.74], [2.62, 144, 0.53], [2.84, 161, 0.91],
      [3.16, 164, 1], [3.53, 163, 0.95], [3.542, 163, 0]];
    solo(o, 0, r, 'line', 1, notes.map(([t, hz, g]) => point(t, hz, g, hum)));
    solo(o, 4.06, r, 'line', 0.29, [point(0, 99, 0, lip), point(0.058, 125, 1, hum), point(0.25, 97, 0, hum)]);
  }),

  jokeArcher: sound(4.6, 0.58, 1, (o, r) => {
    for (const [at, hz] of [[0, 220], [0.38, 294], [0.59, 330], [0.82, 370], [1.28, 294], [1.51, 330]]) {
      pluck(o, at, hz, 0.52, 0.83, r, 0.35);
    }
    for (const [part, at, gain] of [[COMBAT.bow, 2.02, 0.86], [COMBAT.arrow, 3.62, 0.19]] as const) {
      const b = blank(part.seconds);
      part.make(b, r);
      mix(o, at, b, gain);
    }
    hiss(o, 2.05, r, { hz: [2350, 740], q: 3, attack: 0.035, decay: 0.64, amp: 0.16 });
    solo(o, 4.08, r, 'archer', 0.69, [point(0, 134, 0, lip), point(0.05, 157, 1, round),
      point(0.16, 173, 0.68, lip), point(0.21, 146, 0.04, lip), point(0.25, 0, 0.29, tongue, 1), point(0.34, 0, 0, tongue)]);
  }),

  jokeMage: sound(2.41, 0.44, 1, (o, r) => {
    for (let i = 0; i < 9; i++) {
      const f = 186 * (1 + i * 0.501);
      ring(o, i * 0.088, [[f, 0.13 + i * 0.027, 0.84 - i * 0.071]], 0.046);
    }
    hiss(o, 0, r, { hz: [380, 2900], attack: 0.77, decay: 0.18, amp: 0.29 });
    for (let i = 0; i < 24; i++) hiss(o, 0.74 + r() * 0.31, r, { hz: [4500, 820], decay: 0.024, amp: 0.51 });
    thump(o, 1.04, 550, 104, 0.136, 0.54);
    for (const [at, t] of [[1.46, 0.26], [1.88, 0.37]]) {
      solo(o, at, r, 'mage', 0.91, [point(0, 0, 0, tongue), point(0.014, 0, 1, open, 2.4),
        point(0.059, 121, 0.88, open, 1.2), point(t * 0.54, 83, 0.39, rest, 1), point(t, 0, 0, lip)]);
    }
  }),

  jokePriest: sound(4.16, 0.29, 1, (o, r) => {
    for (const t of [0, 0.83, 1.47, 1.92, 2.23, 2.45, 2.6, 2.71]) {
      const chime = blank(HEAL.seconds);
      HEAL.make(chime, r);
      mix(o, t, chime, 0.45);
    }
    const p: Gesture[] = [];
    sigh(p, 0, 0.93, 126);
    solo(o, 3.14, r, 'priest', 0.86, p);
  }),

  jokeShh: sound(0.79, 0.26, 1, (o, r) => {
    // A narrow stream behind the teeth, no glottal pulses.
    const teeth: Shape = [940, 2420, 2890];
    solo(o, 0, r, 'assassin', 1, [point(0, 0, 0, tongue), point(0.044, 0, 0.91, teeth, 1.5),
      point(0.25, 0, 0.83, teeth, 1.32), point(0.54, 0, 0.69, [780, 2190, 2730], 1), point(0.74, 0, 0, lip)]);
  }),
  jokeWhisper: sound(1.52, 0.32, 1, (o, r) => {
    const p = [point(0, 0, 0, tongue)];
    for (const [t, shape, gain] of [[0, front, 0.82], [0.14, open, 1], [0.38, round, 0.64], [0.49, rest, 0.91], [0.67, front, 0.73]] as const) {
      p.push(point(t + 0.018, 0, 0.39, tongue, 1.6), point(t + 0.062, 0, gain, shape, 1.5),
        point(t + 0.109, 0, 0.26, lip, 0.48));
    }
    sigh(p, 0.91, 1.46, 0, true);
    solo(o, 0, r, 'assassin', 1, p);
  }),

  jokeWorker: sound(3.47, 0.36, 1, (o, r) => {
    // Three divisions per beat. Pick up the last triplet before the roll.
    const beat = 0.41;
    for (const tick of [0, 3, 6, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18]) {
      const at = tick * beat / 3 + 0.01 * r(), g = tick % 3 ? 0.47 + 0.3 * r() : 1;
      if (tick === 18) thump(o, at, 168, 71, 0.26, 1);
      else if ([3, 8, 11, 15, 17].includes(tick)) {
        resonate(o, at, blow(0.00026), [[776, g * 0.63, 0.38], [1837, g * 0.31, 0.26], [3360, g * 0.21, 0.17]]);
      } else {
        resonate(o, at, blow(0.0011), [[249 + r() * 36, g * 0.84, 0.21], [681, g * 0.6, 0.11]]);
      }
    }
    solo(o, beat * 6.5, r, 'worker', 1.47, [point(0, 106, 0, hum), point(0.042, 166, 1, round),
      point(0.12, 151, 0.85, hum), point(0.36, 94, 0.31, hum), point(0.49, 86, 0, hum)]);
  }),

  jokeChord: sound(3.05, 0.27, 1, (o, r) => {
    for (const [i, note] of [73.42, 110, 146.83, 185, 110, 146.83, 73.42, 185].entries()) {
      const f = note * (0.973 + r() * 0.054);
      solo(o, i ? r() * 0.18 : 0, r, i % 2 ? 'archer' : 'worker', 0.6 + r() * 0.4, [
        point(0, f * 0.8, 0, lip), point(0.058, f * 0.86, 0.58, hum), point(0.23 + r() * 0.42, f, 1, hum),
        point(1.49, f * (0.98 + r() * 0.04), 0.84, hum), point(2.15, f, 0.91, hum), point(2.44 + r() * 0.39, f * 0.94, 0, hum),
      ]);
    }
  }),
} satisfies Record<string, Recipe>;
