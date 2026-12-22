// Who beats whom. Every company design against every other, from random angles with sides swapped.
// npx vite-node scripts/balance.ts [fights per pairing, default 20] [stats to try, as JSON: '{"footman":{"atk":12}}']
// The stats are only tried here; the game keeps its own.
import { FRONT_TYPES } from '../src/sim/data';
import type { CompanyDesign } from '../src/sim/types';
import { D, duel as fight, price, trial } from './duel';

const FIGHTS = Number(process.argv[2] ?? 20);
trial(process.argv[3]);
const duel = (a: CompanyDesign, b: CompanyDesign, na = 1, nb = 1, fights = FIGHTS) => fight(a, b, na, nb, fights);
const pct = (n: number) => `${Math.round(n * 100)}`.padStart(4);
const fronts = FRONT_TYPES as readonly string[];
const pairs: [string | null, string | null][] = [[null, null], ['archer', 'archer'], ['mage', 'mage'], ['priest', 'priest'], ['archer', 'mage'], ['archer', 'priest'], ['mage', 'priest']];
const tag = (s: (string | null)[]) => s.map((x) => x?.[0].toUpperCase() ?? '-').join('');

const table = (title: string, rows: CompanyDesign[], cols: CompanyDesign[], name: (d: CompanyDesign) => string, run = (a: CompanyDesign, b: CompanyDesign) => duel(a, b)) => {
  console.log(`\n${title}\n${' '.repeat(16)}${cols.map((d) => name(d).slice(0, 9).padStart(11)).join('')}`);
  for (const a of rows) console.log(name(a).padEnd(16) + cols.map((b) => { const r = run(a, b); return `${pct(r.won)} ${`(${Math.round((r.keptA - r.keptB) * 100)})`.padStart(6)}`; }).join(''));
};
{
  console.log('Row wins % (and strength left over, row minus column)');
  const bare = fronts.map((f) => D(f)), aa = fronts.map((f) => D(f, 'archer', 'archer'));
  table('Fronts alone, one company each', bare, bare, (d) => d.front);
  table('Fronts with two archers, one company each', aa, aa, (d) => d.front);
  // Company counts that cost about the same.
  const n: Record<string, number> = {}; for (const d of aa) n[d.front] = Math.max(1, Math.round(560 / price(d)));
  console.log('\nEqual gold:', aa.map((d) => `${n[d.front]} ${d.front} = ${n[d.front] * price(d)}`).join(', '));
  table('Fronts with two archers, equal gold', aa, aa, (d) => `${n[d.front]} ${d.front}`, (a, b) => duel(a, b, n[a.front], n[b.front], Math.ceil(FIGHTS / 2)));
  if (!process.argv[3]) for (const f of fronts) table(`${f} with supports, against each front with two archers`, pairs.map((p) => D(f, ...p)), aa, (d) => `${d.front} ${tag(d.support)}`);
  const all = fronts.flatMap((f) => pairs.map((p) => D(f, ...p)));
  const score = new Map<string, { w: number; worst: string; low: number; cost: number }>();
  for (const a of all) {
    let w = 0, low = 2, worst = '';
    for (const b of all) { if (a === b) continue; const r = duel(a, b, 1, 1, Math.max(4, Math.round(FIGHTS / 4))); w += r.won; if (r.won < low) { low = r.won; worst = `${b.front} ${tag(b.support)}`; } }
    score.set(`${a.front} ${tag(a.support)}`, { w: w / (all.length - 1), worst, low, cost: price(a) });
  }
  const mean = (part: string) => { const v = [...score].filter(([k]) => k.startsWith(part) || k.endsWith(` ${part}`)).map(([, q]) => q.w); return pct(v.reduce((x, y) => x + y, 0) / v.length).trim(); };
  console.log(`\nMean win % by front: ${fronts.map((f) => `${f} ${mean(f)}`).join(', ')}\nMean win % by supports: ${pairs.map((p) => `${tag(p)} ${mean(tag(p))}`).join(', ')}`);
  console.log('\nEvery design against every other: win %, price');
  for (const [k, v] of [...score].sort((p, q) => q[1].w - p[1].w)) console.log(k.padEnd(16), pct(v.w), `${v.cost}`.padStart(6), ` worst: ${v.worst} (${pct(v.low).trim()}%)`);
}
