import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LANGUAGES, companyName, speak, tr } from '../src/i18n';
import { speech } from '../src/sound/speech';
import { allWords } from './words';

const slots = (s: string) => [...new Set(s.match(/\{\d+\}/g) ?? [])].sort().join();

describe.each(Object.entries(LANGUAGES).filter(([, l]) => l.words))('%s', (_, { words }) => {
  const all = allWords();
  it('has every text the player can see', () => expect([...all].filter((k) => !Object.hasOwn(words!, k))).toEqual([]));
  it('has nothing left over from texts that changed', () => expect(Object.keys(words!).filter((k) => !all.has(k))).toEqual([]));
  it('puts in the same values', () => expect(Object.entries(words!).filter(([k, v]) => slots(k) !== slots(v)).map(([k]) => k)).toEqual([]));
  it('keeps the same markup and paragraphs', () => {
    const marks = (s: string) => (s.match(/<\/?\w+>|\n/g) ?? []).sort().join();
    expect(Object.entries(words!).filter(([k, v]) => marks(k) !== marks(v)).map(([k]) => k)).toEqual([]);
  });
});

describe('Simplified Chinese', () => {
  beforeAll(() => speak('zh-Hans'));
  afterAll(() => speak('en'));
  it('fills in values in its own order', () => expect(tr`${'市集'} finished in ${'西堡'}`).toBe('西堡的市集已建成'));
  it('names companies, and leaves names the player thought up', () => {
    expect(companyName('Ashen Levy')).toBe('灰烬征召队');
    expect(companyName('Ashen Big Ben')).toBe('灰烬Big Ben');
    expect(companyName('Big Ben')).toBe('Big Ben');
    expect(companyName('constructor')).toBe('constructor');
  });
  it('falls back to English', () => expect(tr('Something new')).toBe('Something new'));
  it('gives a spoken line time to be read', () => {
    const line = '巨魔。力气大得像水车，脑子也跟水车差不多。让步兵顶在它面前，剩下的交给弓箭手。', seconds = speech(line).at(-1)!.until;
    expect(seconds).toBeGreaterThan(line.length * 0.18);
    expect(seconds).toBeLessThan(line.length * 0.35);
    expect(new Set(speech(line).map((s) => s.shape)).size).toBeGreaterThan(2);
  });
});
