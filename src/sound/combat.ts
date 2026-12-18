/**
 * Clash sends a ragged scrape through flexing steel. Shield adds splitting fibres
 * to a hollow board knock. Thud puts a leather slap just ahead of the body's
 * weight. Smash staggers fractures and falling debris. Bow has a string slap,
 * a damped twang and departing feathers. Arrow cuts off the air with a short
 * puncture and a flexing shaft. Fall rolls from knees to shoulder to loose gear.
 * The contacts overlap but don't line up exactly, and the same ground reflections
 * put the different materials in one space.
 */
import { RATE, blank, blow, pluck, resonate, type Rng } from './synth';

const samples = (ms: number) => Math.round(ms * RATE / 1000);
type Buffer = Float32Array;

/** Band-limited friction. Gain compensates for bandwidth so narrow, low
 * bands still carry weight. Times here and below are in milliseconds. */
function rub(o: Buffer, r: Rng, at: number, hz: number, q: number, rise: number, tail: number, gain: number) {
  const w = 2 * Math.PI * hz / RATE, a = Math.sin(w) / (2 * q);
  const b = 2 * Math.cos(w) / (1 + a), c = (a - 1) / (1 + a);
  const start = samples(at), up = samples(rise), end = Math.min(o.length, start + up + samples(tail));
  const loss = Math.exp(-6.9 / samples(tail));
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = gain * Math.sqrt(3 * a / (1 + a));
  for (let i = start; i < end; i++) {
    const x = 2 * r() - 1, y = x - x2 + b * y1 + c * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    if (i - start > up) e *= loss;
    o[i] += y * e * Math.min(1, (i - start + 1) / up);
  }
}

// Individual catches, loudest and most tightly bunched at first.
function grit(o: Buffer, r: Rng, at: number, span: number, count: number, hz: number, gain: number) {
  for (let i = 0; i < count; i++) {
    const p = r() ** 2;
    rub(o, r, at + span * p, hz * (0.5 + r()), 0.7 + 2 * r(), 0.15 + r(), 4 + r() * 19,
      gain * (1 - 0.75 * p) * (0.3 + r()));
  }
}

/** A travelling wave returns from each end of the steel. Two all-pass
 * sections spread out the return by frequency, breaking up the
 * harmonic comb of a plain delay. The grip absorbs slow motion. */
function steel(o: Buffer, r: Rng, at: number, slide: number, gain: number) {
  const drive = blank((slide + 16) / 1000);
  rub(drive, r, 0, 3700, 0.85, 0.16, 9, 1);
  grit(drive, r, 1, slide, Math.ceil(slide * 0.55), 4200, 0.24);
  const start = samples(at), end = Math.min(o.length, start + samples(slide + 420));
  for (let path = 0; path < 3; path++) {
    const delay = 43 + path * 32 + Math.floor(30 * r()), line = new Float32Array(delay);
    const a = 0.55 + r() * 0.28, b = 0.35 + r() * 0.43, reflect = path === 1 ? -0.966 : 0.957;
    const scatter = new Float32Array(5 + 4 * path);
    let p = 0, j = 0, u = 0, slow = 0, last = 0;
    for (let i = start; i < end; i++) {
      const x = line[p] + (i - start < drive.length ? drive[i - start] : 0);
      const y = u - a * x, z = scatter[j] - b * y;
      u = x + a * y; scatter[j] = y + b * z;
      if (++j === scatter.length) j = 0;
      slow += 0.048 * (z - slow);
      const wave = z - slow;
      line[p] = reflect * (0.89 * wave + 0.11 * last);
      last = wave;
      if (++p === delay) p = 0;
      o[i] += wave * gain;
    }
  }
}

function weight(o: Buffer, r: Rng, at: number, hz: number, span: number, gain: number) {
  const f = hz * (0.87 + 0.26 * r());
  resonate(o, at / 1000, blow(0.3 / f), [[f, gain, span / 1000], [1.77 * f, gain * 0.52, span / 1800]]);
  rub(o, r, at + 2, f * 1.3, 0.94, 6, span * 1.15, gain * 0.36);
  rub(o, r, at, f * 4, 0.8, 1.2, span * 0.42, gain * 0.27);
}

function wood(o: Buffer, r: Rng, at: number, hz: number, gain: number) {
  const f = hz * (0.82 + 0.36 * r());
  resonate(o, at / 1000, blow(0.00032), [
    [f, gain, 0.108], [2.29 * f, -0.72 * gain, 0.069],
    [3.85 * f, gain * 0.53, 0.048], [6.31 * f, gain * 0.44, 0.029],
  ]);
  rub(o, r, at, f * 7, 1.4, 0.32, 24, gain * 0.44);
}

interface Recipe { seconds: number; level: number; kinds: number; make(out: Buffer, rng: Rng): void }

// Round only the hardest peaks, then scatter a few dark reflections.
// Read backwards so the taps don't feed back into themselves.
function sound(seconds: number, level: number, kinds: number, play: Recipe['make']): Recipe {
  return { seconds, level, kinds, make(o, r) {
    play(o, r);
    for (let i = 0; i < o.length; i++) {
      const x = o[i];
      o[i] = x / Math.sqrt(1 + 0.42 * x * x);
    }
    const a = samples(3 + r() * 4), b = samples(13 + r() * 7), c = samples(31 + r() * 14);
    let soft = 0;
    for (let i = o.length - 1; i >= a; i--) {
      const reflected = 0.24 * o[i - a] - (i >= b ? 0.15 * o[i - b] : 0) + (i >= c ? 0.08 * o[i - c] : 0);
      soft += 0.55 * (reflected - soft);
      o[i] += soft;
    }
  } };
}

export const COMBAT = {
  clash: sound(0.63, 0.294, 7, (o, r) => {
    const t = 5 + 12 * r(), slide = 14 + 113 * r() ** 2;
    rub(o, r, 0, 810, 0.75, t, 57, 0.075);
    steel(o, r, t, slide, 0.39);
    rub(o, r, t, 8500, 0.9, 0.15, 16, 0.31);
    weight(o, r, t + 0.6, 268, 81, 0.54);
    rub(o, r, t + 1, 1050 + r() * 600, 4, 0.5, 102, 0.31);
    if (slide > 48) rub(o, r, t + 4, 2900, 1.4, slide * 0.42, slide * 1.6, 0.083);
    else steel(o, r, t + 12 + r() * 27, 9, 0.13);
  }),
  shield: sound(0.4, 0.313, 5, (o, r) => {
    const rim = r() < 0.6;
    wood(o, r, 0, 308, 0.87);
    weight(o, r, 1, 144, 145, 0.97);
    grit(o, r, 0, 41, 13, 3100, 0.27);
    wood(o, r, 14 + 19 * r(), 208, 0.27);
    if (rim) steel(o, r, 2, 13, 0.17);
    rub(o, r, 24, 540, 1, 14, 186, 0.074);
  }),
  thud: sound(0.36, 0.4, 6, (o, r) => {
    const t = 7 + 12 * r();
    rub(o, r, 0, 460, 0.78, t, 92, 0.15);
    grit(o, r, t, 17, 9, 1900, 0.24);
    rub(o, r, t, 825, 0.86, 0.6, 53, 0.46);
    weight(o, r, t + 1, 111, 136, 1.32);
    rub(o, r, t + 13, 320, 0.77, 9, 171, 0.17);
    grit(o, r, t + 6, 116, 19, r() < 0.5 ? 4600 : 930, 0.075);
  }),
  smash: sound(0.88, 0.79, 4, (o, r) => {
    wood(o, r, 0, 190, 1.1);
    weight(o, r, 2, 69, 320, 1.85);
    rub(o, r, 3, 180, 0.74, 12, 376, 0.64);
    grit(o, r, 0, 148, 45, 1860, 0.41);
    for (let i = 0; i < 11; i++) {
      const t = 19 + 460 * r() ** 2, g = 0.76 * (1 - t / 530);
      wood(o, r, t, 170 + 440 * r(), g);
      grit(o, r, t, 57, 8, 2400, g * 0.42);
    }
    weight(o, r, 87 + r() * 68, 85, 236, 0.74);
    steel(o, r, 55, 94, 0.12);
  }),
  bow: sound(0.4, 0.201, 5, (o, r) => {
    const t = 11 + 8 * r();
    grit(o, r, 0, t, 5, 3800, 0.13);
    rub(o, r, 0, 1250, 0.8, t, 40, 0.16);
    pluck(o, t / 1000, 98 + 46 * r(), 1.3, 0.16, r, 0.17);
    wood(o, r, t, 211, 0.45);
    rub(o, r, t, 4700, 1, 0.3, 16, 0.29);
    rub(o, r, t + 4, 2350, 1.2, 19, 166, 0.092);
    rub(o, r, t + 23, 1120, 1.4, 26, 240, 0.061);
  }),
  arrow: sound(0.36, 0.27, 5, (o, r) => {
    const t = 19 + r() * 16;
    rub(o, r, 0, 3200, 1.8, t, 12, 0.108);
    wood(o, r, t, 453, 0.8);
    grit(o, r, t, 18, 10, 3200, 0.27);
    weight(o, r, t + 3, 164, 86, 0.71);
    const f = 76 + 45 * r();
    resonate(o, (t + 8) / 1000, blow(0.001), [[f, 0.22, 0.203], [f * 5.8, 0.14, 0.114]]);
    grit(o, r, t + 10, 58, 6, 1340, 0.078);
  }),
  fall: sound(1, 0.478, 5, (o, r) => {
    const t = 174 + 134 * r();
    weight(o, r, 0, 149, 106, 0.52);
    grit(o, r, 0, t, 26, 1340, 0.109);
    rub(o, r, 0, 490, 0.7, t * 0.72, 317, 0.14);
    steel(o, r, t * 0.4, 68, 0.066);
    weight(o, r, t, 83, 214, 1.43);
    grit(o, r, t, 158, 34, 1780, 0.21);
    rub(o, r, t, 270, 0.76, 13, 369, 0.28);
    weight(o, r, t + 60 + 65 * r(), 108, 159, 0.65);
    const drop = t + 129 + 106 * r();
    wood(o, r, drop, 343, 0.29);
    steel(o, r, drop, 21, 0.16);
    grit(o, r, drop + 56, 196, 16, 2600, 0.084);
  }),
};
