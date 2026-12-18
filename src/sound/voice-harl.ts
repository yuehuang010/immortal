/** Harl's voice, made by Astra.
 * A field command. Uneven glottal closures drive four cavities in series.
 * A little air escapes even on strong vowels, and the breath of each
 * consonant passes through the same mouth, giving the low, measured
 * delivery a worn edge without static.
 */
import { speech } from './speech';
import { type Gesture, MOUTH_RATE as fs, sing } from './mouth';
import { blank, dice } from './synth';

function gestures(text: string, seed: number) {
  const r = dice(seed), mouth = speech(text), points: Gesture[] = [];
  const marks = text.replace(/^[. …]+/, '').match(/[.!?…。！？,;:，、；：]+/g) ?? [];
  let start = 0, phrase = 0, end = 0, mark = '', accent = 0, lastPitch = 0;
  for (let i = 0; i < mouth.length; i++) {
    const { until, shape } = mouth[i];
    const length = until - start;
    if (shape === 'shut') { start = until; continue; }
    if (start >= end) {
      phrase = start;
      let j = i;
      while (j + 1 < mouth.length && (mouth[j + 1].shape !== 'shut' || mouth[j + 1].until - mouth[j].until < 0.15)) j++;
      end = mouth[mouth[j].shape === 'shut' ? j - 1 : j].until;
      mark = marks.shift() ?? '';
      accent = 0;
    }
    const gap = mouth[i + 1]?.shape === 'shut' ? mouth[i + 1].until - until : 0;
    const count = Math.max(1, Math.round(length / 0.204));
    let a = start;
    for (let k = 1; k <= count; k++) {
      const b = k === count ? until : start + length * (k + r() * 0.26 - 0.13) / count;
      const span = b - a, final = b === end, force = /[!！]/.test(mark);
      const stress = r() * 0.48 + (accent < 0.52 ? 0.47 : 0.08);
      accent = stress;
      const progress = (a - phrase) / (end - phrase);
      const pitch = 97 + (force ? 7 : 0) - 13 * progress + 11 * stress + 6 * r();
      const level = (0.57 + stress * 0.5) * (force ? 1.15 : 1);
      const [f1, f2] = shape === 'oh' ? [340 + 190 * r(), 750 + 330 * r()]
        : shape === 'ah' ? [620 + 130 * r(), 1050 + 260 * r()] : [335 + 240 * r(), 1320 + 630 * r()];
      const f3 = 2280 + 310 * r();
      const add = (t: number, hz: number, gain: number, low: number, mid: number, high: number, air = 0) =>
        points.push({ at: Math.round(t * fs), pitch: hz, level: gain, f1: low, f2: mid, f3: high, air });
      // Lip closure, tongue stop, fricative or liquid. Keep some voicing
      // across short gaps so the rhythm isn't one isolated note per opening.
      const kind = r(), stop = kind < 0.23, hiss = kind > 0.76, nasal = kind > 0.43 && !hiss;
      const entry = a === phrase ? pitch - 6 : (lastPitch + pitch) / 2;
      const low = nasal ? 255 : 315 + 100 * r(), mid = stop ? 1690 : nasal ? 1100 : 850 + 600 * r();
      const high = kind >= 0.23 && kind <= 0.43 ? 1660 : 2350;
      if (a === phrase) add(a, entry, 0, low, mid, high);
      const edge = Math.min(span * 0.25, 0.014 + r() * 0.03);
      add(a + (stop ? 0.002 : edge * 0.42), entry, stop ? 0.025 : hiss ? 0.14 : nasal ? 0.36 : 0.56, low, mid, high, hiss ? 0.85 : 0);
      if (stop) add(a + 0.006, entry, 0.12, low, mid, high, 1.35);
      add(a + edge, pitch - 2, level * 0.84, f1 * 0.92, f2 * 0.85 + mid * 0.15, f3, hiss ? 0.18 : 0);
      add(a + span * (0.32 + r() * 0.24), pitch + 6 * stress, level, f1, f2, f3);
      lastPitch = pitch + (final ? /[?？]/.test(mark) ? 16 : -13 : 3 - r() * 10);
      const closed = k === count && gap > 0;
      add(b - Math.min(0.012, span * 0.1), lastPitch, level * (final ? 0.49 : closed ? 0.67 : 0.82),
        f1 * (0.73 + r() * 0.29), f2 + 320 * r() - 160, f3 - 200 * r());
      if (final) {
        add(b + 0.013, lastPitch - 2, 0.17, 320, 1190, 2200, 0.12);
        add(b + 0.046, lastPitch - 4, 0, 300, 1200, 2200);
      } else if (closed) {
        add(b + gap * (0.29 + 0.42 * r()), lastPitch, r() ** 1.6 * 0.58, 250, 1090, 2150, r() < 0.23 ? 0.38 : 0);
      }
      a = b;
    }
    start = until;
  }
  return { points, out: blank(start + 0.075) };
}

export function speak(text: string, seed: number): Float32Array {
  const { points, out } = gestures(text, seed);
  return sing(points, out, seed ^ 0x751ab);
}
