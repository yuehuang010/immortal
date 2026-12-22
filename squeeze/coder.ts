/**
 * The page's own way of packing, the same code in the build and in the page. Text is packed much as LZMA does it: what was said before is
 * pointed at, and every choice is one bit, guessed from the ones before it and written in as little space as the guess allows.
 * Whole numbers only, so that every browser reads it the same. It is built to be read fast: stronger packing was tried, and took a second to open.
 */

/** Chances are kept as sixteen bits, and below them five that count how often each was used: a new one moves fast, an old one slowly. */
const EVEN = 32768 << 5;
const steps = (most: number) => Int32Array.from({ length: 32 }, (_, i) => Math.round(65536 / (Math.min(i, most) + 1.6)));
const QUICK = steps(12), SLOW = steps(24);
const learnt = (v: number, bit: number, pace: Int32Array) => {
  const n = v & 31, p = v >>> 5;
  return ((p + ((((bit ? 65535 : 0) - p) * pace[n]) >> 16)) << 5) | (n < 31 ? n + 1 : 31);
};
const table = (bits: number) => new Uint32Array(1 << bits).fill(EVEN);

export type Coder = ReturnType<typeof coder>;
/** Reads bits from the bytes given, or, without any, writes them. `bit(p, b)` takes the chance of a one in 4096 and returns the bit. */
export function coder(from?: Uint8Array) {
  const out: number[] = [];
  let range = 0xffffffff, value = 0, at = 0, low = 0, held = 0, waiting = 1;
  if (from) while (at < 5) value = ((value << 8) | from[at++]) >>> 0;
  function shift() {
    if (low < 0xff000000 || low > 0xffffffff) {
      const carry = low > 0xffffffff ? 1 : 0;
      for (let b = held; waiting; waiting--, b = 255) out.push((b + carry) & 255);
      held = (low >>> 24) & 255;
    }
    waiting++;
    low = (low & 0xffffff) * 256;
  }
  return {
    bit(p: number, b: number): number {
      const bound = (range >>> 12) * p;
      if (from) {
        if (value < bound) { range = bound; b = 1; } else { value -= bound; range -= bound; b = 0; }
        while (range < 0x1000000) { range = (range << 8) >>> 0; value = ((value << 8) | from[at++]) >>> 0; }
      } else {
        if (b) range = bound; else { low += bound; range -= bound; }
        while (range < 0x1000000) { range *= 256; shift(); }
      }
      return b;
    },
    end(): Uint8Array { for (let i = 0; i < 5; i++) shift(); return Uint8Array.from(out); },
  };
}

/** One step of a text: a letter when `length` is 0, else a repeat from `back` letters ago. `again` is which of the last four distances it is, or -1. */
export type Step = { length: number; back: number; again: number };
/** What the build hands in when it writes: the text, its steps, and where to note what each letter and each choice cost, in bits. */
export type Writing = { bytes: Uint8Array; steps?: Step[]; letters: Float32Array; spent: Float64Array; times: Float64Array };

/** Where each kind of choice keeps its chances. */
export const KIND = { repeat: 0, again: 64, latest: 80, second: 96, third: 97, size: 128, sizeEnd: 256, near: 2048, middle: 3000, far: 4096 };

/** Codes `n` bytes: those handed in when writing, those found when reading. */
export function text(code: Coder, n: number, w?: Writing): Uint8Array {
  const out = w?.bytes ?? new Uint8Array(n), chances = table(13), one = table(17), two = table(18), last = [1, 1, 1, 1];
  const chance = (v: number) => Math.min(4095, v >>> 9 || 1), cost = (p: number, bit: number) => -Math.log2((bit ? p : 4096 - p) / 4096);
  function choose(c: number, b: number): number {
    const v = chances[c], p = chance(v), bit = code.bit(p, b);
    if (w) { w.spent[c * 2 + bit] += cost(p, bit); w.times[c * 2 + bit]++; }
    chances[c] = learnt(v, bit, SLOW);
    return bit;
  }
  /** A letter, from the one before it and from the two before it. After a repeat, the letter the repeat would have had next is no longer likely. */
  function letter(i: number, after: number) {
    const before = i ? out[i - 1] : 0, hash = Math.imul((before | (i > 1 ? out[i - 2] : 0) << 8) + 1, 0x9e3779b1), unlikely = after ? out[i - last[0]] | 256 : 0, v = out[i];
    let c = 1;
    for (let b = 7; b >= 0; b--) {
      const x = unlikely && unlikely >>> (b + 1) === c ? 65536 + ((unlikely >>> b & 1) << 8 | c) : before << 8 | c, y = (hash + Math.imul(c, 0x5bd1e995)) >>> 14;
      const p = Math.min(4095, (two[y] & 31 ? (one[x] + two[y]) >>> 10 : one[x] >>> 9) || 1), bit = code.bit(p, (v >>> b) & 1);
      if (w) w.letters[i] += cost(p, bit);
      one[x] = learnt(one[x], bit, SLOW);
      two[y] = learnt(two[y], bit, QUICK);
      c = c * 2 + bit;
    }
    out[i] = c & 255;
  }
  let state = 0;
  for (let i = 0, s = 0; i < n; ) {
    const step = w?.steps?.[s++], before = i ? out[i - 1] : 0;
    if (!choose(KIND.repeat + state * 4 + (before > 96 && before < 123 ? 1 : before < 48 ? 2 : 0), step?.length ? 1 : 0)) {
      letter(i++, state & 1);
      state = (state << 1) & 7;
      continue;
    }
    let again = step ? step.again : 0, back = step ? step.back : 0;
    const known = choose(KIND.again + state, again >= 0 ? 1 : 0);
    if (known) {
      again = choose(KIND.latest + state, again === 0 ? 1 : 0) ? 0 : choose(KIND.second, again === 1 ? 1 : 0) ? 1 : choose(KIND.third, again === 2 ? 1 : 0) ? 2 : 3;
      back = last.splice(again, 1)[0];
    }
    // Lengths and distances: first how many bits long, then the bits.
    const size = step ? step.length - 1 : 0, long = 31 - Math.clz32(size);
    let bits = 0, v = 1;
    while (choose(KIND.size + known * 32 + bits, bits < long ? 1 : 0)) bits++;
    for (let k = bits - 1; k >= 0; k--) v = v * 2 + choose(KIND.sizeEnd + known * 512 + (bits << 5 | (bits < 6 ? v & 31 : k)), (size >>> k) & 1);
    const length = v + 1;
    if (!known) {
      const far = back - 1, slot = step ? slotOf(far) : 0;
      let m = 1;
      for (let k = 5; k >= 0; k--) m = m * 2 + choose(KIND.near + Math.min(length - 2, 3) * 64 + m, (slot >>> k) & 1);
      m -= 64;
      const wide = m >> 1;
      v = m < 2 ? m : 2 + (m & 1);
      for (let k = wide - 2; k >= 0; k--)
        v = v * 2 + (k > 3 ? code.bit(2048, (far >>> k) & 1) : choose(wide < 6 ? KIND.far + m * 32 + (v & 31) : KIND.middle + (1 << (3 - k) | (v & ((1 << (3 - k)) - 1))), (far >>> k) & 1));
      back = v + 1;
      last.pop();
    }
    last.unshift(back);
    if (!w) for (let k = 0; k < length; k++) out[i + k] = out[i + k - back];
    i += length;
    state = ((state << 1) & 7) | 1;
  }
  return out;
}
/** A distance's length in bits, and its second bit. */
export function slotOf(far: number): number {
  if (far < 2) return far;
  const bits = 31 - Math.clz32(far);
  return bits * 2 + ((far >>> (bits - 1)) & 1);
}

/** Codes a picture of only on and off, a byte for each pixel, each guessed from ten near pixels above and to the left, and from eighteen. */
export function outline(code: Coder, w: number, h: number, pixels?: Uint8Array): Uint8Array {
  // Three clear columns on each side and three rows above, so that no neighbour needs a check.
  const W = w + 6, all = new Uint8Array(W * (h + 3)), near = table(10), wide = table(18);
  for (let y = 3; y < h + 3; y++) for (let x = 3, i = y * W + 3; x < w + 3; x++, i++) {
    const a = i - W, b = a - W, c = b - W;
    const close = all[i - 1] | all[i - 2] << 1 | all[a - 1] << 2 | all[a] << 3 | all[a + 1] << 4 | all[b] << 5 | all[a - 2] << 6 | all[a + 2] << 7 | all[b - 1] << 8 | all[b + 1] << 9;
    const more = close | all[i - 3] << 10 | all[a + 3] << 11 | all[b - 2] << 12 | all[b + 2] << 13 | all[c] << 14 | all[a - 3] << 15 | all[c - 1] << 16 | all[c + 1] << 17;
    const u = near[close], v = wide[more], p = Math.min(4095, ((v & 31) < 2 ? u >>> 9 : (u + v * 3) / 2048) | 0) || 1;
    const bit = (all[i] = code.bit(p, pixels ? pixels[(y - 3) * w + x - 3] : 0));
    near[close] = learnt(u, bit, SLOW);
    wide[more] = learnt(v, bit, SLOW);
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) out.set(all.subarray((y + 3) * W + 3, (y + 3) * W + 3 + w), y * w);
  return out;
}
