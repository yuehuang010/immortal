/**
 * The priest's heal, made by Astra.
 * A fingertip catches a crystal rim and slides off. Uneven slips feed
 * the glass as it rings, leaving two close pitches and flecks of friction.
 */
import { RATE, blank, blow, hiss, resonate, type Rng } from './synth';

export const HEAL = {
  seconds: 1.36, level: 0.19, kinds: 4,
  make(out: Float32Array, rng: Rng) {
    const dry = blank(0.81);
    const f = 1318.5;
    const touch = blow(0.00024);
    resonate(dry, 0, touch, [[f, 0.65, 0.55], [605, 0.17, 0.072], [f * 2.68, 0.44, 0.15]]);
    hiss(dry, 0, rng, { hz: [3200, 850], attack: 0.0006, decay: 0.046, amp: 0.28 });

    // Stick and release roughly once per vibration. Pressure falls away
    // before the rim goes quiet, so the grain disappears into a clear note.
    const rub = blank(0.105);
    const slip = blow(0.00016);
    for (let i = 0; i < rub.length - slip.length; i += RATE / f * (0.97 + 0.06 * rng())) {
      const t = i / rub.length;
      const pressure = (0.013 + 0.021 * rng()) * (1 - t) * Math.min(1, t * 10);
      for (let j = 0; j < slip.length; j++) rub[Math.floor(i) + j] += pressure * slip[j];
    }
    resonate(dry, 0.003, rub, [[f, 1, 0.63], [f + 4.7, 0.62, 0.52], [f * 2.68, 0.47, 0.21]]);
    hiss(dry, 0.003, rng, { hz: [1900, 5800], attack: 0.021, decay: 0.124, amp: 0.073 });
    // The nail grazes little facets on the way off.
    for (const ratio of [1.5, 2, 2.67, 2, 3, 4]) {
      const at = 0.008 + (ratio - 1.5) * 0.038 + 0.042 * rng();
      const hz = f * ratio * (0.995 + 0.01 * rng());
      const a = 0.105 + 0.094 * rng();
      resonate(dry, at, blow(0.000093), [[hz, a, 0.19 + 0.09 * rng()], [hz * 2.67, a * 0.7, 0.062]]);
      hiss(dry, at, rng, { hz: [7200, 4800], decay: 0.012, amp: a * 0.7 });
    }
    vault(out, dry);
  },
};

// Three all-pass delays scatter the sound without picking out a new note.
// Mix more scattered sound into each successive, darker return.
function vault(out: Float32Array, dry: Float32Array) {
  const diffuse = dry.slice();
  for (const delay of [137, 347, 593]) {
    const line = new Float32Array(delay);
    for (let i = 0, p = 0; i < diffuse.length; i++) {
      const x = diffuse[i];
      const y = line[p] - 0.64 * x;
      line[p] = x + 0.64 * y;
      diffuse[i] = y;
      if (++p === delay) p = 0;
    }
  }
  const near = Math.round(0.013 * RATE);
  const a = Math.round(0.179 * RATE);
  const b = Math.round(0.343 * RATE);
  const c = Math.round(0.529 * RATE);
  let first = 0, second = 0, third = 0;
  for (let i = 0; i < dry.length; i++) {
    const x = dry[i], cloud = diffuse[i];
    out[i] += x;
    out[i + near] += 0.17 * cloud;
    first += 0.52 * (0.81 * x + 0.36 * cloud - first);
    second += 0.41 * (0.76 * first + 0.26 * cloud - second);
    third += 0.32 * (0.7 * second + 0.28 * cloud - third);
    out[i + a] += 0.38 * first;
    out[i + b] += 0.2 * second;
    out[i + c] += 0.097 * third;
  }
}
