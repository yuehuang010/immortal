import { hertz, type Voice } from './score';
import { LOOP_RATE, RATE, blank, dice, finish, held, hiss, ring, thump } from './synth';

interface Instrument {
  keys: number[];
  make(hz: number, seed: number): Float32Array;
  rate: number;
  holds: boolean;
  attack: number; release: number;
  gain: number; pan: number; hall: number;
}
const every = (from: number, to: number) => Array.from({ length: (to - from) / 5 + 1 }, (_, i) => from + 5 * i);

// A soft electric key. The higher partials scatter a little and fade first, leaving two close pitches beating slowly.
function keys(hz: number, seed: number) {
  const out = blank(4);
  ring(out, 0, [[hz, 0.8, 4.8], [hz * 1.002, 0.3, 3.8], [2 * hz, 0.44, 2.6],
    [3.004 * hz, 0.21, 1.6], [4.01 * hz, 0.12, 1], [6.8 * hz, 0.065, 0.45]], 0.012);
  hiss(out, 0, dice(seed), { hz: [1700, 400], amp: 0.23, attack: 0.006, decay: 0.14 });
  return finish(out);
}

function kick(_: number, seed: number) {
  const out = blank(0.8);
  thump(out, 0, 118, 49, 0.7, 1);
  thump(out, 0, 245, 95, 0.24, 0.32);
  hiss(out, 0, dice(seed), { hz: [1300, 350], decay: 0.09, amp: 0.6 });
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(2 * out[i]);
  return finish(out);
}

function dust(_: number, seed: number) {
  const out = blank(0.6), r = dice(seed);
  for (const t of [0, 0.017, 0.039]) hiss(out, t, r, { hz: [2300, 750], attack: 0.004, decay: t ? 0.32 : 0.1, amp: 1 });
  thump(out, 0, 215, 150, 0.25, 0.5);
  return finish(out);
}

export const INSTRUMENTS: Record<Voice, Instrument> = {
  keys: { keys: every(50, 70), make: keys, rate: RATE, holds: false, attack: 0.006, release: 1.1, gain: 0.43, pan: -0.1, hall: 0.6 },
  pad: {
    keys: every(53, 68), rate: LOOP_RATE, holds: true, attack: 1.45, release: 2.6, gain: 0.31, pan: 0, hall: 0.45,
    make: (hz, s) => held(hz, (n, f) => Math.exp(-f / 1450) / n ** 0.85, 11, dice(s)),
  },
  bass: {
    keys: every(34, 44), rate: LOOP_RATE, holds: true, attack: 0.48, release: 1.4, gain: 0.53, pan: 0, hall: 0.06,
    make: (hz, s) => held(hz, (n) => [1, 0.62, 0.28, 0.12, 0.05][n - 1] ?? 0, 4, dice(s)),
  },
  pulse: {
    keys: every(46, 61), rate: LOOP_RATE, holds: true, attack: 0.016, release: 0.21, gain: 2.05, pan: 0.06, hall: 0.24,
    make: (hz, s) => held(hz, (n, f) => Math.exp(-f / 2400) / n ** 0.65, 7, dice(s)),
  },
  kick: { keys: [60], make: kick, rate: RATE, holds: false, attack: 0.004, release: 0.1, gain: 0.91, pan: 0, hall: 0.1 },
  dust: { keys: [60], make: dust, rate: RATE, holds: false, attack: 0.001, release: 0.1, gain: 0.55, pan: 0.2, hall: 0.3 },
};
export const keyFor = (voice: Voice, pitch: number): number => INSTRUMENTS[voice].keys.reduce((a, b) => Math.abs(b - pitch) < Math.abs(a - pitch) ? b : a);
export const build = (voice: Voice, key: number): Float32Array => INSTRUMENTS[voice].make(hertz(key), key * 7 + voice.length * 131);
