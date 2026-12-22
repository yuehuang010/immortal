// One fight between two groups of companies on open ground, for balance.ts and matchups.ts. Importing it changes nothing in the game.
import { applyCommand } from '../src/sim/commands';
import { UNITS, designUpkeep, rosterOf } from '../src/sim/data';
import { step } from '../src/sim/step';
import type { CompanyDesign, World } from '../src/sim/types';
import { createWorld, refreshSupply, refreshVision, spawnCompany } from '../src/sim/world';

/** Tries other stats: '{"footman":{"atk":12}}'. The game keeps its own. */
export function trial(json: string | undefined): void { for (const [k, v] of Object.entries(JSON.parse(json ?? '{}') as Record<string, object>)) Object.assign(UNITS[k as 'footman'], v); }
export const D = (front: string, s1: string | null = null, s2: string | null = null) => ({ name: front, front, support: [s1, s2] }) as CompanyDesign;
let seed = 1;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const base = createWorld(1);
base.map.terrain.fill(0); base.map.blocked.fill(0);
base.companies = []; base.settlements = []; base.sites = []; base.events = [];

export const price = (d: CompanyDesign) => rosterOf(d).reduce((n, t) => n + UNITS[t].cost, 0);
const left = (w: World, owner: number) => w.companies.filter((c) => c.owner === owner).reduce((n, c) => n + c.soldiers.reduce((m, s) => m + (s.hp / s.maxHp) * UNITS[s.type].cost, 0), 0);

/** Share of fights `a` wins (a draw is half), and the gold each side has left standing when it ends. */
export function duel(a: CompanyDesign, b: CompanyDesign, na = 1, nb = 1, fights = 20) {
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

/** Gold to raise a company and keep it for `minutes`, with each resource at what it would sell for. */
export const keep = (d: CompanyDesign, minutes = 5, each = 4) => price(d) + minutes * each * Object.values(designUpkeep(d)).reduce((n, v) => n + v!, 0);
