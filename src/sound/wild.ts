/** Beasts, horses and places, made by Astra.
 * Alternating strong and weak closures rattle a troll's long throat. Ogres
 * have a shorter tract and a nasal buzz. Wolves snarl through the teeth,
 * bite down on two hard contacts, or call in overlapping, wavering glides.
 * A horse's loose lip chops the air. Its whinny splits into a high whistle
 * and a lower, pulsing cry. Rising bubbles break through river wash, pockets
 * of sap burst over a fire's draught, and voices drift over the town wall
 * with a cart, a smith and a dog. All three places wrap each event around.
 */
import type { Recipe } from './effects';
import { MOUTH_RATE, sing, type Gesture } from './mouth';
import { RATE, LOOP_RATE as fs, blank, blow, resonate, type Rng } from './synth';

const tau = 2 * Math.PI;
const smooth = (x: number) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};

// State variable bandpass. The small-angle tuning lets the jaw move every sample.
function cavity(rate: number, q: number) {
  let low = 0, band = 0;
  return (x: number, hz: number) => {
    const f = tau * hz / rate;
    band += f * (x - low - band / q);
    low += f * band;
    return band;
  };
}

// Soften rare pressure spikes before the game's peak normalization.
function roundPeaks(o: Float32Array) {
  let power = 0;
  for (let i = 0; i < o.length; i++) power += o[i] ** 2;
  const k = o.length / (16 * power);
  for (let i = 0; i < o.length; i++) o[i] /= Math.sqrt(1 + k * o[i] ** 2);
}

function throat(o: Float32Array, r: Rng, animal: 'troll' | 'ogre' | 'wolf', short: boolean) {
  const wolf = animal === 'wolf', ogre = animal === 'ogre', snap = wolf && short;
  const root = (wolf ? 93 : ogre ? 108 : 67) * (0.9 + 0.19 * r());
  const chest = cavity(RATE, 1.3), jaw = cavity(RATE, 3), nose = cavity(RATE, ogre ? 7 : 4);
  const rasp = cavity(RATE, 2), crest = short ? 0.23 : 0.31 + 0.16 * r();
  const n = snap ? Math.round(o.length * 0.69) : o.length;
  let phase = 0, strong = true, force = 1, speed = 1, flow = 0, open = 0.46;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, x = i / n;
    const lift = smooth(x / crest), fall = smooth((x - crest) / (1 - crest));
    const push = lift * (1 - fall), heave = Math.sin(t * 19 + 2 * Math.sin(t * 7));
    const gape = snap ? x : wolf ? 0.25 + 0.25 * push : push + 0.09 * heave;
    const pitch = root * (0.88 + (short ? 0.54 : 0.32) * push - 0.22 * fall + 0.055 * heave + (snap ? x : 0));
    phase += speed * pitch / RATE;
    if (phase >= 1) {
      phase--;
      strong = !strong;
      force = (strong ? 1 : ogre ? 0.65 : 0.29) * (0.68 + 0.63 * r());
      speed = 1 + (r() - 0.5) * (wolf ? 0.34 : 0.18);
      open = 0.32 + 0.25 * r();
    }
    const u = Math.min(1, phase / open), pulse = force * 6.75 * u * u * (1 - u);
    const air = (r() - 0.5) * (0.34 + pulse) * (wolf ? 0.42 : ogre ? 0.14 : 0.09);
    const drive = (pulse - flow) * RATE / root + air * 19;
    flow = pulse;
    const body = chest(drive, ogre ? 220 : wolf ? 150 : 94);
    const vowel = jaw(drive, (ogre ? 315 : wolf ? 405 : 205) + 260 * gape);
    const buzz = nose(drive, (ogre ? 1030 : wolf ? 1270 : 600) + 210 * gape);
    const grit = rasp(drive, (wolf ? 2850 : ogre ? 1890 : 1190) + 320 * gape);
    const env = smooth(t / (short ? 0.021 : 0.055)) * smooth((1 - x) / (snap ? 0.12 : 0.34));
    o[i] = env * (0.53 + 0.47 * push + 0.1 * heave) * (body + 0.54 * vowel +
      (ogre ? 0.34 : 0.19) * buzz + (snap ? 0.65 : wolf ? 0.24 : 0.1) * grit);
  }
  if (snap) {
    const bite = n / RATE - 0.008;
    resonate(o, bite, blow(0.00018), [[2150, 13, 0.026], [4630, 9, 0.014]]);
    resonate(o, bite + 0.004, blow(0.00062), [[480, 16, 0.075], [970, 9, 0.043]]);
  }
  roundPeaks(o);
}

function howl(o: Float32Array, r: Rng) {
  const lead = 380 + r() * 68;
  for (let j = 0; j < 3; j++) {
    const start = Math.round([0, 0.59 + r() * 0.23, 1.12 + r() * 0.18][j] * RATE);
    const span = (o.length - start) / RATE - [0.29, 0, 0.12][j];
    const hz = lead * [1, 0.72 + 0.11 * r(), 1.12 + 0.19 * r()][j];
    const rise = 0.32 + 0.28 * r(), drift = 4 + r() * 4, wind = cavity(RATE, 2);
    let p = 0, flutter = 0;
    for (let i = 0; i < span * RATE; i++) {
      const t = i / RATE, up = smooth(t / rise), down = smooth((t - span + 0.66) / 0.67);
      flutter += 0.003 * (r() - 0.5 - flutter);
      const bend = 0.69 + 0.34 * up - 0.06 * t / span - 0.35 * down;
      p += tau * hz / RATE * (bend + 0.015 * Math.sin(drift * t) + 0.006 * Math.sin(31 * t) + flutter * 0.42);
      const envelope = smooth(t / 0.115) * smooth((span - t) / 0.54) * (0.55 + 0.45 * up + 0.09 * Math.sin(9 * t));
      const breath = wind(r() - 0.5, 890) * (0.32 + down);
      const fundamental = Math.sin(p), second = 2 * fundamental * Math.cos(p);
      const third = fundamental * (3 - 4 * fundamental * fundamental);
      o[start + i] += envelope * (j ? 0.27 : 1) * (fundamental + (0.37 - 0.18 * up) * second
        + 0.09 * third + 0.038 * (2 * second * (1 - 2 * fundamental * fundamental)) + breath);
    }
  }
}

function snort(o: Float32Array, r: Rng, seconds: number) {
  const lip = cavity(RATE, 1.6), nose = cavity(RATE, 2.3), jet = cavity(RATE, 1.1);
  let phase = 0, speed = 1, gain = 1;
  for (let i = 0; i < seconds * RATE; i++) {
    const t = i / RATE, x = t / seconds;
    phase += (31 - 13 * x) * speed / RATE;
    if (phase >= 1) { phase--; speed = 0.85 + r() * 0.3; gain = 0.7 + 0.48 * r(); }
    const flap = (1 - Math.cos(tau * phase)) ** 2 / 4;
    const air = (r() - 0.5) * (0.15 + gain * flap);
    o[i] += smooth(t / 0.022) * smooth((1 - x) / 0.47) * (lip(air + flap * 0.13, 145)
      + nose(air, 535 - 190 * x) * 0.68 + jet(air, 1750 - 750 * x) * 0.28);
  }
  roundPeaks(o.subarray(0, Math.round(seconds * RATE)));
}

function laugh(o: Float32Array, r: Rng) {
  snort(o, r, 0.42);
  let p = 0, whistle = 0, shake = 0, pace = 1, stress = 1;
  const air = cavity(RATE, 3);
  for (let i = Math.round(0.39 * RATE); i < o.length; i++) {
    const t = i / RATE - 0.39, rise = smooth(t / 0.29), fall = smooth((t - 0.3) / 1.47);
    shake += (7.7 - 2.2 * t) * pace / RATE;
    if (shake >= 1) { shake--; pace = 0.91 + 0.18 * r(); stress = 0.74 + 0.36 * r(); }
    const burst = (1 - Math.cos(tau * shake)) / 2, split = smooth((t - 0.29) / 0.36);
    const bend = rise * (1 - fall) + split * (burst - 0.5) * 0.21;
    p += tau * (181 + 288 * bend + 7 * Math.sin(37 * t)) / RATE;
    whistle += tau * (632 + 886 * bend + 44 * Math.sin(16 * t)) / RATE;
    const cry = Math.sin(p) + 0.66 * Math.sin(2 * p) + 0.47 * Math.sin(3 * p) + 0.25 * Math.sin(5 * p);
    const env = smooth(t / 0.069) * smooth((o.length - i) / (RATE * 0.44)) * (1 - split + split * (0.08 + stress * burst));
    o[i] += env * 0.12 * (cry + (1 - fall) * Math.sin(whistle) + air(r() - 0.5, 1800) * 0.87);
  }
  roundPeaks(o);
}

export const BEASTS = {
  trollRoar: { seconds: 1.94, kinds: 2, level: 0.54, make(o, r) { throat(o, r, 'troll', false); } },
  trollGrunt: { seconds: 0.61, kinds: 3, level: 0.29, make(o, r) { throat(o, r, 'troll', true); } },
  ogreRoar: { seconds: 1.38, kinds: 2, level: 0.51, make(o, r) { throat(o, r, 'ogre', false); } },
  ogreGrunt: { seconds: 0.46, kinds: 3, level: 0.27, make(o, r) { throat(o, r, 'ogre', true); } },
  wolfHowl: { seconds: 3.08, kinds: 2, level: 0.19, make: howl },
  wolfGrowl: { seconds: 0.89, kinds: 3, level: 0.32, make(o, r) { throat(o, r, 'wolf', false); } },
  wolfSnap: { seconds: 0.28, kinds: 3, level: 0.29, make(o, r) { throat(o, r, 'wolf', true); } },
  horseSnort: { seconds: 0.63, kinds: 3, level: 0.23, make(o, r) { snort(o, r, 0.62); } },
  horseLaugh: { seconds: 2.21, kinds: 1, level: 0.2, make: laugh },
} satisfies Record<string, Recipe>;

// A patch of turbulence, either a swell or a short fracture. Scale for
// bandwidth so the low draught can hold its own against a sharp crack.
function gust(o: Float32Array, r: Rng, at: number, span: number, hz: number, gain: number, crack = false) {
  const band = cavity(fs, 1.1), start = Math.round(at * fs), n = Math.round(span * fs);
  const amp = gain * Math.sqrt(fs / hz), loss = Math.exp(-7 / n);
  let e = 1;
  for (let i = 0; i < n; i++) {
    const env = crack ? e : Math.sin(Math.PI * i / n);
    o[(start + i) % o.length] += band(r() - 0.5, hz) * env * amp;
    e *= loss;
  }
}

// Damped ring with a pitch slope. A pinching bubble rises as it rings.
function ping(o: Float32Array, at: number, span: number, hz: number, gain: number, bend = 0) {
  const start = Math.round(at * fs), n = Math.round(span * fs), loss = Math.exp(-7 / n);
  let p = 0;
  for (let i = 0; i < n; i++) {
    o[(start + i) % o.length] += gain * Math.sin(p) * Math.min(1, i / 8);
    p += tau * hz / fs * (1 + bend * i / n);
    gain *= loss;
  }
}

function water(o: Float32Array, r: Rng) {
  const seconds = o.length / fs;
  for (let i = 0; i < seconds; i++) {
    gust(o, r, i, 2, 370 + 140 * r(), 1);
    gust(o, r, i + 0.38, 2, 1360 + 300 * r(), 0.46);
  }
  for (let i = 0; i < 120; i++) {
    const at = seconds * r(), size = 0.5 + r();
    gust(o, r, at, 0.13 + r() * 0.38, 305 / size, 0.38);
    for (let j = 0; j < 19; j++) {
      const hz = (320 + 1710 * r() ** 2) / size;
      ping(o, at + r() * 0.28, 0.018 + 28 / hz, hz, (0.22 + r()) * size, 0.16 + r() * 0.46);
    }
  }
}

function fire(o: Float32Array, r: Rng) {
  const seconds = o.length / fs;
  for (let i = 0; i < seconds; i++) {
    gust(o, r, i, 2, 95 + r() * 54, 0.84 + r() * 0.37);
    gust(o, r, i + 0.53, 2, 425, 0.47);
    gust(o, r, i + 0.2, 2, 1550, 0.16);
  }
  for (let i = 0; i < 68; i++) {
    const at = seconds * r(), count = 2 + Math.floor(13 * r());
    for (let j = 0; j < count; j++) {
      const t = at + 0.32 * r() ** 2, big = j === 0 && r() < 0.14;
      gust(o, r, t, 0.009 + 0.04 * r(), 1050 + r() * 2200, big ? 3.7 : 0.27 + r(), true);
      if (big) ping(o, t, 0.086, 270 + 340 * r(), 2.8, -0.47);
    }
  }
}

function town(o: Float32Array, r: Rng) {
  const seconds = o.length / fs;
  // Stagger the conversations. Keep the syllable boundaries independent.
  for (let j = 0; j < 84; j++) {
    const pitch = 102 + 122 * r(), scale = 0.88 + 0.27 * r();
    const points: Gesture[] = [{ at: 0, pitch, level: 0, f1: 310, f2: 1170, f3: 2300, air: 0 }];
    let t = 0;
    for (let k = 0; k < 5; k++) {
      const span = 0.13 + r() * 0.15;
      const hz = pitch * (1.09 + r() * 0.19 - k * 0.07);
      points.push({ at: Math.round((t + span * 0.41) * MOUTH_RATE), level: 0.55 + 0.45 * r(), pitch: hz,
        f1: scale * (360 + 350 * r()), f2: scale * (980 + 850 * r()), f3: 2470 * scale, air: 0.03 });
      t += span;
      points.push({ at: Math.round(t * MOUTH_RATE), level: k === 4 ? 0 : 0.12 + r() * 0.45, pitch: hz * 0.93,
        f1: 290, f2: 1150 + r() * 460, f3: 2210 * scale, air: 0.16 * r() });
    }
    const voice = sing(points, blank(t + 0.01), Math.floor(r() * 1e8));
    const start = Math.round((j + r()) * o.length / 84);
    let wall = 0, far = 0;
    for (let i = 0; i < voice.length; i++) {
      wall += 0.14 * (voice[i] - wall);
      far += 0.14 * (wall - far);
      if (i % 2 === 0) o[(start + i / 2) % o.length] += far;
    }
  }
  for (let i = 0; i < seconds; i++) gust(o, r, i, 2, 330, 0.2);
  for (let j = 0; j < 5; j++) {
    const at = seconds * r();
    ping(o, at, 0.19, 540, 0.13);
    ping(o, at, 0.48, 1320, 0.095);
    ping(o, at, 0.33, 2150, 0.043);
  }
  const cart = seconds * r();
  gust(o, r, cart, 3.2, 112, 0.23);
  for (let j = 0; j < 28; j++) {
    const t = 3.2 * r();
    ping(o, cart + t, 0.14, 162 + 40 * r(), 0.19 * Math.sin(Math.PI * t / 3.2));
  }
  // One muffled bark across the wall.
  const bark = seconds * r();
  const start = Math.round(bark * fs), muzzle = cavity(fs, 3);
  let phase = 0;
  for (let i = 0; i < 0.19 * fs; i++) {
    const x = i / (0.19 * fs), lift = smooth(x / 0.19);
    phase += tau / fs * (263 + 168 * lift - 247 * x + 30 * r());
    const voice = Math.sin(phase) + 0.85 * Math.sin(2 * phase) + 0.56 * Math.sin(3 * phase);
    o[(start + i) % o.length] += 0.18 * lift * (1 - x) * (voice + muzzle(r() - 0.5, 710) * 1.6);
  }
}

type Place = { level: number; make(rng: Rng): Float32Array };
function place(seconds: number, level: number, fill: (o: Float32Array, r: Rng) => void): Place {
  return { level, make(r) {
    const o = new Float32Array(seconds * fs);
    fill(o, r);
    roundPeaks(o);
    let power = 0;
    for (let i = 0; i < o.length; i++) power += o[i] ** 2;
    const gain = 0.1 * Math.sqrt(o.length / power);
    for (let i = 0; i < o.length; i++) o[i] *= gain;
    return o;
  } };
}

export const PLACES: Record<'water' | 'fire' | 'town', Place> = {
  // Clear of the wind (0.16), and under the music.
  water: place(9, 0.25, water), fire: place(10, 0.38, fire), town: place(12, 0.2, town),
};
