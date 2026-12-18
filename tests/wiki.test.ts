// Keeps the wiki true to the game: its facts are drawn from the rules by src/wiki/facts.ts, and written to src/wiki/facts.json here
// whenever they have changed, so a change to a soldier or a rule reaches the wiki on the next test run. On CI a stale file fails instead.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildFacts } from '../src/wiki/facts';
import { GROUPS } from '../src/wiki/groups';

const FILE = new URL('../src/wiki/facts.json', import.meta.url);

describe('wiki facts', () => {
  const facts = buildFacts(), text = JSON.stringify(facts, null, 2) + '\n';

  it('are up to date with the game', () => {
    const before = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
    if (before === text) return;
    if (process.env.CI) expect(before, 'src/wiki/facts.json is out of date: run npm test or npm run wiki and commit it').toBe(text);
    writeFileSync(FILE, text);
  });

  it('list every soldier in the contents, once', () => {
    const listed = GROUPS.flatMap(([, t]) => t);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual(Object.keys(facts.soldiers).sort());
  });

  it('are what the wiki reads, with no rule numbers typed into its words', () => {
    const src = readFileSync(new URL('../src/wiki/articles.ts', import.meta.url), 'utf8');
    // Types only from the game: its values reach the wiki through facts.json.
    expect(src).not.toMatch(/^import (?!type )[^;]*from '\.\.\/sim\//m);
    expect(src).not.toMatch(/^import (?!type )[^;]*from '\.\/facts'/m);
    // A multiplier, a count of tiles or seconds, or a share written out in the prose would be a number the game could change under it.
    expect(src.match(/×\d|\d+(\.\d+)? (tiles|seconds|times)|\b(a quarter|a third|half|twice|four|three)\b(?! of the)/g) ?? []).toEqual([]);
  });
});
