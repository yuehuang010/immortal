// The wiki's articles. Every number and every rule in them comes from facts.json, which src/wiki/facts.ts draws from the game;
// tests/wiki.test.ts keeps that file current and checks that no rule's number is typed in here by hand.
import { icon } from '../render/icons';
import type { Formation, SoldierType } from '../sim/types';
import type { Facts, Gift } from './facts';
import data from './facts.json';
import { ALL } from './groups';

const F = data as unknown as Facts;
const S = F.soldiers, R = F.rules;
type Cls = keyof typeof CLASS;
const CLASS = { infantry: 'Infantry', spear: 'Spears', heavy: 'Heavy infantry', cavalry: 'Cavalry', ranged: 'Archers', caster: 'Casters', beast: 'Beasts' } as const;
const ROLE = { captain: 'Captain', front: 'Front line', support: 'Support', other: 'Neither' } as const;
export const PAGES = { soldiers: 'Soldiers', combat: 'Combat', formations: 'Formations', terrain: 'Terrain' } as const;
export type Page = keyof typeof PAGES;

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();
const pct = (n: number) => `${Math.round(n * 100)}%`;
const x = (n: number) => `×${fmt(n)}`;
const link = (t: SoldierType, text = S[t].label) => `<a href="#${t}">${text}</a>`;
const page = (p: Page, text: string = PAGES[p]) => `<a href="#${p}">${text}</a>`;
const per = (r: Partial<Record<string, number>>) => Object.entries(r).map(([k, v]) => `${fmt(v!)} ${k}`).join(', ') || 'none';
const row = (name: string, value: string) => `<tr><th>${name}</th><td>${value}</td></tr>`;
const ground = (key: string) => F.terrain.find((g) => g.key === key)!;
const having = (kind: Gift['kind']) => ALL.filter((t) => S[t].gifts.some((g) => g.kind === kind));
const names = (ts: SoldierType[], plural = true) => ts.map((t) => link(t, plural ? `${S[t].label}s` : S[t].label)).join(' and ');

export const label = (t: SoldierType) => S[t].label;

function gift(g: Gift, t: SoldierType): string {
  const base = S[t].eliteOf;
  switch (g.kind) {
    case 'tough': return `<b>Hard to kill.</b> ${fmt(g.times)} times the ${link(base!)}'s health, where other elites have ${fmt(g.usual)} times.`;
    case 'reach': return `<b>Long reach.</b> Strikes from ${fmt(g.tiles)} tiles, where the ${link(base!)} reaches ${fmt(g.usual)}: over the shoulders of the front rank.`;
    case 'shoots': return `<b>Shoots</b> from ${fmt(g.tiles)} tiles, over everyone's heads.`;
    case 'steady': return `<b>Steady.</b> No ${page('formations', 'formation')} slows it or costs it attack or armour; it keeps what a formation gives in a fight.`;
    case 'treeSight': return `<b>Sees through forests.</b> Its company sees into, through and from inside the trees: see ${page('terrain')}.`;
    case 'stealth': return `<b>Unseen</b> by the enemy until it strikes, and again ${fmt(g.seconds)} seconds after. It slips past the front line and kills the weakest first.`;
    case 'heals': return `<b>Heals</b> ${fmt(g.amount)} health per action, from up to ${fmt(g.tiles)} tiles, and steadies the company's nerve.`;
    case 'fire': return '<b>Fire.</b> Armour is no help against it.';
    case 'leads': return `<b>Can lead.</b> Besides its place in support, it can fill all ${fmt(g.posts)} posts of the front line.`;
    case 'mounted': return `<b>Mounted.</b> In a company where everyone rides, the ${link('captain')} rides too and keeps the front line's pace.`;
  }
}

function lead(t: SoldierType): string {
  const u = S[t], name = `<b>${u.label}</b>`;
  if (u.eliteOf) return `${name} is the elite form of the ${link(u.eliteOf)}: the same strengths and weaknesses, the same building and upkeep, but better at its job, and dearer.`;
  if (t === 'captain') return `${name} leads every company: one to each, with ${R.front} soldiers of the front line and up to ${R.support} in support. A captain cannot be bought on their own.`;
  const better = u.elite ? `; its elite form is the ${link(u.elite)}` : '';
  if (u.role === 'front') return `${name} is a soldier of the front line, ${CLASS[u.cls].toLowerCase()} by kind. A company has ${R.front}, side by side${better}.`;
  if (u.role === 'support') return `${name} is a support soldier, one of up to ${R.support} behind a company's front line${better}.`;
  if (u.cls === 'beast' || t === 'brigand') return `${name} is found in the wilds, guarding sites and roads. Nobody can buy one.`;
  return `${name} cannot be put in a company by the player.`;
}

function infobox(t: SoldierType): string {
  const u = S[t];
  return `<aside class="infobox">
    <div class="portrait">${icon(t)}</div>
    <table>
      <tr><th colspan="2" class="title">${u.label}</th></tr>
      ${row('Post', ROLE[u.role])}
      ${row('Kind', CLASS[u.cls])}
      ${row('Health', String(u.hp))}
      ${u.heals ? row('Heals', String(u.heals)) : row('Attack', String(u.atk))}
      ${row('Armour', String(u.armor))}
      ${row('Range', `${fmt(u.range)} tiles`)}
      ${row('Seconds per blow', fmt(u.cooldown))}
      ${row(u.heals ? 'Healing a second' : 'Damage a second', fmt(u.perSecond))}
      ${row('Speed', `${fmt(u.speed)} tiles a second`)}
      ${u.cost ? row('Cost', `${u.cost} gold`) : ''}
      ${u.cost ? row('Upkeep a minute', per(u.upkeep)) : ''}
      ${u.master ? row('Needs', `${u.master.building} with ${u.master.label}`) : u.needs ? row('Needs', u.needs) : ''}
      ${u.eliteOf ? row('Elite of', link(u.eliteOf)) : ''}
      ${u.elite ? row('Elite form', link(u.elite)) : ''}
    </table>
  </aside>`;
}

function compare(t: SoldierType): string {
  const u = S[t], other = u.eliteOf ?? u.elite;
  if (!other) return '';
  const [low, high] = u.eliteOf ? [other, t] : [t, other], a = S[low], b = S[high];
  const line = (name: string, p: number, q: number) => `<tr><th>${name}</th><td>${fmt(p)}</td><td>${fmt(q)}</td><td class="${q > p ? 'up' : q < p ? 'down' : ''}">${q === p ? '' : x(q / p)}</td></tr>`;
  return `<h2>Against the ${S[u.eliteOf ? low : high].label}</h2>
    <table class="grid"><tr><th></th><th>${link(low)}</th><th>${link(high)}</th><th></th></tr>
      ${line('Health', a.hp, b.hp)}${a.heals ? line('Heals', a.heals, b.heals!) : line('Attack', a.atk, b.atk)}${line('Armour', a.armor, b.armor)}${line('Range', a.range, b.range)}
      ${line(a.heals ? 'Healing a second' : 'Damage a second', a.perSecond, b.perSecond)}${line('Speed', a.speed, b.speed)}${line('Cost', a.cost, b.cost)}
    </table>`;
}

export function soldierArticle(t: SoldierType): string {
  const u = S[t], gifts = u.gifts.map((g) => gift(g, t));
  const beats = Object.entries(u.bonus).map(([k, v]) => `<li>${CLASS[k as Cls]}: ${x(v!)} damage. ${ALL.filter((o) => S[o].cls === k && !S[o].eliteOf).map((o) => link(o)).join(', ')}</li>`);
  const fears = ALL.filter((o) => !S[o].eliteOf && (S[o].bonus[u.cls] ?? 1) > 1).map((o) => `<li>${link(o)}: ${x(S[o].bonus[u.cls]!)} damage${S[o].elite ? `, and its elite ${link(S[o].elite!)}` : ''}</li>`);
  const forms = (Object.keys(F.formations) as Formation[]).map((f) => {
    const d = u.formations[f], all = F.formations[f], mark = (a: number, b: number) => (a === b ? '' : ' class="changed"');
    return `<tr><th>${all.label}</th><td${mark(d.speed, all.speed)}>${x(d.speed)}</td><td${mark(d.atk, all.atk)}>${x(d.atk)}</td><td${mark(d.armor, all.armor)}>${d.armor > 0 ? '+' : ''}${fmt(d.armor)}</td></tr>`;
  }).join('');
  const kin = ALL.filter((o) => o !== t && S[o].cls === u.cls).map((o) => link(o));
  return `${infobox(t)}
    <h1>${u.label}</h1>
    <p class="lead">${lead(t)}</p>
    <blockquote>${u.blurb}</blockquote>
    <h2>Gifts</h2>
    ${gifts.length ? `<ul>${gifts.map((g) => `<li>${g}</li>`).join('')}</ul>` : '<p>Nothing beyond its numbers.</p>'}
    <h2>Strong and weak</h2>
    <h3>Hits harder against</h3>${beats.length ? `<ul>${beats.join('')}</ul>` : '<p>Nobody in particular.</p>'}
    <h3>Hit harder by</h3>${fears.length ? `<ul>${fears.join('')}</ul>` : '<p>Nobody in particular.</p>'}
    ${compare(t)}
    <h2>In each formation</h2>
    <table class="grid"><tr><th></th><th>Speed</th><th>Attack</th><th>Armour</th></tr>${forms}</table>
    <p class="note">Green marks where this soldier differs from the rest. Speed is the soldier's own; a company marches as fast as its slowest soldier. See ${page('formations')}.</p>
    <h2>Animations</h2>
    <div id="slot"></div>
    <h2>See also</h2>
    <ul>${kin.length ? `<li>Other ${CLASS[u.cls].toLowerCase()}: ${kin.join(', ')}</li>` : ''}<li>${page('soldiers', 'All soldiers')}, ${page('combat')}, ${page('formations')}, ${page('terrain')}</li></ul>`;
}

type Col = { name: string; value: (t: SoldierType) => number | string; show?: (t: SoldierType) => string };
export const COLS: Col[] = [
  { name: 'Soldier', value: (t) => S[t].label, show: (t) => `${icon(t)} ${link(t)}` },
  { name: 'Post', value: (t) => ROLE[S[t].role] },
  { name: 'Kind', value: (t) => CLASS[S[t].cls] },
  { name: 'Health', value: (t) => S[t].hp },
  { name: 'Attack', value: (t) => (S[t].heals ? 0 : S[t].atk), show: (t) => (S[t].heals ? `heals ${S[t].heals}` : String(S[t].atk)) },
  { name: 'Armour', value: (t) => S[t].armor },
  { name: 'Range', value: (t) => S[t].range },
  { name: 'A second', value: (t) => Math.round(S[t].perSecond * 100) / 100 },
  { name: 'Speed', value: (t) => S[t].speed },
  { name: 'Cost', value: (t) => S[t].cost, show: (t) => (S[t].cost ? String(S[t].cost) : '') },
];

export function soldiersPage(sortBy: number, sortDown: boolean): string {
  const order = sortBy < 0 ? ALL : [...ALL].sort((a, b) => {
    const p = COLS[sortBy].value(a), q = COLS[sortBy].value(b), c = typeof p === 'number' ? p - (q as number) : String(p).localeCompare(String(q));
    return sortDown ? -c : c;
  });
  return `<h1>Soldiers</h1>
    <p class="lead">Every soldier in the game, as the rules have them. Click a column to sort by it; click a name for its article.
    "A second" is damage a second, or healing a second for healers. Elites cost about ${fmt(R.elitePrice)} times their everyday form. Front line soldiers can also stand in a support post.</p>
    <table class="grid all"><tr>${COLS.map((c, i) => `<th><button data-sort="${i}">${c.name}${i === sortBy ? (sortDown ? ' ▾' : ' ▴') : ''}</button></th>`).join('')}</tr>
    ${order.map((t) => `<tr>${COLS.map((c) => `<td>${c.show ? c.show(t) : c.value(t)}</td>`).join('')}</tr>`).join('')}</table>`;
}

export function combatPage(): string {
  const b = R.blow, spear = S.spearman, forest = ground('Forest'), hills = ground('Hills'), ford = ground('Ford');
  const column = F.formations.column, wedge = F.formations.wedge, fire = having('fire'), reach = ALL.filter((t) => S[t].gifts.some((g) => g.kind === 'reach'));
  return `<h1>Combat</h1>
    <p class="lead">Soldiers fight one blow at a time. Each strikes, or heals, once in its "seconds per blow", at whoever it chose, as long as it can reach them.</p>
    <h2>A blow</h2>
    <ol>
      <li>Start from the soldier's <b>attack</b>.</li>
      <li>Times its <b>bonus</b> against the target's kind: a ${link('spearman')} does ${x(spear.bonus.cavalry!)} against cavalry, for example.</li>
      <li>Times the attacker's ${page('formations', 'formation')}: ${x(column.atk)} in ${column.label.toLowerCase()}, ${x(wedge.atk)} in ${wedge.label.toLowerCase()}.</li>
      <li>Times the company's <b>morale</b>: from ${x(b.broken)} when broken, up to its full strength when steady.</li>
      <li>Times a little <b>luck</b>: ${x(1 - b.luck)} to ${x(1 + b.luck)}.</li>
      <li>${x(b.downhill)} when striking down from <b>hills</b> at someone who is not on them.</li>
      <li>Less the target's <b>armour</b>, with its formation's armour added. ${pct(b.throughArmour)} of the blow always gets through. ${names(fire)} ignore armour.</li>
      <li>Less the <b>cover</b> of the target's ground: ${pct(forest.cover)} in forest, ${pct(hills.cover)} on hills. On a ford it takes ${pct(-ford.cover)} more. See ${page('terrain')}.</li>
      <li>${x(b.withdrawing)} against a company that is <b>withdrawing</b>.</li>
      <li>${x(b.flank)} from <b>behind</b>, more than ${Math.round((b.flankAngle * 180) / Math.PI)}° off the way the company faces; such a blow also shakes its morale ${x(b.flankMorale)} as much.</li>
    </ol>
    <h2>Reach</h2>
    <p>A soldier fights hand to hand from ${fmt(R.handToHand.from)} to ${fmt(R.handToHand.to)} tiles, and shoots when its range is beyond ${fmt(R.shootsFrom)}.
    ${reach.map((t) => `The ${link(t)} reaches ${fmt(S[t].range)} tiles, enough to strike over the front rank.`).join(' ')}</p>
    <h2>Sight</h2>
    <p>Nobody strikes at what their side cannot see. A company sees ${fmt(R.sight.army)} tiles, and ${fmt(R.hillSight)} more from hills. ${names(having('stealth'))} cannot be seen until they strike, and hide again ${fmt(R.unseenAfterSeconds)} seconds after. Forests hide whoever is among the trees: see ${page('terrain')}.</p>
    <h2>Settlements</h2>
    <p>Settlements see ${F.settlements.map((l) => `${l.sight} tiles as a ${l.label.toLowerCase()}`).join(', ')}.</p>`;
}

export function formationsPage(): string {
  const steady = having('steady'), riders = ALL.filter((t) => S[t].gifts.some((g) => g.kind === 'mounted'));
  return `<h1>Formations</h1>
    <p class="lead">Every company stands in one formation, chosen by the player. It changes how fast each soldier moves, how hard it hits and how much armour it has.</p>
    <table class="grid"><tr><th>Formation</th><th>Speed</th><th>Attack</th><th>Armour</th><th></th></tr>
    ${(Object.keys(F.formations) as Formation[]).map((f) => { const d = F.formations[f]; return `<tr><th>${d.label}</th><td>${x(d.speed)}</td><td>${x(d.atk)}</td><td>${d.armor > 0 ? '+' : ''}${fmt(d.armor)}</td><td class="text">${d.blurb}</td></tr>`; }).join('')}</table>
    <h2>Speed</h2>
    <p>Speed is each soldier's own: its speed times the formation's. A company marches as fast as its slowest soldier, on the ground under the middle of the company. In a fight, soldiers move at their own speed, whatever the formation.</p>
    <h2>Exceptions</h2>
    <ul>
      ${steady.length ? `<li>${names(steady)} are steady: no formation slows them or costs them attack or armour, but they keep what a formation gives in a fight.</li>` : ''}
      <li>When every soldier in a company rides (${names(riders)}), its ${link('captain')} rides too, at the pace of the front line.</li>
    </ul>`;
}

export function terrainPage(): string {
  const NOTES: Record<string, string> = {
    Forest: `Hides whoever is in it. From outside, nobody sees past its edge (${fmt(R.forestEdge)} tiles) or behind it; its near side shows under the grey fog. From inside, a company sees ${fmt(R.forestSight)} tiles. A company with ${names(having('treeSight'), false)} sees into and through it. Striking from the trees gives a soldier away for ${fmt(R.givenAwaySeconds)} seconds.`,
    Hills: `A company on hills sees ${fmt(R.hillSight)} tiles further, and its blows land ${x(R.blow.downhill)} harder on those below.`,
    Water: 'Nobody can cross it but at a ford.',
    Mountain: 'Nobody can cross it.',
    Road: 'The quickest way across country.',
    Ford: 'Shallow water, crossed slowly, where soldiers are easier to hurt.',
  };
  return `<h1>Terrain</h1>
    <p class="lead">The ground decides how fast a company marches, how hard it is to hurt, and what it can see. Paths are chosen by travel time, so soldiers go round a wide forest and cut through a thin one.</p>
    <table class="grid"><tr><th>Ground</th><th>Speed</th><th>Cover</th><th></th></tr>
    ${F.terrain.map((g) => `<tr><th>${g.label}</th><td>${g.speed ? x(g.speed) : 'impassable'}</td><td>${g.cover ? pct(g.cover) : ''}</td><td class="text">${NOTES[g.key] ?? ''}</td></tr>`).join('')}</table>
    <p class="note">Cover takes that share off every blow. On a ford it is negative: blows land harder.</p>`;
}
