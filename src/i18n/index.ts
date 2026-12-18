import { zhHans } from './zh-Hans';

/**
 * Every language the game speaks. English is written in the code, the levels and the story, and is the key to all the others, so a text
 * with no translation yet simply shows in English. How to write text that can be translated, and how to add a language: docs/LANGUAGES.md.
 */
export const LANGUAGES = {
  en: { name: 'English', words: null },
  'zh-Hans': { name: '简体中文', words: zhHans },
} satisfies Record<string, { name: string; words: Record<string, string> | null }>;
export type Language = keyof typeof LANGUAGES;

const KEY = 'immortal.language';
const known = (l: string | null): l is Language => !!l && Object.hasOwn(LANGUAGES, l);

/** What the player chose before, or else what their browser prefers. */
function first(): Language {
  if (typeof document === 'undefined') return 'en';
  try { const kept = localStorage.getItem(KEY); if (known(kept)) return kept; } catch { /* storage unavailable */ }
  return navigator.languages?.map((l) => (/^zh/i.test(l) ? 'zh-Hans' : l.slice(0, 2).toLowerCase())).find(known) ?? 'en';
}

let now: Language = 'en';
let words: Record<string, string> | null = null;
export const language = (): Language => now;
/** Speak this language from now on. What is on screen already must be drawn again. */
export function speak(l: Language): void {
  now = l;
  words = LANGUAGES[l].words;
  if (typeof document === 'undefined') return;
  document.documentElement.lang = l;
  document.title = tr('Immortal');
}
/** As `speak`, and remember it for next time. */
export function choose(l: string): void {
  if (!known(l)) return;
  speak(l);
  try { localStorage.setItem(KEY, l); } catch { /* storage unavailable */ }
}

const has = (key: string): boolean => !!words && Object.hasOwn(words, key);

/**
 * The player's own language for an English text: tr('Not enough gold'), tr(UNITS[t].label), or with values in it, tr`Win ${name} to unlock`.
 * Values are put in as they are, so translate names first. Their order may differ in the translation: the key of the last example is
 * 'Win {0} to unlock'.
 */
export function tr(text: string | TemplateStringsArray, ...values: (string | number)[]): string {
  const key = typeof text === 'string' ? text : text.reduce((all, part, i) => `${all}{${i - 1}}${part}`);
  const out = has(key) ? words![key] : key;
  // Set with a typographer's apostrophe, as in a book.
  return (typeof text === 'string' ? out : out.replace(/\{(\d+)\}/g, (_, i) => String(values[+i]))).replace(/(\p{L})'(\p{L})/gu, '$1’$2');
}

/** Several things in a row: "Spearman, Archer". */
export const listed = (all: string[]): string => all.join(tr(', '));

/** A company's name. Most are put together when it is mustered, as in "Ashen Levy", and kept that way in saves. One the player thought up stays as it is. */
export function companyName(name: string): string {
  if (has(name)) return tr(name);
  const i = name.indexOf(' '), word = name.slice(0, i);
  return i > 0 && has(word) ? tr`${tr(word)} ${tr(name.slice(i + 1))}` : name;
}

speak(first());
