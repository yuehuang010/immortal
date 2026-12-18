/**
 * Sound made from arithmetic alone: no recordings, so nothing to download, nothing to license, and the game stays one small file.
 * Everything here is plain numbers in and samples out. It runs anywhere and gives the same result for the same seed.
 */
export const RATE = 44100;
export type Rng = () => number;
export function dice(seed: number): Rng {
  let s = seed * 2654435761 >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const index = (seconds: number) => Math.max(0, Math.round(seconds * RATE));
export const blank = (seconds: number): Float32Array => new Float32Array(index(seconds));

/** Rings like struck metal, glass or wood: sines that each die away. `decay` is the time to fall by 60 dB. */
export function ring(out: Float32Array, at: number, partials: [hz: number, amp: number, decay: number][], attack = 0.0005): void {
  for (const [hz, amp, decay] of partials) {
    const from = index(at), k = Math.exp(-6.9 / (decay * RATE)), w = 2 * Math.PI * hz / RATE, end = Math.min(out.length, from + index(decay * 1.2));
    let e = amp;
    for (let i = from, n = 0; i < end; i++, n++) { out[i] += Math.sin(w * n) * e * Math.min(1, n / (attack * RATE)); e *= k; }
  }
}

/** One way a body can ring: its pitch, how strongly, and the time to fall by 60 dB. */
export type Mode = [hz: number, amp: number, decay: number];
/**
 * A body struck or rubbed. Each mode is a tuned filter that rings with whatever reaches it from `drive`, so, unlike `ring`, the push shapes
 * the sound as it does in life: a hard, brief blow rings every mode, a soft one only the low ones.
 */
export function resonate(out: Float32Array, at: number, drive: Float32Array, modes: Mode[]): void {
  const start = index(at);
  for (const [hz, amp, decay] of modes) {
    if (hz <= 0 || hz >= RATE * 0.45) continue;
    const r = Math.exp(-6.9 / (decay * RATE)), w = 2 * Math.PI * hz / RATE, a1 = 2 * r * Math.cos(w), a2 = -r * r, g = amp * Math.sin(w);
    const end = Math.min(out.length, start + drive.length + index(decay * 1.2));
    let y1 = 0, y2 = 0;
    for (let i = start, n = 0; i < end; i++, n++) { const y = a1 * y1 + a2 * y2 + (n < drive.length ? drive[n] : 0); out[i] += y * g; y2 = y1; y1 = y; }
  }
}
/** The push of a blow, lasting `seconds`. Hard things meet briefly, which is what makes them bright. Every blow pushes as much in all. */
export function blow(seconds: number): Float32Array {
  const n = Math.max(1, Math.round(seconds * RATE)), out = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += out[i] = Math.sin(Math.PI * (i + 0.5) / n);
  for (let i = 0; i < n; i++) out[i] /= sum;
  return out;
}
/** A drum's body: a low tone that drops in pitch as it dies. */
export function thump(out: Float32Array, at: number, from: number, to: number, decay: number, amp: number): void {
  const start = index(at), k = Math.exp(-6.9 / (decay * RATE)), drop = Math.exp(-1 / (decay * 0.12 * RATE)), end = Math.min(out.length, start + index(decay * 1.2));
  let phase = 0, e = amp, hz = from;
  for (let i = start, n = 0; i < end; i++, n++) { out[i] += Math.sin(phase) * e * Math.min(1, n / 40); phase += 2 * Math.PI * hz / RATE; hz = to + (hz - to) * drop; e *= k; }
}

interface Hiss { /** Middle of the band, at the start and at the end. */ hz: [number, number]; /** Narrow above 2, wide below 1. */ q?: number; attack?: number; decay: number; amp: number; low?: boolean }
/** Filtered noise: cloth, air, fire, gravel. */
export function hiss(out: Float32Array, at: number, rng: Rng, { hz: [a, b], q = 0.8, attack = 0.001, decay, amp, low = false }: Hiss): void {
  const start = index(at), up = attack * RATE, k = Math.exp(-6.9 / (decay * RATE)), total = index(attack + decay), end = Math.min(out.length, start + total);
  let lp = 0, bp = 0, e = amp;
  for (let i = start, n = 0; i < end; i++, n++) {
    const f = 2 * Math.sin(Math.PI * Math.min(9000, a * (b / a) ** (n / total)) / RATE);
    for (let j = 0; j < 2; j++) { const hp = (rng() * 2 - 1) - lp - bp / q; bp += f * 0.5 * hp; lp += f * 0.5 * bp; }
    if (n > up) e *= k;
    out[i] += (low ? lp : bp) * e * Math.min(1, n / up);
  }
}

/** A plucked string, after Karplus and Strong: a burst of noise going round a delay line that dulls it on each pass. */
export function pluck(out: Float32Array, at: number, hz: number, amp: number, decay: number, rng: Rng, bright = 0.5): void {
  const period = RATE / hz, size = Math.floor(period - 0.5), frac = period - 0.5 - size, line = new Float32Array(size + 1), start = index(at);
  let soft = 0, mean = 0;
  for (let i = 0; i <= size; i++) { soft += (rng() * 2 - 1 - soft) * (0.15 + bright * 0.8); line[i] = soft; mean += soft / (size + 1); }
  // Plucked a little way along the string, which is what gives a lute its hollow note.
  const raw = line.slice(), bite = Math.max(1, Math.floor(size * 0.17));
  for (let i = 0; i <= size; i++) line[i] = raw[i] - mean - (raw[(i + size + 1 - bite) % (size + 1)] - mean) * 0.8;
  const loss = 10 ** (-3 / (decay * hz)), end = Math.min(out.length, start + index(decay));
  let p = 0, last = 0;
  for (let i = start; i < end; i++) {
    const a = line[p], next = line[(p + 1) % (size + 1)], v = a + (next - a) * (1 - frac);
    line[p] = (v + last) * 0.5 * loss; last = v;
    out[i] += v * amp;
    p = (p + 1) % (size + 1);
  }
}

/** Takes out rumble below hearing, ends in silence, and sets the loudest moment to `peak`. */
export function finish(out: Float32Array, peak = 0.9): Float32Array {
  let last = 0, kept = 0, top = 0;
  for (let i = 0; i < out.length; i++) { const v = out[i]; kept = 0.9965 * (kept + v - last); last = v; out[i] = kept; }
  const tail = Math.min(out.length, index(0.02));
  for (let i = 0; i < tail; i++) out[out.length - 1 - i] *= i / tail;
  for (const v of out) top = Math.max(top, Math.abs(v));
  if (top) for (let i = 0; i < out.length; i++) out[i] *= peak / top;
  return out;
}

/** In-place Fourier transform; the length must be a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, half = len >> 1;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += len) {
        const x = re[i + half] * c - im[i + half] * s, y = re[i + half] * s + im[i + half] * c;
        re[i + half] = re[i] - x; im[i + half] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
}

/** Half the usual rate is plenty for held notes, and a loop this long never sounds like one. */
export const LOOP_RATE = 22050, LOOP = 65536;
/** Noise with the given loudness at each pitch, which repeats without a seam. */
export function loop(level: (hz: number) => number, rng: Rng): Float32Array {
  const re = new Float64Array(LOOP), im = new Float64Array(LOOP);
  for (let i = 1; i < LOOP / 2; i++) { const a = level(i * LOOP_RATE / LOOP), p = rng() * 2 * Math.PI; re[i] = a * Math.cos(p); im[i] = a * Math.sin(p); }
  fft(re, im);
  let sum = 0;
  for (const v of re) sum += v * v;
  const k = 0.2 / Math.sqrt(sum / LOOP), out = new Float32Array(LOOP);
  for (let i = 0; i < LOOP; i++) out[i] = re[i] * k;
  return out;
}
/** A held note from many players at once: each overtone is a narrow hill of pitches, not a line, as a section never agrees exactly. `cents` is how wide. */
export function held(hz: number, overtone: (n: number, hz: number) => number, cents: number, rng: Rng): Float32Array {
  const bin = LOOP_RATE / LOOP, level = new Float64Array(LOOP / 2);
  for (let n = 1; n * hz < LOOP_RATE * 0.45; n++) {
    const middle = n * hz, wide = Math.max(bin * 0.6, middle * (2 ** (cents / 1200) - 1)), a = overtone(n, middle);
    for (let i = Math.max(1, Math.floor((middle - wide * 3) / bin)); i <= Math.min(LOOP / 2 - 1, (middle + wide * 3) / bin); i++) level[i] += a * Math.exp(-(((i * bin - middle) / wide) ** 2)) / Math.sqrt(wide);
  }
  return loop((f) => level[Math.round(f / bin)], rng);
}
