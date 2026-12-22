import { readFileSync } from 'node:fs';
import { DEFAULTS } from '../src/game/designs';
import { levels } from '../src/game/levels';
import { notices } from '../src/render/effects';
import { DIFFICULTY } from '../src/sim/ai';
import { BUILDINGS, FORMATIONS, IMPROVEMENTS, LEVELS, UNITS } from '../src/sim/data';
import { COMPANY_NAMES, NAMES, OUTPOST_NAMES } from '../src/sim/world';
import { REALM } from '../src/world/realm';

/** Files whose text the player reads. The level editor is in English only, and so is the list of triggers it shows while a level is tried out. */
const FILES = ['main.ts', 'ui/hud.ts', 'ui/describe.ts', 'ui/designer.ts', 'ui/worldmap.ts', 'ui/saves.ts', 'ui/fittings.ts', 'ui/talk.ts', 'game/save.ts', 'game/game.ts', 'sim/commands.ts', 'world/campaign.ts', 'i18n/index.ts'];
const EDITORS = new Set(['Waiting between actions', 'Off', 'Watching', 'Unnamed', 'Hide', 'Show', 'Fire', 'Set this trigger off now, whatever its conditions', 'English']);

/** Where the quoted text starting at `i` ends. Code inside a template may hold more quotes. */
function close(s: string, i: number): number {
  const q = s[i];
  for (let j = i + 1; j < s.length; j++) {
    if (s[j] === '\\') j++;
    else if (s[j] === q) return j;
    else if (q === '`' && s[j] === '$' && s[j + 1] === '{') j = brace(s, j + 1);
  }
  throw new Error(`Unclosed ${q} at ${s.slice(i, i + 60)}`);
}
function brace(s: string, i: number): number {
  for (let j = i + 1, deep = 1; j < s.length; j++) {
    if (s[j] === '{') deep++; else if (s[j] === '}' && !--deep) return j; else if (`'"\``.includes(s[j])) j = close(s, j);
  }
  throw new Error('Unclosed brace');
}
const plain = (s: string) => s.replace(/\\u\{?([0-9a-f]+)\}?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');

/** Every text in the code that is handed to `tr`, as its key. */
function inCode(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/\btr`/g)) {
    const start = m.index + 3, end = start + source.slice(start - 1).length - 1;
    let key = '', n = 0;
    for (let j = start; j < end; j++) {
      if (source[j] === '`') break;
      if (source[j] === '\\') { key += plain(source.slice(j, j + 2)); j++; } else if (source[j] === '$' && source[j + 1] === '{') { key += `{${n++}}`; j = brace(source, j + 1); } else key += source[j];
    }
    out.push(key);
  }
  for (const m of source.matchAll(/\btr\((?=['"])/g)) { const i = m.index + 3; out.push(plain(source.slice(i + 1, close(source, i)))); }
  // Text in lists and tables is handed over later, by name. It starts with a capital.
  for (const m of source.matchAll(/'((?:<b>)?[A-Z](?:[a-z ]|\\')(?:[^'\\\n]|\\.)*)'/g)) if (!/^[A-Z][a-z]+[A-Z]|^Key[A-Z]|^(Space|Escape|Enter|Tab|Slash|Equal|Minus|Delete|Backspace|QuotaExceededError|Invalid Date)$/.test(m[1])) out.push(plain(m[1]));
  return out.filter((k) => !EDITORS.has(k));
}

const defs = (all: object): string[] => Object.values(all).flatMap((d: { label: string; blurb?: string; says?: string }) => [d.label, d.blurb, d.says].filter((s) => s !== undefined));

/** Everything the player can be shown, in English. */
export function allWords(): Set<string> {
  const out = FILES.flatMap((f) => inCode(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').replace(/\/\*\* Mistakes in a realm[^]*/, '').replace(/^import .*$/gm, '').replace(/^\s*(\/\/|\/?\*).*$/gm, '')));
  out.push(...Object.values(notices), ...defs(UNITS), ...defs(BUILDINGS), ...Object.values(IMPROVEMENTS).flatMap(defs), ...defs(FORMATIONS), ...defs(LEVELS), ...defs(DIFFICULTY), ...NAMES, ...OUTPOST_NAMES, ...COMPANY_NAMES, ...DEFAULTS.map((d) => d.name));
  for (const r of REALM.regions) out.push(r.name, r.about ?? '', r.won ?? '', r.closed ?? '');
  for (const { relief: r } of REALM.regions) if (r) out.push(r.goal, r.next, ...[r.opening, r.near ?? [], r.freed].flat(2), ...[r.captors, r.joins, r.guards].flat().map((b) => b.name ?? ''));
  for (const b of REALM.beats) for (const p of b.pages) out.push(p.title ?? '', p.speaker ?? '', p.text);
  for (const { level: l, builtIn } of levels()) if (l && builtIn) {
    out.push(l.name, l.about, ...l.towns.map((t) => t.name), ...l.companies.map((c) => c.name), ...l.goals.map((g) => g.text));
    for (const a of l.triggers.flatMap((t) => t.then)) for (const k of ['speaker', 'text']) if (typeof a[k] === 'string') out.push(a[k]);
  }
  // Words that begin with a small letter in a list or table, which the search above passes over.
  out.push('gold', 'stone', 'wood', 'iron', 'mana', 'infantry', 'spears', 'plate', 'cavalry', 'archers', 'mages', 'beasts', 'open', 'done', 'failed', 'home', 'their settlement');
  return new Set(out.filter(Boolean));
}
