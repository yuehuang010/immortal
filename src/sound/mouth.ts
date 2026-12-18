/**
 * The mouth every voice is made with, first built by Astra for Harl. Uneven glottal closures drive four cavities in series, and the breath of each
 * consonant passes through the same mouth. A voice says what the mouth does over time (`Gesture`) and whose throat it is (`Throat`).
 */
import { RATE, dice } from './synth';

// Work at 11 kHz for the muted top end of a voice heard through a doorway.
export const MOUTH_RATE = RATE / 4;
const fs = MOUTH_RATE, rad = 2 * Math.PI / fs;
/** Where the mouth is at one moment; it glides from each to the next. `at` counts samples at MOUTH_RATE. `f1` to `f3` are the cavities' pitches, `air` the breath of a consonant. */
export type Gesture = { at: number; pitch: number; level: number; f1: number; f2: number; f3: number; air: number };
export interface Throat {
  /** How unevenly one pulse follows another, in time and in strength. */ wobble: number; rough: number;
  /** Air that escapes along with the voice. */ breath: number;
  /** The fourth cavity: higher for a smaller head. */ top: number;
  /** Loudness of the sounding parts. */ loud: number;
}
export const HARL: Throat = { wobble: 0.057, rough: 0.3, breath: 0.007, top: 3380, loud: 0.114 };

/** Sound the gestures in `points` (in order of time) into `out`, which it returns. The same seed gives the same sound. */
export function sing(points: Gesture[], out: Float32Array, seed: number, throat: Throat = HARL): Float32Array {
  const { wobble, rough, breath, top, loud } = throat, rng = dice(seed);
  let power = 0, active = 0, previous = 0, noise = 0;
  let phase = 0, speed = 1, strength = 1, open = 0.62, flow = 0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, w1 = 0, w2 = 0;
  const r1 = 0.974, r2 = 0.965, r3 = 0.951, r4 = 0.93;
  const c4 = 2 * r4 * Math.cos(rad * top);
  for (let j = 1; j < points.length; j++) {
    const a = points[j - 1], b = points[j];
    for (let i = a.at; i < b.at; i += 16) {
      const limit = Math.min(i + 16, b.at);
      const t = ((i + limit) * 0.5 - a.at) / (b.at - a.at);
      const u = t * t * (3 - 2 * t);
      const f1 = a.f1 + u * (b.f1 - a.f1), f2 = a.f2 + u * (b.f2 - a.f2), f3 = a.f3 + u * (b.f3 - a.f3);
      const pitch = a.pitch + u * (b.pitch - a.pitch);
      const step = (b.level - a.level) / (b.at - a.at);
      let gain = a.level + step * (i - a.at);
      const airStep = (b.air - a.air) / (b.at - a.at);
      let air = a.air + airStep * (i - a.at);
      const c1 = 2 * r1 * Math.cos(rad * f1), c2 = 2 * r2 * Math.cos(rad * f2);
      const c3 = 2 * r3 * Math.cos(rad * f3);
      // Unity gain at DC for each pair of poles.
      const g1 = 1 - c1 + r1 * r1, g2 = 1 - c2 + r2 * r2;
      const g3 = 1 - c3 + r3 * r3, g4 = 1 - c4 + r4 * r4;
      for (let n = i; n < limit; n++, gain += step, air += airStep) {
        const white = rng() * 2 - 1;
        phase += pitch * speed / fs;
        if (phase >= 1) {
          phase -= 1;
          // A steady wobble, even low down: more than this at phrase ends sounded like static.
          speed = 1 + (rng() - 0.5) * wobble;
          strength = 1 - rough / 2 + rough * rng();
          open = 0.56 + 0.09 * rng();
        }
        // Slow opening, quicker return. Radiation at the lips differentiates flow.
        const q = Math.min(1, phase / open);
        const pulse = strength * 6.75 * q * q * (1 - q);
        // Breath for the consonants enters with the pulse, so the mouth shapes it. Added after the mouth, it was a bright static at phrase edges.
        const source = pulse - flow + white * (0.002 + pulse * breath + air * 0.08);
        flow = pulse;
        const x = source * g1 + c1 * x1 - r1 * r1 * x2;
        const y = x * g2 + c2 * y1 - r2 * r2 * y2;
        const z = y * g3 + c3 * z1 - r3 * r3 * z2;
        const w = z * g4 + c4 * w1 - r4 * r4 * w2;
        x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z; w2 = w1; w1 = w;
        const voice = w * (500 / f1);
        const sample = voice * gain + air * (white - noise) * 0.004;
        noise = white;
        if (gain > 0.18 || air > 0.2) { power += sample * sample; active++; }
        const p = n * 4;
        out[p] = 0.75 * previous + 0.25 * sample;
        out[p + 1] = 0.5 * (previous + sample);
        out[p + 2] = 0.25 * previous + 0.75 * sample;
        out[p + 3] = previous = sample;
      }
    }
  }
  // Round off exceptional peaks without flattening the stress pattern.
  const scale = power ? loud * Math.sqrt(active / power) : 0;
  // Remove DC and smooth the images of the 11 kHz excitation.
  let dc = 0, lp = 0, smooth = 0;
  for (let i = 0; i < out.length; i++) {
    dc += 0.006 * (out[i] - dc);
    lp += 0.47 * (out[i] - dc - lp);
    smooth += 0.47 * (lp - smooth);
    const x = smooth * scale;
    out[i] = x / Math.sqrt(1 + 3 * x * x);
  }
  for (let i = 0; i < 441; i++) out[out.length - 1 - i] *= i / 441;
  return out;
}
