import { type ReliefSetup, addRelief } from './relief';
import { BUILDINGS, FRONT_COUNT, LEVELS, TOWN_HALF, UNITS, bodyGap, rosterOf } from './data';
import { noLocks } from './locks';
import { generateMap, type Biome, type MapSize } from './mapgen';
import { type Level, groundOf, isBand, isWorker } from './level';
import { findPath, nearestPassable, passable } from './path';
import { nextRandom } from './rng';
import {
  NEUTRAL, TICKS_PER_SECOND, Terrain, type BuildingType, type Improvement, type Company, type CompanyDesign, type CompanyKind, type Formation, type Player, type PlayerId,
  type Kit, type Rates, type Settlement, type Soldier, type SoldierType, type World,
} from './types';

export const NAMES = ['Aldermoor', 'Vesk', 'Tarn Hollow', 'Karsgate', 'Ilmarsh', 'Dunrath', 'Ostrava Reach', 'Highfell', 'Brenn', 'Saltmere', 'Corvane', 'Wyndle', 'Thornby', 'Emberlyn', 'Grauhaven', 'Merrowick'];
/** Outposts are named in turn, and a name is free again once its outpost is gone. */
export const OUTPOST_NAMES = ['Kestrel Post', 'Old Beacon', 'Stag Post', 'Long Watch', 'Millstone Post', 'Heron Post', 'Cold Beacon', 'Badger Post', 'Last Lantern', 'Rook Post'];
export const COMPANY_NAMES = ['Ashen', 'Iron', 'Dawn', 'Raven', 'Thorn', 'Storm', 'Gilded', 'Silent', 'Crimson', 'Hollow', 'Winter', 'Amber', 'Jade', 'Sable', 'Oaken', 'Bright'];

export const zeroRates = (): Rates => ({ gold: 0, stone: 0, wood: 0, iron: 0, mana: 0 });

function makePlayer(id: PlayerId, name: string, tiles: number): Player {
  return {
    id, name, gold: 450, net: zeroRates(), production: zeroRates(), upkeep: zeroRates(), companyCap: 0, companyCount: 0,
    explored: new Uint8Array(tiles), visible: new Uint8Array(tiles), supply: new Uint8Array(tiles), supplyVersion: 0, locked: noLocks(),
  };
}

/** Slot offset from the anchor in company space, in body widths: +x is forward, +y is right. The anchor is the middle of the formation. */
export function slotOffset(index: number, formation: Formation, kind: CompanyKind): { x: number; y: number } {
  if (kind === 'army') {
    if (formation === 'column') {
      // Captain leads, the rest follow two abreast.
      if (index === 0) return { x: 1.5, y: 0 };
      const i = index - 1;
      return { x: 0.6 - Math.floor(i / 2) * 0.95, y: i % 2 ? 0.5 : -0.5 };
    }
    if (index === 0) return { x: formation === 'wedge' ? 1.3 : -0.15, y: 0 };
    if (index <= FRONT_COUNT) {
      const side = index - 1 - 1.5;
      if (formation === 'wedge') return { x: 0.75 - Math.abs(side) * 0.55, y: side * 0.95 };
      if (formation === 'shield') return { x: 0.7, y: side * 0.95 };
      return { x: 0.75, y: side * 1.1 };
    }
    return { x: -1.1, y: index === FRONT_COUNT + 1 ? -0.75 : 0.75 };
  }
  const cols = kind === 'settler' ? 2 : 4;
  const row = Math.floor(index / cols), col = index % cols;
  return { x: 0.4 - row, y: col - (cols - 1) / 2 };
}

export function slotWorld(c: Company, index: number) {
  const o = slotOffset(index, c.formation, c.kind), room = bodyGap(c.design.front, c.design.front) + 0.05;
  const cos = Math.cos(c.facing) * room, sin = Math.sin(c.facing) * room;
  return { x: c.x + o.x * cos - o.y * sin, y: c.y + o.x * sin + o.y * cos };
}

export function makeSoldier(w: World, type: SoldierType, x: number, y: number, facing = 0): Soldier {
  const hp = UNITS[type].hp;
  return { id: w.nextId++, type, x, y, px: x, py: y, facing, hp, maxHp: hp, anim: 'idle', attackTick: -999, aimTick: -999, cooldown: 0, targetId: null };
}

/** How long a stealthy soldier stays in plain sight after it strikes. */
export const REVEALED = TICKS_PER_SECOND * 4;
/** Hidden from its enemies: an assassin that has not struck lately. It hides behind others, so once its company is gone it cannot. */
export const unseen = (w: World, c: Company, s: Soldier): boolean =>
  !!UNITS[s.type].stealth && w.tick - s.attackTick > REVEALED && c.state !== 'routing' && c.soldiers.some((q) => !UNITS[q.type].stealth);

/** Roster in slot order for any company kind. */
export function companyRoster(c: Pick<Company, 'kind' | 'design' | 'rosterSize'>): SoldierType[] {
  return c.kind === 'army' ? rosterOf(c.design) : Array.from({ length: c.rosterSize }, () => c.design.front);
}

export interface SpawnOptions {
  owner: PlayerId;
  kind: CompanyKind;
  design: CompanyDesign;
  x: number;
  y: number;
  facing?: number;
  /** Only for non-army kinds. */
  size?: number;
  homeId?: number | null;
  name?: string;
  /** A newly bought company: the captain now, the rest as they join. */
  captainOnly?: boolean;
}

export function spawnCompany(w: World, o: SpawnOptions): Company {
  const facing = o.facing ?? 0;
  const c: Company = {
    id: w.nextId++, owner: o.owner, kind: o.kind, design: structuredClone(o.design), soldiers: [],
    name: o.name ?? `${COMPANY_NAMES[Math.floor(nextRandom(w) * COMPANY_NAMES.length)]} ${o.design.name}`,
    rosterSize: o.kind === 'army' ? rosterOf(o.design).length : (o.size ?? 4),
    x: o.x, y: o.y, px: o.x, py: o.y, facing, formation: 'line', order: { type: 'hold' }, path: [], state: 'idle',
    morale: 100, supplied: false, reinforce: 0, mustering: !!o.captainOnly, rally: null, after: null, homeId: o.homeId ?? null, homeX: o.x, homeY: o.y, lastCombatTick: -9999,
  };
  companyRoster(c).slice(0, o.captainOnly ? 1 : undefined).forEach((t, i) => {
    const p = slotWorld(c, i);
    c.soldiers.push(makeSoldier(w, t, p.x, p.y, facing));
  });
  w.companies.push(c);
  return c;
}

export function settlementMaxHp(s: Pick<Settlement, 'level' | 'buildings'>): number {
  const walls = s.buildings.some((b) => b.type === 'walls' && b.progress >= 1);
  return Math.round(LEVELS[s.level].hp * (walls ? 1.6 : 1));
}
export const militiaSize = (s: Settlement) => LEVELS[s.level].militia + (hasBuilding(s, 'walls') ? 2 : 0);
export const hasBuilding = (s: Settlement, t: keyof typeof BUILDINGS) => s.buildings.some((b) => b.type === t && b.progress >= 1);

export const isImproved = (s: Settlement, t: BuildingType, i: Improvement) => s.buildings.some((b) => b.type === t && b.progress >= 1 && b.improved === i && b.improving === undefined);
/** Somewhere this side holds a building of this type that has been improved for better soldiers. */
export const hasBoon = (w: World, owner: PlayerId, t: BuildingType) => owner !== NEUTRAL && w.settlements.some((s) => s.owner === owner && isImproved(s, t, 'elite'));

export function addSettlement(w: World, owner: PlayerId, x: number, y: number, level: Settlement['level'] = 1): Settlement {
  const hp = LEVELS[level].hp, towns = w.settlements.filter((s) => s.level > 0).length;
  const post = OUTPOST_NAMES.find((n) => !w.settlements.some((s) => s.name === n)) ?? 'Outpost';
  const s: Settlement = {
    id: w.nextId++, owner, name: level ? NAMES[towns % NAMES.length] : post, x, y, level, hp, maxHp: hp,
    supplyRadius: LEVELS[level].supply, buildings: [], upgrade: null, rally: null, garrison: LEVELS[level].militia, militiaId: null, militiaTimer: 0, lastHitTick: -9999, raided: false,
  };
  w.settlements.push(s);
  refreshFootprints(w);
  return s;
}

/** An outpost is gone: destroyed by an enemy, or, with `by` null, pulled down by its owner. */
export function removeOutpost(w: World, s: Settlement, by: PlayerId | null): void {
  w.settlements = w.settlements.filter((q) => q !== s);
  w.companies = w.companies.filter((c) => c.id !== s.militiaId);
  w.events.push({ type: 'outpostGone', name: s.name, owner: s.owner, by, x: s.x, y: s.y });
  refreshFootprints(w);
  refreshSupply(w);
}

/** Mark the ground under settlements and sites as solid, and move anyone standing there. */
export function refreshFootprints(w: World): void {
  const { map } = w;
  map.blocked.fill(0);
  const fill = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const tx = Math.floor(x) + dx, ty = Math.floor(y) + dy;
      if (tx >= 0 && ty >= 0 && tx < map.w && ty < map.h) map.blocked[ty * map.w + tx] = 1;
    }
  };
  for (const s of w.settlements) fill(s.x, s.y, Math.floor(TOWN_HALF));
  for (const s of w.sites) fill(s.x, s.y, 0);
  for (const c of w.companies) {
    if (!passable(map, c.x, c.y)) Object.assign(c, nearestPassable(map, c.x, c.y));
    if (!passable(map, c.homeX, c.homeY)) { const p = nearestPassable(map, c.homeX, c.homeY); c.homeX = p.x; c.homeY = p.y; }
    if (c.path.length) c.path = findPath(map, c, c.path[c.path.length - 1]) ?? [];
  }
}

/** Open ground in front of the town, where its people come and go. */
export const gateOf = (w: World, s: { x: number; y: number }) => nearestPassable(w.map, s.x, s.y + TOWN_HALF + 0.5);

/** The garrison comes out of the gate to fight. */
export function sally(w: World, s: Settlement): Company {
  const gate = gateOf(w, s), size = Math.round(s.garrison);
  const c = spawnCompany(w, {
    owner: s.owner, kind: 'militia', design: { name: 'Militia', front: 'militia', support: [null, null] },
    ...gate, facing: Math.PI / 2, size, homeId: s.id, name: `${s.name} Militia`,
  });
  // Bunched at the gate, so they spill out rather than appear in ranks.
  for (const q of c.soldiers) { q.x = q.px = gate.x + (q.x - gate.x) * 0.35; q.y = q.py = gate.y + Math.abs(q.y - gate.y) * 0.35; }
  s.militiaId = c.id;
  s.garrison = 0;
  return c;
}

/** Recompute which tiles each player supplies. Settlements and outposts do; mines and other sites only give what they dig. */
export function refreshSupply(w: World): void {
  for (const p of w.players) {
    const next = new Uint8Array(p.supply.length);
    const paint = (cx: number, cy: number, r: number) => {
      for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(w.map.h, cy + r); y++)
        for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(w.map.w, cx + r); x++)
          if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) next[y * w.map.w + x] = 1;
    };
    for (const s of w.settlements) if (s.owner === p.id && !s.raided) paint(s.x, s.y, s.supplyRadius);
    if (next.some((v, i) => v !== p.supply[i])) { p.supply = next; p.supplyVersion++; }
  }
}

/** How far each kind of company sees, in tiles. */
export const SIGHT = { army: 8, settler: 7, militia: 7, monster: 5 } as const;
/** How much further a company sees from hills. */
export const HILL_SIGHT = 3;
/** How far a company sees while it stands among trees. */
export const FOREST_SIGHT = 3;
/** From outside, the trees hide all but their very edge: forest this close is still seen. */
export const FOREST_EDGE = 1.5;
/** A Sentinel sees through the trees: its company sees as far in a forest, and into one, as on open ground. */
export const seesThroughTrees = (c: Company) => c.soldiers.some((s) => UNITS[s.type].treeSight);
/** How far a settlement's watchtower shoots, and sees among trees. The militia come out for any enemy this close. */
export const WATCH = 5.5;
/** Struck from among the trees within this many ticks: everyone can see where the blow came from. */
export const GIVEN_AWAY = TICKS_PER_SECOND * 3;

export function refreshVision(w: World): void {
  const { w: W, h: H, terrain } = w.map;
  const at = (x: number, y: number) => terrain[Math.floor(y) * W + Math.floor(x)];
  /** Forest tiles on the line from the eye at (cx, cy) to the middle of tile (tx, ty), not counting either end; 2 means two or more. */
  const treesBetween = (cx: number, cy: number, tx: number, ty: number) => {
    let x = Math.floor(cx), y = Math.floor(cy), trees = 0;
    const dx = tx + 0.5 - cx, dy = ty + 0.5 - cy, sx = Math.sign(dx), sy = Math.sign(dy);
    const ddx = dx ? Math.abs(1 / dx) : Infinity, ddy = dy ? Math.abs(1 / dy) : Infinity;
    // How far along the line, 0 to 1, the next crossing into another column or row is.
    let mx = dx ? (sx > 0 ? x + 1 - cx : cx - x) * ddx : Infinity, my = dy ? (sy > 0 ? y + 1 - cy : cy - y) * ddy : Infinity;
    for (let n = Math.abs(tx - x) + Math.abs(ty - y); n > 0; n--) {
      if (mx < my) { x += sx; mx += ddx; } else { y += sy; my += ddy; }
      if (x === tx && y === ty) break;
      if (terrain[y * W + x] === Terrain.Forest && ++trees === 2) break;
    }
    return trees;
  };
  // Soldiers in a forest who have just shot or struck: their own tile is seen by all.
  const givenAway: number[] = [];
  // Those who strike from the open are seen by any company near enough to be the one they struck, even one among trees.
  const strikers: Soldier[] = [];
  for (const c of w.companies) if (c.kind !== 'settler')
    for (const s of c.soldiers)
      if (w.tick - s.attackTick <= GIVEN_AWAY && !UNITS[s.type].heals) {
        if (at(s.x, s.y) === Terrain.Forest) givenAway.push(Math.floor(s.y) * W + Math.floor(s.x)); else strikers.push(s);
      }
  for (const p of w.players) {
    if (p.id === NEUTRAL) continue;
    p.visible.fill(0);
    /**
     * Everything within `r`, but forest only within `trees`, and nothing behind a forest. The first two rows of a forest's
     * near side are still known to be there, so they come out of the black, but stay under the grey: whoever is among the
     * trees is not seen. With `trees` as far as `r` (a Sentinel, or someone already among the trees) nothing is hidden.
     */
    const see = (cx: number, cy: number, r: number, trees = FOREST_EDGE) => {
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W, cx + r), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H, cy + r);
      let woods = false;
      if (trees < r) for (let y = y0; y < y1 && !woods; y++) for (let x = x0; x < x1; x++) if (terrain[y * W + x] === Terrain.Forest) { woods = true; break; }
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d > r) continue;
          const forest = terrain[y * W + x] === Terrain.Forest, between = woods ? treesBetween(cx, cy, x, y) : 0;
          if (between > (forest ? 1 : 0)) continue;
          p.explored[y * W + x] = 1;
          if (!between && (d <= trees || !forest)) p.visible[y * W + x] = 1;
        }
    };
    for (const s of w.settlements) if (s.owner === p.id) {
      see(s.x, s.y, LEVELS[s.level].sight);
      if (s.level > 0 || s.upgrade === null) see(s.x, s.y, WATCH, WATCH);
    }
    for (const s of w.sites) if (s.owner === p.id) see(s.x, s.y, 5);
    for (const c of w.companies) if (c.owner === p.id) {
      const ground = at(c.x, c.y);
      if (seesThroughTrees(c)) { const r = SIGHT[c.kind] + (ground === Terrain.Hills ? HILL_SIGHT : 0); see(c.x, c.y, r, r); }
      else if (ground === Terrain.Forest) see(c.x, c.y, FOREST_SIGHT, FOREST_SIGHT);
      else see(c.x, c.y, SIGHT[c.kind] + (ground === Terrain.Hills ? HILL_SIGHT : 0));
      // In a fight the company's own place stays behind while its soldiers go forward, so each also sees what is about them, trees or not.
      // It lasts a little past the last blow, or a company that loses sight of the enemy could not find them again.
      if (c.state === 'fighting' || w.tick - c.lastCombatTick <= GIVEN_AWAY) for (const s of c.soldiers) see(s.x, s.y, FOREST_SIGHT, FOREST_SIGHT);
      for (const s of strikers) if (Math.hypot(s.x - c.x, s.y - c.y) <= SIGHT.army) { const i = Math.floor(s.y) * W + Math.floor(s.x); p.visible[i] = 1; p.explored[i] = 1; }
    }
    for (const i of givenAway) { p.visible[i] = 1; p.explored[i] = 1; }
    // Ground a level's script has chosen to show.
    if (p.id === 0) for (const r of w.script?.reveals ?? []) {
      const a = r.until > w.tick ? w.script!.areas.find((q) => q.id === r.area) : undefined;
      if (!a) continue;
      // Round, and wide enough to take in the corners of the area.
      const cx = a.x + a.w / 2, cy = a.y + a.h / 2, rx = a.w / Math.SQRT2, ry = a.h / Math.SQRT2;
      for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(H, cy + ry); y++)
        for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(W, cx + rx); x++)
          if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) { p.visible[y * W + x] = 1; p.explored[y * W + x] = 1; }
    }
  }
}

export function isVisible(w: World, viewer: PlayerId, x: number, y: number): boolean {
  const tx = Math.floor(x), ty = Math.floor(y);
  return tx >= 0 && ty >= 0 && tx < w.map.w && ty < w.map.h && w.players[viewer].visible[ty * w.map.w + tx] === 1;
}

/** What a battle starts from, beyond its map number. */
export interface Setup {
  biome?: Biome; size?: MapSize; /** Starting gold for each side. */ gold?: [number, number];
  /** A hand-made battlefield to use instead of a generated one, and the story flags it starts with. */
  level?: Level; flags?: string[];
  /** What Azure and Crimson may not buy. A level brings its own when this is left out. */
  locked?: [Kit, Kit];
  /** For a generated battlefield: people to free partway, and what they bring. */
  relief?: ReliefSetup;
}

function emptyWorld(seed: number, map: World['map'], setup: Setup): World {
  const tiles = map.w * map.h;
  const w: World = {
    seed, rng: seed | 0, tick: 0, nextId: 1, map,
    players: [makePlayer(0, 'Azure Covenant', tiles), makePlayer(1, 'Crimson Host', tiles), makePlayer(2, 'Wilds', tiles)],
    settlements: [], sites: [], companies: [], events: [], winner: null, script: null,
  };
  setup.gold?.forEach((gold, i) => { w.players[i].gold = gold; });
  setup.locked?.forEach((k, i) => { w.players[i].locked = structuredClone(k); });
  return w;
}

/** A company as a level describes it: the usual seven, or a band of beasts, brigands, settlers or engineers. */
export function spawnTroops(w: World, o: { owner: PlayerId; front: SoldierType; support: CompanyDesign['support']; size: number; tough?: number; name: string; x: number; y: number; facing?: number }): Company {
  const band = isBand(o.front), label = band ? BANDS[o.front as keyof typeof BANDS] : UNITS[o.front].label;
  const c = spawnCompany(w, {
    owner: o.owner, kind: isWorker(o.front) ? 'settler' : band ? 'monster' : 'army', design: { name: label, front: o.front, support: band ? [null, null] : o.support },
    x: o.x, y: o.y, facing: o.facing, size: o.size, name: o.name || (band ? label : undefined),
  });
  if (o.tough) for (const s of c.soldiers) s.hp = s.maxHp = Math.max(1, Math.round(s.maxHp * o.tough));
  return c;
}
const BANDS = { wolf: 'Wolf Pack', brigand: 'Brigands', ogre: 'Ogres', troll: 'Troll', settler: 'Settlers', engineer: 'Engineers' };

function levelWorld(l: Level, seed: number, setup: Setup): World {
  const w = emptyWorld(seed, { ...groundOf(l), ...(setup.biome && { biome: setup.biome }) }, { gold: setup.gold ?? l.gold, locked: setup.locked ?? l.locked });
  const places: { key: string; id: number }[] = [], groups: { name: string; ids: number[] }[] = [], held: { id: number; order: { type: 'hold' } }[] = [];
  for (const t of l.towns) {
    const s = addSettlement(w, t.owner, t.x + 0.5, t.y + 0.5, t.level);
    s.name = t.name || s.name;
    s.buildings = t.buildings.slice(0, LEVELS[t.level].slots).map((type) => ({ type, progress: 1 }));
    s.hp = s.maxHp = settlementMaxHp(s);
    s.garrison = militiaSize(s);
    places.push({ key: t.id, id: s.id });
  }
  for (const s of l.sites) {
    places.push({ key: s.id, id: w.nextId });
    w.sites.push({ id: w.nextId++, kind: s.kind, x: s.x + 0.5, y: s.y + 0.5, owner: s.owner, claim: 0, claimant: null });
  }
  for (const c of l.companies) {
    const q = spawnTroops(w, { ...c, x: c.x + 0.5, y: c.y + 0.5, facing: c.owner === NEUTRAL ? Math.PI / 2 : c.x < l.w / 2 ? 0 : Math.PI });
    if (c.owner === 1 && !c.free) held.push({ id: q.id, order: { type: 'hold' } });
    if (!c.group) continue;
    const g = groups.find((x) => x.name === c.group);
    if (g) g.ids.push(q.id); else groups.push({ name: c.group, ids: [q.id] });
  }
  w.script = {
    title: l.name, conquest: l.conquest, rival: l.rival, areas: structuredClone(l.areas), places, groups, held, flags: [...new Set(setup.flags ?? [])], earned: noLocks(), counters: [], queue: [], saying: [], reveals: [],
    triggers: structuredClone(l.triggers).map((t) => ({ ...t, ready: true, times: 0, last: 0 })),
    goals: l.goals.map(({ id, text, optional, hidden, area }) => ({ id, text, optional, state: hidden ? 'hidden' as const : 'open' as const, ...(area && { area }) })),
  };
  refreshFootprints(w);
  refreshSupply(w);
  refreshVision(w);
  return w;
}

export function createWorld(seed: number, setup: Setup = {}): World {
  if (setup.level) return levelWorld(setup.level, seed, setup);
  const layout = generateMap(seed, setup.biome, setup.size);
  const w = emptyWorld(seed, layout.map, setup);
  layout.starts.forEach((p, i) => {
    const owner = i as PlayerId;
    const s = addSettlement(w, owner, p.x, p.y, 2);
    // What a side has yet to unlock is not handed to it at the start either.
    const { locked } = w.players[owner], archer = locked.units.includes('archer') ? null : 'archer';
    if (!locked.buildings.includes('barracks')) s.buildings.push({ type: 'barracks', progress: 1 });
    const dir = i === 0 ? 1 : -1;
    spawnCompany(w, { owner, kind: 'army', design: { name: 'Bowguard', front: 'footman', support: [archer, archer] }, x: p.x + dir * 3, y: p.y, facing: i === 0 ? 0 : Math.PI });
  });
  for (const v of layout.villages) addSettlement(w, NEUTRAL, v.x, v.y, 1);
  for (const s of layout.sites) {
    w.sites.push({ id: w.nextId++, kind: s.kind, x: s.x, y: s.y, owner: NEUTRAL, claim: 0, claimant: null });
    if (s.guard) {
      const size = { wolf: 4, brigand: 6, ogre: 3 }[s.guard];
      const label = BANDS[s.guard];
      spawnCompany(w, { owner: NEUTRAL, kind: 'monster', design: { name: label, front: s.guard, support: [null, null] }, x: s.x, y: s.y + 1.5, facing: Math.PI / 2, size, name: label });
    }
  }
  refreshFootprints(w);
  if (setup.relief) addRelief(w, setup.relief, setup.flags ?? []);
  refreshSupply(w);
  refreshVision(w);
  return w;
}
