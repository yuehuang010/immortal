// Who beats whom. Every company design against every other, from random angles with sides swapped.
// npx vite-node scripts/balance.ts [fights per pairing, default 20] [stats to try, as JSON: '{"footman":{"atk":12}}']
// The stats are only tried here; the game keeps its own.
import { applyCommand } from '../src/sim/commands';
import { UNITS, FRONT_TYPES, rosterOf } from '../src/sim/data';
import { step } from '../src/sim/step';
import type { CompanyDesign, World } from '../src/sim/types';
import { createWorld, refreshSupply, refreshVision, spawnCompany } from '../src/sim/world';

const FIGHTS = Number(process.argv[2] ?? 20);
const trial = JSON.parse(process.argv[3] ?? '{}') as Record<string, Partial<(typeof UNITS)['footman']>>;
for (const [k, v] of Object.entries(trial)) Object.assign(UNITS[k as 'footman'], v);
let seed = 1;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const base = createWorld(1);
base.map.terrain.fill(0); base.map.blocked.fill(0);
base.companies = []; base.settlements = []; base.sites = []; base.events = [];

export const price = (d: CompanyDesign) => rosterOf(d).reduce((n, t) => n + UNITS[t].cost, 0);
const left = (w: World, owner: number) => w.companies.filter((c) => c.owner === owner).reduce((n, c) => n + c.soldiers.reduce((m, s) => m + (s.hp / s.maxHp) * UNITS[s.type].cost, 0), 0);

/** Share of fights `a` wins (a draw is half), and the gold each side has left standing when it ends. */
export function duel(a: CompanyDesign, b: CompanyDesign, na = 1, nb = 1, fights = FIGHTS) {
  let won = 0, keptA = 0, keptB = 0, time = 0;
  for (let i = 0; i < fights; i++) {
    const w: World = structuredClone(base); w.tick = i % 2;
    const ang = rnd() * Math.PI * 2, cx = 48, cy = 32, swap = i % 4 > 1;
    const put = (owner: 0 | 1, d: CompanyDesign, n: number, dir: number) => { for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * 4.4 * -dir; spawnCompany(w, { owner, kind: 'army', design: d, x: cx + Math.cos(ang) * 5 * dir - Math.sin(ang) * off, y: cy + Math.sin(ang) * 5 * dir + Math.cos(ang) * off, facing: ang + (dir > 0 ? Math.PI : 0) }); } };
    const A = swap ? 1 : 0, B = swap ? 0 : 1;
    if (swap) { put(B, b, nb, 1); put(A, a, na, -1); } else { put(A, a, na, -1); put(B, b, nb, 1); }
    refreshSupply(w); refreshVision(w);
    for (const p of [0, 1] as const) applyCommand(w, p, { type: 'order', companyIds: w.companies.filter((c) => c.owner === p).map((c) => c.id), order: { type: 'march', x: cx, y: cy } });
    const up = (o: number) => w.companies.some((c) => c.owner === o && c.state !== 'routing' && c.soldiers.length);
    let t = 0;
    for (; t < 20 * 180 && up(0) && up(1); t++) { step(w); w.events.length = 0; }
    won += up(A) && !up(B) ? 1 : up(A) === up(B) ? 0.5 : 0;
    keptA += left(w, A) / (price(a) * na); keptB += left(w, B) / (price(b) * nb); time += t / 20;
  }
  return { won: won / fights, keptA: keptA / fights, keptB: keptB / fights, time: time / fights };
}

const D = (front: string, s1: string | null = null, s2: string | null = null) => ({ name: front, front, support: [s1, s2] }) as CompanyDesign;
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
