/** The timing of a spoken line. The painted face moves its mouth by it, and the voice speaks by it, so the two stay together. */
export type Mouth = 'shut' | 'eh' | 'ah' | 'oh';
/** What the mouth does while a text is spoken: each shape, and the second at which it ends. */
export function speech(text: string): { shape: Mouth; until: number }[] {
  const out: { shape: Mouth; until: number }[] = [];
  let t = 0;
  const add = (shape: Mouth, seconds: number) => { t += seconds; const last = out.at(-1); if (last?.shape === shape) last.until = t; else out.push({ shape, until: t }); };
  const cry = /[!！]/.test(text);
  for (const word of text.split(/\s+/)) {
    // Chinese: one opening of the mouth for each character, and a rest at each mark.
    if (/\p{Script=Han}/u.test(word)) {
      for (const c of word) {
        if (/\p{Script=Han}/u.test(c)) { add(cry && c.charCodeAt(0) % 3 === 0 ? 'ah' : c.charCodeAt(0) % 3 === 1 ? 'oh' : 'eh', 0.15); add('shut', 0.05); }
        else if (/[。！？…—]/.test(c)) add('shut', 0.3); else if (/[，、；：]/.test(c)) add('shut', 0.18);
      }
      continue;
    }
    // The widest mouth is for long words and cries; used for every a, it looks like shouting. One opening for each run of vowels, with the lips meeting on m, b and p.
    for (const [part] of word.toLowerCase().matchAll(/[aeiouy]+|[mbp]+|[^aeioumbpy\s]+/g)) {
      if (/^[mbp]/.test(part)) add('shut', 0.06);
      else if (/^[aeiouy]/.test(part)) add(/^a/.test(part) && (cry || word.length > 5) ? 'ah' : /^[ou]/.test(part) ? 'oh' : 'eh', 0.13);
      else if (/[a-z0-9]/.test(part)) add('eh', 0.05);
    }
    add('shut', /[.!?…]["')]*$/.test(word) ? 0.38 : /[,;:]$/.test(word) ? 0.2 : 0.06);
  }
  return out;
}
