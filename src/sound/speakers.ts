/** The speakers' voices, made by Astra.
 * Maud places each vowel precisely and steps down a little. The prince takes
 * a breath and gathers conviction. The townswoman carries broad, warm swells
 * across the lips closing. The soldier hits the front of a syllable and cuts it short.
 */
import type { Recipe } from './effects';
import { HARL, type Gesture, MOUTH_RATE as fs, sing, type Throat } from './mouth';
import { speech } from './speech';
import { blank, dice } from './synth';

type Speaker = 'maud' | 'prince' | 'townsfolk' | 'soldier';
type Head = Throat & { scale: number };
// Scale the first three resonances together. A smaller mouth has shorter air columns.
const maud = { scale: 1.17, top: 4010, wobble: 0.044, rough: 0.24, breath: 0.013, loud: 0.116 };
const prince = { scale: 1.05, top: 3640, wobble: 0.019, rough: 0.09, breath: 0.021, loud: 0.116 };
const townsfolk = { scale: 1.12, top: 3830, wobble: 0.034, rough: 0.16, breath: 0.009, loud: 0.116 };
const soldier = { scale: 1, top: 3540, wobble: 0.032, rough: 0.19, breath: 0.005, loud: 0.116 };

// Times in seconds for the beat, the approach to the vowel and the release.
// Swing is the pitch excursion in Hz on a stressed syllable.
const voices = {
  maud: { head: maud, hz: 180, swing: 11, beat: 0.21, attack: 0.023, release: 0.032, link: 0.27 },
  prince: { head: prince, hz: 140, swing: 16, beat: 0.205, attack: 0.042, release: 0.051, link: 0.41 },
  townsfolk: { head: townsfolk, hz: 210, swing: 34, beat: 0.23, attack: 0.034, release: 0.059, link: 0.54 },
  soldier: { head: soldier, hz: 118, swing: 13, beat: 0.174, attack: 0.017, release: 0.024, link: 0.21 },
};

function score({ scale }: Head) {
  const points: Gesture[] = [];
  function add(time: number, pitch: number, level: number, low: number, mid: number, high: number, air = 0) {
    points.push({ at: Math.round(time * fs), pitch, level, f1: low * scale, f2: mid * scale, f3: high * scale, air });
  }
  return { points, add };
}

function voice(who: Speaker) {
  const { head, hz, swing, beat, attack, release, link } = voices[who];
  const warm = who === 'townsfolk', young = who === 'prince', brisk = who === 'soldier';
  return (text: string, seed: number) => {
    const mouth = speech(text), r = dice(seed), { points, add } = score(head);
    const marks = text.replace(/^[\s.…—]+/, '').match(/[.!?…。！？,;:，、；：—]+/g) ?? [];
    let start = 0, phrase = 0, end = 0, mark = '', last = hz, stress = 0;
    for (let i = 0; i < mouth.length; i++) {
      const { shape, until } = mouth[i];
      if (shape === 'shut') { start = until; continue; }
      // Only punctuation gives the lips a rest of 150 ms or more.
      if (start >= end) {
        phrase = start;
        end = until;
        for (let j = i + 1; j < mouth.length; j++) {
          if (mouth[j].shape !== 'shut') end = mouth[j].until;
          else if (mouth[j].until - end >= 0.15) break;
        }
        mark = marks.shift() ?? '';
        stress = 0;
      }
      const cry = /[!！]/.test(mark), question = /[?？]/.test(mark);
      const gap = mouth[i + 1]?.shape === 'shut' ? mouth[i + 1].until - until : 0;
      const count = Math.max(1, Math.round((until - start) / beat));
      let a = start;
      for (let k = 1; k <= count; k++) {
        const b = k === count ? until : start + (until - start) * (k + 0.32 * (r() - 0.5)) / count;
        const span = b - a, first = a === phrase, final = b === end;
        const progress = (a - phrase) / (end - phrase);
        const care = young ? Math.max(0, 1 - (a - phrase) / 0.65) : 0;
        // Leave room after an accent. Very short openings usually belong to their neighbour.
        stress = (0.16 + r() * 0.49 + (stress < 0.48 ? 0.35 : 0)) * Math.min(1, span / 0.12);
        // In "back!" the face changes again for the last 50 ms. Put the
        // catch on the open vowel, then carry its rise across that change.
        const lift = warm && cry && end - b < 0.07;
        const catchVoice = lift && span >= 0.1;
        const pitch = hz + swing * (0.35 - progress + 0.62 * (stress - 0.5) + 0.3 * (r() - 0.5)
          + (cry ? 0.55 : 0) - care * 0.53);
        const entry = first ? pitch - swing * (warm || young ? 0.78 : 0.18) : last * 0.65 + pitch * 0.35;
        const crest = lift ? Math.max(entry, pitch + swing * stress * 1.25) : pitch + swing * stress * 0.55;
        const level = (0.52 + stress * 0.55) * (1 - care * 0.3) * (cry ? 1.12 : 1);
        const low = (shape === 'oh' ? 355 + 155 * r() : shape === 'ah' ? 620 + 125 * r() : 345 + 215 * r())
          * (warm ? 1.07 : who === 'maud' ? 0.94 : 1);
        const mid = (shape === 'oh' ? 760 + 280 * r() : shape === 'ah' ? 1070 + 250 * r() : 1330 + 610 * r())
          + (brisk ? 145 : warm ? -65 : 0);
        const high = 2320 + 280 * r();
        // A tongue stop, fricative, nasal or smooth glide. Carry the vowel
        // straight through quick changes of lip shape within a syllable.
        const kind = r(), glide = !first && k === 1 && mouth[i - 1]?.shape !== 'shut';
        const stop = !glide && kind < (brisk || who === 'maud' ? 0.37 : 0.17);
        const hiss = !glide && kind > 0.77, nose = !glide && !stop && kind < 0.57;
        const edge = Math.min(span * 0.27, attack * (0.7 + 0.6 * r() + care * 0.43));
        const f1 = nose ? 255 : 310 + 90 * r(), f2 = nose ? 1080 : stop || hiss ? 1710 : 950 + 480 * r();
        if (first) add(a, entry, 0, f1, f2, 2300);
        if (!glide) {
          add(a + edge * 0.32, entry, stop ? 0.04 : hiss ? 0.18 : nose ? 0.36 : 0.48, f1, f2, nose ? 2110 : 2340,
            hiss ? 1.1 : care * 0.66);
          if (stop) add(a + edge * 0.55, entry, 0.16, f1, f2, 2400, 1.3);
        }
        add(a + edge, lift ? entry : (entry + pitch) / 2, level * (brisk ? 0.96 : 0.76), low * 0.91, mid, high, care * 0.28);
        const peak = (brisk ? 0.29 : warm ? 0.47 : 0.38) + r() * 0.18;
        add(a + span * peak, crest, level, low, mid, high);
        // The last cry catches briefly in her throat before lifting again.
        if (catchVoice) add(a + span * 0.74, crest - 12, level * 0.43, low * 0.91, mid, high, 0.85);
        const finish = question ? 1.25 : brisk ? -1.2 : -0.85;
        last = pitch + swing * (lift ? 1.1 : final ? finish : 0.19 - r() * 0.57);
        if (lift && !catchVoice) last = Math.max(last, entry);
        const closed = k === count && gap > 0;
        add(b - Math.min(0.012, span * 0.1), last, level * (final ? 0.46 : closed ? 0.64 : 0.84),
          low * (0.76 + r() * 0.25), mid + 280 * r() - 140, high - 170 * r());
        if (final) {
          add(b + release * 0.28, last, 0.16, 310, 1150, 2140, young ? 0.18 : 0);
          add(b + release, last - 3, 0, 285, 1120, 2100);
        } else if (closed) {
          add(b + gap * (0.3 + 0.37 * r()), last, link * r(), 255, 1070, 2120);
        }
        a = b;
      }
      start = until;
    }
    return sing(points, blank(start + 0.075), seed ^ 0x751ab, head);
  };
}

export const SPEAKERS: Record<Speaker, (text: string, seed: number) => Float32Array> = {
  maud: voice('maud'), prince: voice('prince'), townsfolk: voice('townsfolk'), soldier: voice('soldier'),
};

// The same mouth, with the timing drawn by hand. Vary the register a little
// on repeated clicks as well as changing the individual glottal pulses.
function poke(head: Head, seconds: number, level: number, draw: (add: ReturnType<typeof score>['add']) => void, kinds = 1): Recipe {
  return { seconds, level, kinds, dial: 'voices', make(out, rng) {
    const { points, add } = score(head);
    draw(add);
    const shift = 0.95 + rng() * 0.1;
    for (const point of points) point.pitch *= shift;
    sing(points, out, Math.floor(rng() * 0x100000000), head);
  } };
}

const harl = { ...HARL, scale: 1 };
export const POKES = {
  harlGrunt: poke(harl, 0.4, 0.248, add => {
    add(0, 91, 0, 310, 1100, 2140);
    add(0.03, 95, 0.65, 295, 1060, 2120, 0.43);
    add(0.094, 112, 1, 265, 1030, 2100);
    add(0.21, 97, 0.82, 240, 970, 2060);
    add(0.31, 86, 0.37, 225, 940, 2050);
    add(0.366, 84, 0, 220, 940, 2050);
  }, 2),
  harlSigh: poke(harl, 1.2, 0.312, add => {
    add(0, 106, 0, 380, 1220, 2300);
    add(0.046, 110, 0.46, 360, 1170, 2250, 2);
    add(0.17, 112, 0.87, 320, 1110, 2180, 1.2);
    add(0.43, 94, 0.74, 275, 1030, 2100, 1.45);
    add(0.74, 83, 0.42, 250, 960, 2060, 2.8);
    add(1, 79, 0.19, 240, 920, 2020, 2);
    add(1.17, 78, 0, 240, 920, 2020);
  }),
  maudCough: poke(maud, 0.69, 0.354, add => {
    // Two catches against a closed throat, the second higher and more deliberate.
    for (const t of [0, 0.294]) {
      const p = t ? 192 : 174;
      add(t, p, 0, 290, 1260, 2200);
      add(t + 0.018, p + 17, 0.68, 530, 1380, 2380, 3.4);
      add(t + 0.047, p - 26, 0.88, 470, 1240, 2310, 2.6);
      add(t + 0.076, p - 9, 0.39, 330, 1130, 2200, 0.9);
      add(t + 0.102, p, 0.79, 370, 1180, 2260, 1.2);
      add(t + (t ? 0.24 : 0.16), p - 21, 0.44, 280, 1080, 2130, 0.34);
      add(t + (t ? 0.34 : 0.216), p - 24, 0, 260, 1050, 2100);
    }
  }, 2),
  princeLaugh: poke(prince, 0.5, 0.369, add => {
    add(0, 143, 0, 390, 1630, 2470);
    add(0.032, 157, 0.52, 520, 1590, 2480, 2.6);
    add(0.082, 178, 0.93, 630, 1480, 2440, 0.72);
    add(0.16, 144, 0.13, 410, 1540, 2370, 1.9);
    add(0.215, 158, 0.59, 565, 1490, 2400, 1.6);
    add(0.29, 135, 0.41, 460, 1380, 2350, 1.9);
    add(0.46, 122, 0, 310, 1140, 2230);
  }),
  townsfolkTut: poke(townsfolk, 0.37, 0.242, add => {
    add(0, 194, 0, 330, 1150, 2290);
    add(0.022, 201, 0.65, 440, 1030, 2350, 0.34);
    add(0.105, 263, 1, 575, 940, 2410);
    add(0.19, 239, 0.84, 490, 860, 2360);
    add(0.286, 187, 0.53, 365, 760, 2270);
    add(0.318, 182, 0, 315, 750, 2250);
  }),
  soldierSir: poke(soldier, 0.41, 0.254, add => {
    // Draw the tongue back to bring the third resonance down as the pitch rises.
    add(0, 111, 0, 330, 1950, 2680);
    add(0.028, 110, 0.23, 350, 2010, 2700, 2.3);
    add(0.079, 107, 0.72, 470, 1640, 2400, 0.38);
    add(0.153, 115, 0.95, 510, 1430, 1990);
    add(0.29, 144, 0.74, 395, 1280, 1680);
    add(0.36, 152, 0.26, 320, 1220, 1660);
    add(0.39, 151, 0, 300, 1210, 1670);
  }, 2),
};
