// Finds the cheapest way to say a text in letters and repeats. Only the build does this; the page reads the result.
import { type Step, type Writing, KIND, coder, slotOf, text } from './coder';

const LONG = 300, TRIES = 400, FAR = 1e30;

/** Prices in bits, from what each choice cost on average the last time round. */
function prices(w: Writing | null) {
  const mean = (cells: number[], bit: number, guess: number) => {
    let spent = 0, times = 0;
    if (w) for (const c of cells) { spent += w.spent[c * 2 + bit]; times += w.times[c * 2 + bit]; }
    return times > 3 ? spent / times : guess;
  };
  const states = [0, 1, 2, 3, 4, 5, 6, 7], repeat = (after: number) => states.filter((s) => (s & 1) === after).flatMap((s) => [0, 1, 2].map((k) => KIND.repeat + s * 4 + k));
  const again = mean(states.map((s) => KIND.again + s), 1, 1.5), not = again + mean(states.map((s) => KIND.latest + s), 0, 1.3);
  const sizes = [0, 1].map((known) => Array.from({ length: 600 }, (_, length) => {
    if (length < 2) return FAR;
    const size = length - 1, long = 31 - Math.clz32(size);
    let sum = 0, v = 1;
    for (let k = 0; k <= long; k++) sum += mean([KIND.size + known * 32 + k], k < long ? 1 : 0, 1);
    for (let k = long - 1; k >= 0; k--) { const bit = (size >>> k) & 1; sum += mean([KIND.sizeEnd + known * 512 + (long << 5 | (long < 6 ? v & 31 : k))], bit, 1); v = v * 2 + bit; }
    return sum;
  }));
  const slots = [0, 1, 2, 3].map((l) => Array.from({ length: 64 }, (_, slot) => {
    let sum = 0, m = 1;
    for (let k = 5; k >= 0; k--) { const bit = (slot >> k) & 1; sum += mean([KIND.near + l * 64 + m], bit, 2); m = m * 2 + bit; }
    return sum;
  }));
  return {
    letter: [0, 1].map((after) => mean(repeat(after), 0, 0.6)), repeat: [0, 1].map((after) => mean(repeat(after), 1, 1.2)),
    again: [again + mean(states.map((s) => KIND.latest + s), 1, 0.7), not + mean([KIND.second], 1, 1), not + mean([KIND.second], 0, 1) + mean([KIND.third], 1, 1), not + mean([KIND.second], 0, 1) + mean([KIND.third], 0, 1)],
    fresh: mean(states.map((s) => KIND.again + s), 0, 0.6),
    size: (known: number, length: number) => (length < 600 ? sizes[known][length] : sizes[known][599] + 3),
    back: (back: number, length: number) => { const slot = slotOf(back - 1); return slots[Math.min(length - 2, 3)][slot] + Math.max(0, (slot >> 1) - 1) * 0.97; },
  };
}

/** The cheapest path from the start of the text to its end, at these prices. */
function plan(d: Uint8Array, letters: Float32Array, cost: ReturnType<typeof prices>): Step[] {
  const n = d.length, price = new Float32Array(n + 1).fill(FAR), from = new Int32Array(n + 1), length = new Int32Array(n + 1), back = new Int32Array(n + 1), again = new Int8Array(n + 1);
  const last = new Int32Array((n + 1) * 4).fill(1), pairs = new Int32Array(1 << 16).fill(-1), threes = new Int32Array(1 << 18).fill(-1), fours = new Int32Array(1 << 18).fill(-1), earlier = new Int32Array(n);
  const same = (a: number, b: number) => { let l = 0; while (b + l < n && l < 5000 && d[a + l] === d[b + l]) l++; return l; };
  const offer = (i: number, l: number, sum: number, distance: number, which: number) => {
    if (sum >= price[i + l]) return;
    price[i + l] = sum; from[i + l] = i; length[i + l] = l; back[i + l] = distance; again[i + l] = which;
  };
  price[0] = 0;
  for (let i = 0; i < n; i++) {
    const here = i * 4, was = from[i] * 4;
    if (i && !length[i]) for (let k = 0; k < 4; k++) last[here + k] = last[was + k];
    else if (i) { last[here] = back[i]; for (let k = 0, to = 1; k < 4 && to < 4; k++) if (k !== again[i]) last[here + to++] = last[was + k]; }
    const after = length[i] ? 1 : 0;
    offer(i, 1, price[i] + letters[i] + cost.letter[after], 0, 0);
    if (length[i + 1] === 1 && !back[i + 1]) length[i + 1] = 0;
    let best = 1, far = false;
    for (let r = 0; r < 4; r++) {
      const distance = last[here + r];
      if (distance > i) continue;
      const l = same(i - distance, i), base = price[i] + cost.repeat[after] + cost.again[r];
      for (let k = l > LONG ? l : 2; k <= l; k++) offer(i, k, base + cost.size(1, k), distance, r);
      if (l > LONG) far = true;
    }
    if (i + 3 >= n) continue;
    const two = d[i] | d[i + 1] << 8, three = Math.imul(two | d[i + 2] << 16, 0x9e3779b1) >>> 14, four = Math.imul(two | d[i + 2] << 16 | d[i + 3] << 24, 0x9e3779b1) >>> 14;
    const look = (j: number) => {
      const l = j < 0 || (i + best < n && d[j + best] !== d[i + best]) ? 0 : same(j, i), base = price[i] + cost.repeat[after] + cost.fresh;
      if (l <= best) return;
      for (let k = l > LONG ? l : best + 1; k <= l; k++) offer(i, k, base + cost.size(0, k) + cost.back(i - j, k), i - j, -1);
      best = l;
    };
    if (!far) {
      look(pairs[two]);
      look(threes[three]);
      for (let j = fours[four], t = 0; j >= 0 && t < TRIES && best <= LONG; t++, j = earlier[j]) look(j);
    }
    pairs[two] = threes[three] = i;
    earlier[i] = fours[four];
    fours[four] = i;
  }
  const steps: Step[] = [];
  for (let i = n; i > 0; i = from[i]) steps.push({ length: length[i], back: back[i], again: again[i] });
  return steps.reverse();
}

/** Packs a text. Each round prices the choices by what the round before paid. */
export function pack(bytes: Uint8Array, rounds = 4): Uint8Array {
  const n = bytes.length, write = (steps: Step[]) => {
    const c = coder(), w: Writing = { bytes, steps, letters: new Float32Array(n), spent: new Float64Array(1 << 14), times: new Float64Array(1 << 14) };
    text(c, n, w);
    return { w, made: c.end() };
  };
  const first = write(Array.from({ length: n }, () => ({ length: 0, back: 0, again: 0 }))), { letters } = first.w;
  let best = first.made, w: Writing | null = null;
  for (let r = 0; r < rounds; r++) {
    const next = write(plan(bytes, letters, prices(w)));
    w = next.w;
    w.letters.forEach((v, i) => { if (v) letters[i] = v; });
    if (next.made.length < best.length) best = next.made;
  }
  return best;
}
