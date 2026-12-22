// Unit against unit, then what each gives for its cost. Everyday soldiers and elites.
// npx vite-node scripts/matchups.ts <fronts|supports|elites|value> [fights, default 12] [stats to try, as JSON]
import { eliteFor } from '../src/sim/data';
import type { CompanyDesign, SoldierType } from '../src/sim/types';
import { D, duel, keep, price, trial } from './duel';

const [what = 'fronts', fights = '12', json] = process.argv.slice(2), N = +fights;
trial(json);
const FRONTS = ['footman', 'spearman', 'shieldbearer', 'lancer'] as SoldierType[], BACKS = ['archer', 'mage', 'priest', 'assassin'] as SoldierType[];
const best = (t: SoldierType) => eliteFor(t)!, name = (d: CompanyDesign) => `${d.front}${d.support.some((x) => x) ? ` ${d.support.map((x) => x?.slice(0, 3) ?? '-').join('+')}` : ''}`;
const cell = (r: { won: number; keptA: number; keptB: number }) => `${Math.round(r.won * 100)} (${Math.round((r.keptA - r.keptB) * 100)})`.padStart(13);
const table = (title: string, rows: CompanyDesign[], cols: CompanyDesign[], run: (a: CompanyDesign, b: CompanyDesign) => { won: number; keptA: number; keptB: number }) => {
  console.log(`\n${title}: row wins %, and strength left, row minus column\n${''.padEnd(24)}${cols.map((d) => name(d).slice(0, 12).padStart(13)).join('')}  mean`);
  for (const a of rows) { const r = cols.map((b) => run(a, b)); console.log(name(a).padEnd(24) + r.map(cell).join('') + `${Math.round((r.reduce((n, x) => n + x.won, 0) / r.length) * 100)}`.padStart(6)); }
};
/** How many companies of each come nearest to the same cost, at most five a side, or as many as `most`. */
function even(a: CompanyDesign, b: CompanyDesign, most = 5): [number, number] {
  let pick: [number, number] = [1, 1], off = Infinity;
  for (let x = 1; x <= most; x++) for (let y = 1; y <= most; y++) { const e = Math.abs(Math.log((x * keep(a)) / (y * keep(b)))) + 0.01 * (x + y); if (e < off) { off = e; pick = [x, y]; } }
  return pick;
}
const fair = (a: CompanyDesign, b: CompanyDesign) => { const [x, y] = even(a, b); return duel(a, b, x, y, Math.ceil(N / 2)); };
const one = (a: CompanyDesign, b: CompanyDesign) => duel(a, b, 1, 1, N);

if (what === 'fronts') {
  const bare = FRONTS.map((f) => D(f)), bows = FRONTS.map((f) => D(f, 'archer', 'archer'));
  table('Fronts alone', bare, bare, one);
  table('Fronts with two archers', bows, bows, one);
} else if (what === 'supports') {
  const pairs = [[null, null], ['footman', 'footman'], ...BACKS.flatMap((a, i) => BACKS.slice(i).map((b) => [a, b]))] as [string | null, string | null][];
  // Behind the same front, against every front with two archers.
  for (const f of ['footman', 'shieldbearer']) table(`Supports behind ${f}`, pairs.map((p) => D(f, ...p)), FRONTS.map((t) => D(t, 'archer', 'archer')), one);
} else if (what === 'elites') {
  const both = [...FRONTS, ...FRONTS.map(best)].map((f) => D(f));
  table('Elite fronts against all fronts', FRONTS.map((f) => D(best(f))), both, one);
  for (const f of FRONTS) { const [x, y] = even(D(best(f)), D(f), 7), r = duel(D(best(f)), D(f), x, y, N); console.log(`${x} ${best(f)} against ${y} ${f}, the same cost: ${cell(r).trim()}`); }
  for (const t of BACKS) { const r = duel(D('footman', best(t), best(t)), D('footman', t, t), 1, 1, N), a = D('footman', best(t), best(t)), b = D('footman', t, t), [x, y] = even(a, b, 7); console.log(`Footmen with ${best(t)}s against with ${t}s: ${cell(r).trim()}; ${x} against ${y}, the same cost: ${cell(duel(a, b, x, y, Math.ceil(N / 2))).trim()}`); }
} else {
  const pairs = [[null, null], ['archer', 'archer'], ['mage', 'mage'], ['priest', 'priest'], ['assassin', 'assassin'], ['archer', 'mage'], ['archer', 'priest']] as [string | null, string | null][];
  const list = FRONTS.flatMap((f) => pairs.map((p) => D(f, ...p))), foes = FRONTS.flatMap((f) => [D(f), D(f, 'archer', 'archer'), D(f, 'mage', 'priest')]);
  // Every design against the same twelve foes, with as many companies on each side as cost the same.
  const rows = list.map((d) => ({ d, w: foes.reduce((n, b) => n + fair(d, b).won, 0) / foes.length }));
  console.log('\nAt the same cost, win % against twelve common designs; price, and cost kept for five minutes');
  for (const { d, w } of rows.sort((a, b) => b.w - a.w)) console.log(name(d).padEnd(24), `${Math.round(w * 100)}`.padStart(4), `${price(d)}`.padStart(6), `${Math.round(keep(d))}`.padStart(6));
  const mean = (l: typeof rows) => Math.round((l.reduce((n, r) => n + r.w, 0) / l.length) * 100);
  console.log(`\nBy front: ${FRONTS.map((f) => `${f} ${mean(rows.filter((r) => r.d.front === f))}`).join(', ')}\nBy supports: ${pairs.map((p) => `${p.map((x) => x?.slice(0, 3) ?? '-').join('+')} ${mean(rows.filter((r) => r.d.support.join() === p.join()))}`).join(', ')}`);
}
