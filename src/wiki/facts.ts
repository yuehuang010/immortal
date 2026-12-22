// The wiki's facts, drawn from the game itself: every soldier, formation and ground, and the rules of a blow and of sight.
// The wiki page reads nothing else for its words and tables, so what it says is what the rules do.
// tests/wiki.test.ts writes the result to src/wiki/facts.json whenever it has changed; `npm run wiki` does the same by hand.
import { BLOW, BUILDINGS, ELITE_PRICE, IMPROVEMENTS, ELITE_TOUGHNESS, FORMATIONS, FRONT_COUNT, LEVELS, SHOOTS_FROM, TERRAIN, UNITS, eliteFor, formationFor, type UnitClass } from '../sim/data';
import { FOREST_EDGE, FOREST_SIGHT, GIVEN_AWAY, HILL_SIGHT, REVEALED, SIGHT } from '../sim/world';
import { TICKS_PER_SECOND as TPS, Terrain, type CompanyDesign, type Formation, type SoldierType } from '../sim/types';

/** Something a soldier does beyond its numbers. */
export type Gift =
  | { kind: 'tough'; times: number; usual: number }
  | { kind: 'reach'; tiles: number; usual: number }
  | { kind: 'shoots'; tiles: number }
  | { kind: 'steady' }
  | { kind: 'treeSight' }
  | { kind: 'stealth'; seconds: number }
  | { kind: 'heals'; amount: number; tiles: number }
  | { kind: 'fire' }
  | { kind: 'mounted' }
  | { kind: 'leads'; posts: number };

const round = (n: number) => Math.round(n * 1000) / 1000;
const seconds = (ticks: number) => round(ticks / TPS);

function gifts(t: SoldierType): Gift[] {
  const u = UNITS[t], base = u.eliteOf ? UNITS[u.eliteOf] : undefined, out: Gift[] = [];
  if (u.toughness && u.toughness !== ELITE_TOUGHNESS) out.push({ kind: 'tough', times: u.toughness, usual: ELITE_TOUGHNESS });
  if (base && u.range <= SHOOTS_FROM && u.range > base.range) out.push({ kind: 'reach', tiles: u.range, usual: base.range });
  if (u.range > SHOOTS_FROM && !u.heals) out.push({ kind: 'shoots', tiles: u.range });
  if (u.steady) out.push({ kind: 'steady' });
  if (u.treeSight) out.push({ kind: 'treeSight' });
  if (u.stealth) out.push({ kind: 'stealth', seconds: seconds(REVEALED) });
  if (u.heals) out.push({ kind: 'heals', amount: u.heals, tiles: u.range });
  if (u.ignoresArmor) out.push({ kind: 'fire' });
  // `mounted` in data.ts: a company whose every soldier is cavalry has a riding captain.
  if (u.cls === 'cavalry') out.push({ kind: 'mounted' });
  if (u.leads) out.push({ kind: 'leads', posts: FRONT_COUNT });
  return out;
}

export function buildFacts() {
  const types = Object.keys(UNITS) as SoldierType[];
  // Everyday soldiers who fight hand to hand; an elite with a longer reach is a gift of its own.
  const fighters = types.filter((t) => UNITS[t].range <= SHOOTS_FROM && !UNITS[t].heals && !UNITS[t].eliteOf).map((t) => UNITS[t].range);
  // A design's support posts are a fixed pair; the type checker holds this to it.
  const full: CompanyDesign = { name: '', front: 'footman', support: ['archer', 'archer'] };
  return {
    soldiers: Object.fromEntries(types.map((t) => {
      const u = UNITS[t];
      return [t, {
        label: u.label,
        blurb: u.blurb,
        role: u.role,
        cls: u.cls,
        hp: u.hp,
        atk: u.atk,
        heals: u.heals ?? null,
        armor: u.armor,
        range: u.range,
        cooldown: u.cooldown,
        /** Damage a second, or healing a second for healers. */
        perSecond: round((u.heals ?? u.atk) / u.cooldown),
        speed: u.speed,
        cost: u.cost,
        upkeep: u.upkeep,
        needs: u.requires ? BUILDINGS[u.requires].label : null,
        /** The improvement an elite waits for, and the building it belongs to. */
        master: u.master ? { building: BUILDINGS[u.master].label, label: IMPROVEMENTS[u.master].elite.label } : null,
        eliteOf: u.eliteOf ?? null,
        elite: eliteFor(t) ?? null,
        bonus: u.bonus as Partial<Record<UnitClass, number>>,
        gifts: gifts(t),
        formations: Object.fromEntries((Object.keys(FORMATIONS) as Formation[]).map((f) => {
          const d = formationFor(f, t);
          return [f, { speed: d.speed, atk: d.atk, armor: d.armor }];
        })) as Record<Formation, { speed: number; atk: number; armor: number }>,
      }];
    })) as Record<SoldierType, SoldierFacts>,
    formations: FORMATIONS,
    terrain: (Object.entries(Terrain) as [keyof typeof Terrain, number][]).map(([key, id]) => ({ key, ...TERRAIN[id as keyof typeof TERRAIN] })),
    settlements: Object.values(LEVELS).map((l) => ({ label: l.label, sight: l.sight })),
    rules: {
      blow: BLOW,
      shootsFrom: SHOOTS_FROM,
      handToHand: { from: Math.min(...fighters), to: Math.max(...fighters) },
      elitePrice: ELITE_PRICE,
      eliteToughness: ELITE_TOUGHNESS,
      front: FRONT_COUNT,
      support: full.support.length,
      sight: SIGHT,
      hillSight: HILL_SIGHT,
      forestEdge: FOREST_EDGE,
      forestSight: FOREST_SIGHT,
      givenAwaySeconds: seconds(GIVEN_AWAY),
      unseenAfterSeconds: seconds(REVEALED),
    },
  };
}

export type SoldierFacts = {
  label: string; blurb: string; role: 'captain' | 'front' | 'support' | 'other'; cls: UnitClass;
  hp: number; atk: number; heals: number | null; armor: number; range: number; cooldown: number; perSecond: number; speed: number; cost: number;
  upkeep: Partial<Record<string, number>>; needs: string | null; master: { building: string; label: string } | null; eliteOf: SoldierType | null; elite: SoldierType | null;
  bonus: Partial<Record<UnitClass, number>>; gifts: Gift[]; formations: Record<Formation, { speed: number; atk: number; armor: number }>;
};
export type Facts = ReturnType<typeof buildFacts>;
