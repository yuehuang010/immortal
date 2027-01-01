import { BLOW, BOONS, BUILDINGS, IMPROVING, LEVELS, SHOOTS_FROM, OUTPOST_COST, OUTPOST_SECONDS, SIEGE_OVER, SUPPLY_BACK_AT, TERRAIN, TOWN_HALF, UNITS, bodyGap, designSeconds, formationFor, rideAs, strikeReach } from './data';
import { giveOrder, isHostile, scatter, whyNotFound } from './commands';
import { isBroke, refreshEconomy, tickGold } from './economy';
import { purseless } from './locks';
import { findPath, nearestPassable, passable, speedAt, terrainAt } from './path';
import { nextRandom } from './rng';
import { runScript } from './script';
import { NEUTRAL, TICKS_PER_SECOND as TPS, Terrain, type Company, type PlayerId, type Settlement, type Soldier, type SoldierType, type World } from './types';
import { WATCH, addSettlement, hasBoon, isImproved, removeOutpost, companyRoster, gateOf, isVisible, unseen, makeSoldier, militiaSize, refreshSupply, refreshVision, settlementMaxHp, slotWorld, sally } from './world';

const DT = 1 / TPS;
const ENGAGE = 5;
const HOLD_LEASH = 6;
const GUARD_LEASH = 8;
const SIEGE_REACH = 3.6;
/** How near an outpost engineers stand to work on it, and how far they run with no town to run to. */
const BUILD_REACH = 4, FLIGHT = 9;
/** The longest walk a company makes on its own to attack a settlement in reach, so it ignores one across a river. */
const DETOUR = 8;
/** A company holding this close to its own settlement helps defend it, against enemies up to POST_REACH from its middle. */
const POST = 8, POST_REACH = 7;
const SIEGE_FACTOR = 0.17;
const RALLY_AT = 45;
/** How near a site a company stands to claim it. */
const SITE_REACH = 2.6;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const turn = (from: number, to: number, max: number) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) <= max ? to : from + Math.sign(d) * max;
};
/** A warband at its lair, which leaves settlements alone. One that a level's script has sent somewhere raids like anyone else. */
const lurks = (c: Company) => c.kind === 'monster' && c.order.type === 'hold';
const isGuard = (c: Company) => c.kind === 'militia' || c.kind === 'monster';

export function step(w: World): void {
  w.events = [];
  w.tick++;
  if (w.tick % 10 === 1) refreshVision(w);
  if (w.tick % 20 === 1) { refreshSupply(w); refreshEconomy(w); }
  tickGold(w);
  for (const c of w.companies) {
    c.px = c.x; c.py = c.y;
    for (const s of c.soldiers) { s.px = s.x; s.py = s.y; }
  }
  stepSettlements(w);
  stepSites(w);

  const owners = new Map<number, Company>();
  const soldiers = new Map<number, Soldier>();
  for (const c of w.companies) for (const s of c.soldiers) { owners.set(s.id, c); soldiers.set(s.id, s); }
  const planted = new Map<number, Soldier[]>();
  for (const s of plantedSoldiers(w)) {
    const k = cellOf(s.x, s.y), list = planted.get(k);
    if (list) list.push(s); else planted.set(k, [s]);
  }
  const ctx: Ctx = { w, owners, soldiers, planted };
  // Whoever moves first strikes first, so take turns at it.
  const turns = w.tick % 2 ? [...w.companies] : [...w.companies].reverse();
  for (const c of turns) if (c.soldiers.length) stepCompany(ctx, c);
  separate(w);
  for (const c of w.companies) {
    if (c.soldiers.length) continue;
    w.events.push({ type: 'companyLost', companyId: c.id, owner: c.owner, name: c.name, x: c.x, y: c.y });
  }
  w.companies = w.companies.filter((c) => c.soldiers.length > 0);
  runScript(w);
  if (w.tick % 20 === 0 && (!w.script || w.script.conquest)) checkVictory(w);
}

interface Ctx { w: World; owners: Map<number, Company>; soldiers: Map<number, Soldier>; /** Those standing their ground in a fight, by tile. */ planted: Map<number, Soldier[]> }

const cellOf = (x: number, y: number) => Math.floor(y) * 1024 + Math.floor(x);
/** Soldiers in reach of a target, striking or about to. Those only waiting for room still give way. */
const plantedSoldiers = (w: World) => w.companies.flatMap((c) => (c.state === 'fighting' ? c.soldiers.filter((s) => w.tick - Math.max(s.aimTick, s.attackTick) <= 1) : []));

// ---------------------------------------------------------------- settlements

function hostilesNear(w: World, owner: PlayerId, x: number, y: number, r: number): Company[] {
  return w.companies.filter((c) => c.soldiers.length > 0 && isHostile(owner, c.owner) && !(owner === NEUTRAL && c.owner === NEUTRAL) && Math.hypot(c.x - x, c.y - y) <= r);
}

function stepSettlements(w: World): void {
  for (const s of [...w.settlements]) {
    if (s.level === 0 && s.upgrade !== null) { buildOutpost(w, s); continue; }
    const enemies = hostilesNear(w, s.owner, s.x, s.y, 8).filter((c) => !lurks(c));
    if (enemies.length && (w.tick + s.id) % Math.round(TPS * 1.4) === 0) {
      // The watchtower takes a shot.
      let best: Soldier | null = null, bd = WATCH;
      for (const c of enemies) for (const q of c.soldiers) { if (unseen(w, c, q)) continue; const d = dist(q, s); if (d < bd) { bd = d; best = q; } }
      if (best) {
        const target = best, owner = enemies.find((c) => c.soldiers.includes(target))!;
        w.events.push({ type: 'projectile', kind: 'arrow', x: s.x, y: s.y - 0.8, tx: target.x, ty: target.y, ticks: 6 });
        hurt(w, owner, target, 7 + s.level * 3, s.x, s.y, null, 6);
      }
    }
    stepGarrison(w, s, enemies);

    s.maxHp = settlementMaxHp(s);
    if (w.tick - s.lastHitTick > TPS * 10) s.hp = Math.min(s.maxHp, s.hp + 5 * DT);
    if (s.raided && s.hp >= s.maxHp * SUPPLY_BACK_AT && w.tick - s.lastHitTick > TPS * SIEGE_OVER) {
      s.raided = false;
      w.events.push({ type: 'supplyRestored', settlementId: s.id, owner: s.owner, x: s.x, y: s.y });
      refreshSupply(w);
    }
    if (s.owner === NEUTRAL) continue;

    const event = { settlementId: s.id, owner: s.owner, x: s.x, y: s.y };
    for (const b of s.buildings) if (b.progress < 1) {
      b.progress = Math.min(1, b.progress + DT / BUILDINGS[b.type].seconds);
      if (b.progress >= 1) {
        const before = s.maxHp;
        s.maxHp = settlementMaxHp(s);
        s.hp += s.maxHp - before;
        w.events.push({ type: 'buildingDone', building: b.type, ...event });
        refreshEconomy(w);
      }
      break; // one at a time
    } else if (b.improving !== undefined) {
      b.improving += DT / IMPROVING[b.improved!].seconds;
      if (b.improving >= 1) {
        delete b.improving;
        w.events.push({ type: 'buildingDone', building: b.type, improved: b.improved, ...event });
        refreshEconomy(w);
      }
      break;
    }
    if (s.upgrade !== null && s.level > 0 && s.level < 3) {
      s.upgrade += DT / LEVELS[s.level].upgradeSeconds;
      if (s.upgrade >= 1) {
        const before = s.maxHp;
        s.level = (s.level + 1) as 2 | 3;
        s.upgrade = null;
        s.supplyRadius = LEVELS[s.level].supply;
        s.maxHp = settlementMaxHp(s);
        s.hp += s.maxHp - before;
        w.events.push({ type: 'settlementUpgraded', ...event });
        refreshSupply(w); refreshEconomy(w);
      }
    }
  }
}

/** Goes up only while engineers are at work on it, and faster with more of them. Until then it neither shoots nor supplies. */
function buildOutpost(w: World, s: Settlement): void {
  const crews = w.companies.filter((c) => c.owner === s.owner && c.design.front === 'engineer' && c.state === 'idle' && dist(c, s) < BUILD_REACH);
  if (!crews.length) return;
  const done = (crews.length * DT) / OUTPOST_SECONDS;
  s.upgrade = Math.min(1, s.upgrade! + done);
  s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.8 * done);
  for (const c of crews) {
    c.facing = Math.atan2(s.y - c.y, s.x - c.x);
    // Hammers fall one after another.
    for (const q of c.soldiers) if (q.anim !== 'walk') {
      q.aimTick = w.tick;
      if (q.cooldown <= 0) { q.attackTick = w.tick; q.cooldown = Math.round(UNITS.engineer.cooldown * TPS) + (q.id % 3) * 2; }
    }
  }
  if (s.upgrade < 1) return;
  s.upgrade = null; s.raided = false;
  s.garrison = militiaSize(s);
  w.events.push({ type: 'outpostBuilt', settlementId: s.id, owner: s.owner, x: s.x, y: s.y });
  refreshSupply(w); refreshEconomy(w);
}

/** Near enough to a settlement to bring its militia out. */
const threatens = (c: Company, s: Settlement) => dist(c, s) < WATCH || c.soldiers.some((q) => dist(q, s) < WATCH);

/** Militia stay inside until an enemy comes within bowshot, then return once the danger has passed. */
function stepGarrison(w: World, s: Settlement, enemies: Company[]): void {
  const out = s.militiaId === null ? undefined : w.companies.find((c) => c.id === s.militiaId);
  if (s.militiaId !== null && !out) { s.militiaId = null; s.militiaTimer = 40; }
  if (out) {
    // They walk home by themselves; a straggler stuck outside is let in after a while.
    const quiet = enemies.length ? 0 : w.tick - out.lastCombatTick;
    const gate = gateOf(w, s), inside = out.soldiers.every((q) => dist(q, gate) < 2.4);
    if (quiet > TPS * 3 && (inside || quiet > TPS * 15)) {
      s.garrison = out.soldiers.reduce((n, q) => n + q.hp / q.maxHp, 0);
      s.militiaId = null;
      w.companies = w.companies.filter((c) => c !== out);
    }
    return;
  }
  if (s.garrison >= 0.5 && enemies.some((c) => threatens(c, s))) { sally(w, s); return; }
  if (enemies.length) return;
  if (s.militiaTimer > 0) s.militiaTimer -= DT;
  else s.garrison = Math.min(militiaSize(s), s.garrison + DT / 6);
}

/** A settlement's walls are down. An outpost is destroyed; anything else changes hands and loses a size. */
function captureSettlement(w: World, s: Settlement, to: PlayerId): void {
  const from = s.owner;
  if (s.level === 0) { removeOutpost(w, s, to); refreshEconomy(w); return; }
  s.owner = to;
  if (s.level > 1) s.level = (s.level - 1) as 1 | 2;
  s.supplyRadius = LEVELS[s.level].supply;
  s.buildings = s.buildings.filter((b) => b.progress >= 1)
    .slice(0, LEVELS[s.level].slots).map((b) => (b.improving === undefined ? b : { type: b.type, progress: 1 }));
  s.upgrade = null; s.rally = null;
  s.maxHp = settlementMaxHp(s);
  s.hp = s.maxHp * 0.4;
  s.raided = true;
  s.garrison = 0;
  s.militiaTimer = 25;
  const m = w.companies.find((c) => c.id === s.militiaId);
  if (m) m.soldiers = [];
  s.militiaId = null;
  w.events.push({ type: 'settlementCaptured', settlementId: s.id, from, to, x: s.x, y: s.y });
  refreshSupply(w); refreshEconomy(w);
}

function stepSites(w: World): void {
  for (const site of w.sites) {
    const near = w.companies.filter((c) => c.soldiers.length && dist(c, site) < SITE_REACH && c.state !== 'routing');
    const claimants = new Set(near.filter((c) => c.kind === 'army').map((c) => c.owner));
    const contested = claimants.size > 1 || hostilesNear(w, [...claimants][0] ?? NEUTRAL, site.x, site.y, 5).length > 0;
    const who = claimants.size === 1 ? [...claimants][0] : null;
    if (who !== null && who !== site.owner && !contested) {
      if (site.claimant !== who) { site.claimant = who; site.claim = 0; }
      site.claim += DT / 5;
      if (site.claim >= 1) {
        site.owner = who; site.claim = 0; site.claimant = null;
        w.events.push({ type: 'siteClaimed', siteId: site.id, owner: who, x: site.x, y: site.y });
        refreshSupply(w); refreshEconomy(w);
      }
    } else if (site.claim > 0 && !(who === site.claimant && contested)) {
      // A claim left half done falls back, within a second if the owner stands on the site. One still being fought over holds.
      site.claim = Math.max(0, site.claim - DT / (who === site.owner ? 1 : 5));
      if (site.claim === 0) site.claimant = null;
    }
  }
}

function checkVictory(w: World): void {
  if (w.winner !== null) return;
  const alive = ([0, 1] as PlayerId[]).filter((p) => w.settlements.some((s) => s.owner === p && s.level > 0)); // outposts alone do not keep a side in the war
  if (alive.length === 1) {
    w.winner = alive[0];
    w.events.push({ type: 'victory', winner: alive[0] });
  }
}

// ---------------------------------------------------------------- companies

function stepCompany(ctx: Ctx, c: Company): void {
  const { w } = ctx;
  const p = w.players[c.owner];
  const tile = Math.floor(c.y) * w.map.w + Math.floor(c.x);
  c.supplied = c.kind === 'monster' ? dist(c, { x: c.homeX, y: c.homeY }) < 3 : p.supply[tile] === 1;

  if (c.state === 'routing') return stepRouting(ctx, c);

  const foes = findFoes(w, c);
  const inCombat = w.tick - c.lastCombatTick < TPS * 3;
  if (!inCombat) recover(w, c);
  if (foes.length) {
    const friends = w.companies.filter((q) => q.owner === c.owner && q.id !== c.id && q.state !== 'routing' && dist(q, c) < 6).length + 1;
    const excess = foes.length - friends;
    if (excess > 0 && inCombat) loseMorale(w, c, excess * 1.2 * DT);
  }

  if (c.state === 'withdrawing' || c.kind === 'settler') return stepMarch(ctx, c);

  if (foes.length) {
    c.state = 'fighting';
    fight(ctx, c, foes);
    return;
  }
  const siege = siegeTarget(w, c);
  if (siege) {
    c.state = 'fighting';
    besiege(ctx, c, siege);
    return;
  }
  if ((w.tick + c.id) % 10 === 0) turnAside(w, c);
  if (c.state === 'fighting') resume(w, c);
  if (c.next?.length && c.order.type === 'hold' && c.state === 'idle' && !claiming(w, c)) takeNext(w, c);
  stepMarch(ctx, c);
}

/** Standing on a site that is not yet ours. */
const claiming = (w: World, c: Company) => c.kind === 'army' && w.sites.some((s) => s.owner !== c.owner && dist(c, s) < SITE_REACH);

/** On to the next order given with Shift. One that can no longer be followed, such as an attack on a town taken since, is passed over. */
function takeNext(w: World, c: Company): void {
  const next = c.next!;
  while (next.length && !giveOrder(w, c, next.shift()!));
  if (!next.length) delete c.next;
}

/** How far apart two companies are. Anchors stand still in a fight, so soldiers who have come close count too. The same both ways, so whoever is attacked can answer. */
function apart(a: Company, b: Company): number {
  let d = dist(a, b);
  if (d > 14) return d;
  for (const [c, f] of [[a, b], [b, a]]) for (const s of f.soldiers) d = Math.min(d, dist(c, s) + 1.5);
  return d;
}

/** Enemy companies close enough, visible and worth fighting. */
function findFoes(w: World, c: Company): Company[] {
  const guard = isGuard(c);
  if (guard && c.order.type === 'hold' && Math.hypot(c.x - c.homeX, c.y - c.homeY) > GUARD_LEASH) return [];
  const post = c.order.type === 'hold' && c.kind === 'army'
    ? w.settlements.find((s) => s.owner === c.owner && dist(c, s) <= POST && (s.militiaId !== null || w.tick - s.lastHitTick < TPS * SIEGE_OVER)) : undefined;
  if (c.order.type === 'hold' && !guard && !post && Math.hypot(c.x - c.homeX, c.y - c.homeY) > HOLD_LEASH) return [];
  const reach = guard && c.kind === 'militia' ? ENGAGE + 1 : ENGAGE;
  // Whoever brought the militia out is theirs to fight, on whichever side of the town: the gate they stand at may be across it.
  const home = c.kind === 'militia' ? w.settlements.find((s) => s.id === c.homeId) : undefined;
  return w.companies.filter((f) => {
    if (!f.soldiers.length || f.owner === c.owner) return false;
    const d = apart(c, f);
    if (d > reach && !(post && !lurks(f) && dist(post, f) <= POST_REACH) && !(home && !lurks(f) && threatens(f, home))) return false;
    // Let broken or leaving enemies go once they are clear.
    if ((f.state === 'routing' || f.state === 'withdrawing') && d > 3) return false;
    return c.owner === NEUTRAL || isVisible(w, c.owner, f.x, f.y) || f.soldiers.some((s) => isVisible(w, c.owner, s.x, s.y));
  });
}

function siegeTarget(w: World, c: Company): Settlement | null {
  const { order } = c;
  if (order.type === 'attackSettlement') {
    const s = w.settlements.find((q) => q.id === order.settlementId);
    if (!s || s.owner === c.owner) return null;
    return dist(c, s) <= SIEGE_REACH ? s : null;
  }
  return null;
}

/** Marching or holding within reach of a settlement that is not ours: attack it, and afterwards carry on as ordered. */
function turnAside(w: World, c: Company): void {
  const { order } = c;
  if (c.kind !== 'army' || c.mustering || (order.type !== 'march' && order.type !== 'hold')) return;
  const next = c.path[0];
  for (const s of w.settlements) {
    if (!isHostile(c.owner, s.owner) || dist(c, s) > ENGAGE) continue;
    // Marching away from it is how a player calls the attack off.
    if (order.type === 'march' && next && (next.x - c.x) * (s.x - c.x) + (next.y - c.y) * (s.y - c.y) <= 0) continue;
    const path = findPath(w.map, c, gateOf(w, s));
    if (!path) continue;
    let walk = 0, at: { x: number; y: number } = c;
    for (const p of path) { walk += dist(at, p); at = p; }
    if (walk > DETOUR) continue;
    const after = order.type === 'march' ? { x: order.x, y: order.y } : { x: c.homeX, y: c.homeY };
    if (giveOrder(w, c, { type: 'attackSettlement', settlementId: s.id })) c.after = after;
    return;
  }
}

/** No longer there to attack: ours now, or an outpost that has been destroyed. */
const taken = (w: World, c: Company, id: number) => { const s = w.settlements.find((q) => q.id === id); return !s || s.owner === c.owner; };
/** The settlement it turned aside for has been taken: back to the original march or post. */
function carryOn(w: World, c: Company): void {
  if (!c.after || !giveOrder(w, c, { type: 'march', ...c.after })) giveOrder(w, c, { type: 'hold' });
}

/** Pick the order back up after a fight. */
function resume(w: World, c: Company): void {
  for (const s of c.soldiers) s.targetId = null;
  const { order } = c;
  if (order.type === 'attackSettlement' && taken(w, c, order.settlementId)) {
    carryOn(w, c);
  } else if (order.type === 'hold') {
    c.state = 'idle';
    c.path = dist(c, { x: c.homeX, y: c.homeY }) > 1 ? findPath(w.map, c, { x: c.homeX, y: c.homeY }) ?? [] : [];
  } else {
    const { after } = c;
    if (giveOrder(w, c, order)) c.after = after; else giveOrder(w, c, { type: 'hold' });
  }
}

function companySpeed(w: World, c: Company): number {
  let slowest = Infinity;
  // Each soldier's own pace in this formation; the company keeps to the slowest.
  for (const s of c.soldiers) { const t = rideAs(c, s.type); slowest = Math.min(slowest, UNITS[t].speed * formationFor(c.formation, t).speed); }
  return slowest * (speedAt(w.map, c.x, c.y) || 0.5);
}

function stepMarch(ctx: Ctx, c: Company): void {
  const { w } = ctx;
  let speed = companySpeed(w, c) * (c.state === 'routing' ? 1.45 : 1);
  if (c.path.length) {
    const lag = c.soldiers.reduce((a, s) => a + dist(s, c), 0) / c.soldiers.length;
    if (lag > 2.2) speed *= 0.35;
    let budget = speed * DT;
    while (budget > 0 && c.path.length) {
      const t = c.path[0], d = dist(c, t);
      if (d > 0.01) c.facing = turn(c.facing, Math.atan2(t.y - c.y, t.x - c.x), 5 * DT);
      if (d <= budget) { c.x = t.x; c.y = t.y; c.path.shift(); budget -= d; }
      else { c.x += ((t.x - c.x) / d) * budget; c.y += ((t.y - c.y) / d) * budget; budget = 0; }
    }
    if (!c.path.length) arrive(w, c);
  } else if (c.order.type !== 'hold' && c.state !== 'routing') arrive(w, c);
  followSlots(ctx, c, speed);
}

function arrive(w: World, c: Company): void {
  if (c.state === 'routing') return;
  const { order } = c;
  if (order.type === 'found') {
    const outpost = c.design.front === 'engineer';
    if (dist(c, order) < 1 && !whyNotFound(w, c.owner, order.x, order.y, outpost)) {
      const s = addSettlement(w, c.owner, Math.floor(order.x) + 0.5, Math.floor(order.y) + 0.5, outpost ? 0 : 1);
      w.events.push({ type: outpost ? 'outpostBegun' : 'settlementFounded', settlementId: s.id, owner: s.owner, x: s.x, y: s.y });
      if (outpost) {
        w.players[c.owner].gold -= OUTPOST_COST;
        Object.assign(s, { upgrade: 0, raided: true, garrison: 0, hp: s.maxHp * 0.2 });
        // They work in front of the gate, where they can be seen.
        const gate = [[0, 2.4], [2.4, 0], [-2.4, 0], [0, -2.4]].map(([x, y]) => ({ x: s.x + x, y: s.y + y })).find((q) => passable(w.map, q.x, q.y));
        if (!gate || !giveOrder(w, c, { type: 'march', ...gate })) giveOrder(w, c, { type: 'hold' });
        return;
      }
      // Settled, not slain: leave without a companyLost event.
      w.companies = w.companies.filter((q) => q.id !== c.id);
      refreshSupply(w); refreshEconomy(w);
      return;
    }
  }
  if (order.type === 'attackSettlement') {
    const s = w.settlements.find((q) => q.id === order.settlementId);
    if (s && s.owner !== c.owner && dist(c, s) > SIEGE_REACH) {
      const path = findPath(w.map, c, s);
      if (path) { c.path = path; return; }
    }
    if (taken(w, c, order.settlementId) && c.after) { carryOn(w, c); return; }
  }
  const { x, y } = c;
  giveOrder(w, c, { type: 'hold' });
  c.homeX = x; c.homeY = y;
}

/** Give each living soldier a formation slot that matches its type. */
function assignSlots(c: Company): number[] {
  const roster = companyRoster(c), used = new Set<number>();
  return c.soldiers.map((s) => {
    let i = roster.findIndex((t, k) => t === s.type && !used.has(k));
    if (i < 0) i = roster.length + used.size;
    used.add(i);
    return i;
  });
}

/** How far from its place a soldier who has stopped may be pushed before walking back. */
const SETTLED = 0.6;

function followSlots(ctx: Ctx, c: Company, speed: number): void {
  const { map } = ctx.w;
  // However many are left, the crest stays in their middle.
  const places = assignSlots(c).map((i) => slotWorld(c, i)), n = places.length;
  const ox = places.reduce((sum, q) => sum + q.x, 0) / n - c.x, oy = places.reduce((sum, q) => sum + q.y, 0) / n - c.y;
  const onward = c.path.length > 0;
  c.soldiers.forEach((s, i) => {
    s.targetId = null;
    if (s.cooldown > 0) s.cooldown--;
    const t = { x: places[i].x - ox, y: places[i].y - oy };
    const goal = passable(map, t.x, t.y) ? t : c;
    const d = dist(s, goal);
    // Once settled, stay until the place moves well away: in a crowd, walking back to a place others push you from is a stutter on the spot.
    if (!onward && d < (s.anim === 'idle' ? SETTLED : 0.08)) { s.anim = 'idle'; s.facing = turn(s.facing, c.facing, 6 * DT); return; }
    const pace = Math.max(speed, UNITS[rideAs(c, s.type)].speed * 0.5) * Math.min(1.7, 0.85 + d); // close behind, so the anchor stays their true centre
    const facing = s.facing;
    walk(map, s, goal.x, goal.y, Math.min(d, pace * DT), d > 2.5);
    // In step with the company: keep walking and look where it is going, even when ahead of the slowest. Riders would stop and start otherwise.
    if (onward && d < 0.5) { s.anim = 'walk'; s.facing = turn(facing, c.facing, 6 * DT); }
  });
}

/** Move toward a point, going round buildings and sliding along other obstacles. `force` lets stragglers squeeze past terrain. */
function walk(map: World['map'], s: Soldier, tx: number, ty: number, len: number, force = false): void {
  const d = Math.hypot(tx - s.x, ty - s.y);
  if (d < 1e-4) return;
  let dx = ((tx - s.x) / d) * len, dy = ((ty - s.y) / d) * len;
  const solid = (x: number, y: number) => map.blocked[Math.floor(y) * map.w + Math.floor(x)] === 1;
  // Caught inside a building that has just gone up: simply walk out.
  if (solid(s.x, s.y)) { s.x += dx; s.y += dy; }
  else if (solid(s.x + dx, s.y + dy)) {
    // Turn away from the building's middle, and keep turning the same way until clear of it.
    let bx = 0, by = 0, n = 0;
    for (let y = Math.floor(s.y) - 2; y <= s.y + 2; y++) for (let x = Math.floor(s.x) - 2; x <= s.x + 2; x++) if (solid(x + 0.5, y + 0.5)) { bx += x + 0.5; by += y + 0.5; n++; }
    const side = dx * (by / n - s.y) - dy * (bx / n - s.x) > 0 ? -1 : 1;
    const ahead = Math.atan2(dy, dx);
    for (const bend of [0.5, 1, 1.6, 2.2]) {
      const x = Math.cos(ahead + side * bend) * len, y = Math.sin(ahead + side * bend) * len;
      if (!passable(map, s.x + x, s.y + y)) continue;
      s.x += x; s.y += y; dx = x; dy = y;
      break;
    }
  }
  else if (force || passable(map, s.x + dx, s.y + dy)) { s.x += dx; s.y += dy; }
  else if (passable(map, s.x + Math.sign(dx) * len, s.y)) s.x += Math.sign(dx) * len;
  else if (passable(map, s.x, s.y + Math.sign(dy) * len)) s.y += Math.sign(dy) * len;
  s.facing = turn(s.facing, Math.atan2(dy, dx), 10 * DT);
  s.anim = 'walk';
}

// ---------------------------------------------------------------- combat

/** Someone else planted too near this place to stand there, if anyone. */
function blocker(ctx: Ctx, s: Soldier, x: number, y: number, leaving = false, room = -0.02, target: Soldier | null = null): Soldier | null {
  for (let gy = Math.floor(y) - 1; gy <= y + 1; gy++) for (let gx = Math.floor(x) - 1; gx <= x + 1; gx++) for (const o of ctx.planted.get(cellOf(gx, gy)) ?? []) {
    if (o === s || o === target) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    // When already too close, any step that opens the distance is fine.
    if (d < bodyGap(s.type, o.type) + room && !(leaving && d >= dist(o, s) - 1e-6)) return o;
  }
  return null;
}

/** Room a place must have to spare, so that a soldier can step into it. */
const ELBOW = 0.05;
/** The nearest open place around an enemy to strike from, or null if its attackers leave no room. */
function openSide(ctx: Ctx, s: Soldier, t: Soldier, r: number): { x: number; y: number } | null {
  const from = Math.atan2(s.y - t.y, s.x - t.x), side = s.id % 2 ? 1 : -1;
  for (let i = 0; i <= 16; i++) {
    const a = from + side * (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), x = t.x + Math.cos(a) * r, y = t.y + Math.sin(a) * r;
    if (passable(ctx.w.map, x, y) && !blocker(ctx, s, x, y, false, ELBOW, t)) return { x, y };
  }
  return null;
}

/** The nearest open place along a settlement's wall, going round it: circling toward a place then never makes another one look nearer. */
function openWall(ctx: Ctx, s: Soldier, town: Settlement): { x: number; y: number } | null {
  const r = TOWN_HALF + 0.45; // so that even the corners are within arm's length of the wall
  const from = Math.atan2(s.y - town.y, s.x - town.x);
  let best: { x: number; y: number } | null = null, near = Infinity;
  for (let i = -5; i < 5; i++) for (const [u, v] of [[i, -5], [5, i], [-i, 5], [-5, -i]]) {
    const x = town.x + (u / 5) * r, y = town.y + (v / 5) * r;
    const d = Math.abs(Math.atan2(Math.sin(Math.atan2(v, u) - from), Math.cos(Math.atan2(v, u) - from)));
    if (d < near && passable(ctx.w.map, x, y) && !blocker(ctx, s, x, y, false, ELBOW)) { near = d; best = { x, y }; }
  }
  return best;
}

/** Walk to a place beside the target `look`, round anyone planted in the way. With no room to pass, or nowhere to go, wait instead of marching on the spot. */
function advance(ctx: Ctx, s: Soldier, to: { x: number; y: number } | null, len: number, look: { x: number; y: number }): void {
  if (to) {
    const ahead = Math.atan2(to.y - s.y, to.x - s.x), step = Math.min(len, dist(s, to));
    const inWay = blocker(ctx, s, s.x + Math.cos(ahead) * step, s.y + Math.sin(ahead) * step, true);
    if (!inWay) { walk(ctx.w.map, s, to.x, to.y, step); return; }
    // Circle the target toward that place, stepping outward as far as needed. Always circling one way means nobody dithers between two neighbours.
    const out = Math.atan2(s.y - look.y, s.x - look.x), round = Math.sin(Math.atan2(to.y - look.y, to.x - look.x) - out);
    // Already level with it, so only a neighbour's shoulder is in the way: step away from him.
    const clear = Math.sin(out - Math.atan2(inWay.y - look.y, inWay.x - look.x));
    const side = Math.sign(Math.abs(round) > 0.2 ? round : clear) || 1;
    for (const bend of [1.57, 1.2, 0.8, 0.4, 0]) {
      const x = s.x + Math.cos(out + side * bend) * len, y = s.y + Math.sin(out + side * bend) * len;
      if (!blocker(ctx, s, x, y, true)) { walk(ctx.w.map, s, x, y, len); return; }
    }
  }
  s.anim = 'idle';
  s.facing = turn(s.facing, Math.atan2(look.y - s.y, look.x - s.x), 10 * DT);
}

/** Militia of a town whose Walls have the Veteran watch. */
const watchful = (w: World, c: Company): boolean => c.kind === 'militia' && w.settlements.some((s) => s.militiaId === c.id && isImproved(s, 'walls', 'elite'));
/** What the buildings of its side add to a soldier's blow. */
function sharpened(w: World, c: Company, t: SoldierType): number {
  const u = UNITS[t], arms = u.range <= SHOOTS_FROM ? (hasBoon(w, c.owner, 'quarry') ? BOONS.whetstones : 1) : u.cls === 'ranged' && hasBoon(w, c.owner, 'sawmill') ? BOONS.fletcher : 1;
  return arms * (watchful(w, c) ? BOONS.watchBlow : 1);
}

function fight(ctx: Ctx, c: Company, foes: Company[]): void {
  const { w } = ctx;
  // Nobody strikes at a soldier they cannot see.
  const pool = foes.flatMap((f) => f.soldiers.filter((q) => !unseen(w, f, q)));
  c.soldiers.forEach((s) => {
    const u = UNITS[s.type];
    if (s.cooldown > 0) s.cooldown--;
    if (u.heals) { mend(ctx, c, s); return; }
    let t = s.targetId !== null ? ctx.soldiers.get(s.targetId) : undefined;
    if (!t || t.hp <= 0 || !pool.includes(t) || (!u.stealth && (w.tick + s.id) % 12 === 0)) {
      t = undefined;
      let best = Infinity;
      for (const q of pool) {
        if (q.hp <= 0) continue;
        // Nearest first, leaning toward what this soldier is good against. Assassins pick whoever has the least health left, and see it through.
        const score = u.stealth ? q.hp + dist(s, q) * 0.1 : dist(s, q) - ((u.bonus[UNITS[q.type].cls] ?? 1) - 1) * 1.5;
        if (score < best) { best = score; t = q; }
      }
    }
    if (!t) { s.anim = 'idle'; return; }
    s.targetId = t.id;
    const d = dist(s, t), reach = strikeReach(s.type, t.type);
    if (d > reach.strike) {
      const v = UNITS[rideAs(c, s.type)].speed * Math.max(0.5, speedAt(w.map, s.x, s.y));
      if (u.range > SHOOTS_FROM) advance(ctx, s, t, Math.min(d - reach.stand, v * DT), t);
      // Unseen, it walks between the others as if they were not there.
      else if (unseen(w, c, s)) { const to = openSide(ctx, s, t, reach.stand) ?? t; walk(w.map, s, to.x, to.y, Math.min(dist(s, to), v * DT)); }
      // Hurry straight in from afar; once near, make for a side nobody has taken, or hang back until there is one.
      else advance(ctx, s, d > 3 ? t : openSide(ctx, s, t, reach.stand), v * DT, t);
      return;
    }
    s.facing = turn(s.facing, Math.atan2(t.y - s.y, t.x - s.x), 10 * DT);
    if (s.cooldown > 0) { s.aimTick = w.tick; if (s.anim === 'walk') s.anim = 'idle'; return; }
    s.anim = 'attack';
    s.attackTick = w.tick;
    s.cooldown = Math.round(u.cooldown * TPS * (0.92 + nextRandom(w) * 0.16));
    // Soldiers who joined during this tick are not in the index yet.
    const target = t, victim = ctx.owners.get(t.id) ?? foes.find((f) => f.soldiers.includes(target));
    if (!victim) return;
    const vf = formationFor(victim.formation, t.type), vu = UNITS[t.type];
    let dmg = u.atk * (u.bonus[vu.cls] ?? 1) * formationFor(c.formation, s.type).atk * (BLOW.broken + ((1 - BLOW.broken) * c.morale) / 100) * (1 - BLOW.luck + nextRandom(w) * 2 * BLOW.luck);
    dmg *= sharpened(w, c, s.type);
    if (terrainAt(w.map, s.x, s.y) === Terrain.Hills && terrainAt(w.map, t.x, t.y) !== Terrain.Hills) dmg *= BLOW.downhill;
    if (!u.ignoresArmor) dmg = Math.max(dmg * BLOW.throughArmour, dmg - Math.max(0, vu.armor + vf.armor + (watchful(w, victim) ? BOONS.watchArmour : 0)));
    dmg *= 1 - TERRAIN[terrainAt(w.map, t.x, t.y)].cover;
    if (victim.state === 'withdrawing') dmg *= BLOW.withdrawing;
    const flight = u.range > SHOOTS_FROM ? Math.max(3, Math.round(d * 1.6)) : 0;
    if (flight) w.events.push({ type: 'projectile', kind: u.cls === 'caster' ? 'ember' : 'arrow', x: s.x, y: s.y, tx: t.x, ty: t.y, ticks: flight });
    c.lastCombatTick = w.tick;
    hurt(w, victim, t, dmg, s.x, s.y, c, flight);
  });
  faceEnemy(c, foes[0]);
}

/**
 * Once a fight starts the anchor, and with it the crest and supply, stays where it is: the point the company controls.
 * Its soldiers fight around it and form up on it again afterwards. Only its facing follows the enemy.
 */
function faceEnemy(c: Company, e: { x: number; y: number }): void {
  c.facing = turn(c.facing, Math.atan2(e.y - c.y, e.x - c.x), 2 * DT);
}

function mend(ctx: Ctx, c: Company, s: Soldier): void {
  const { w } = ctx, u = UNITS[s.type];
  let t: Soldier | null = null, worst = 0.92, host = c;
  for (const q of w.companies) {
    if (q.owner !== c.owner || dist(q, c) > 6) continue;
    for (const x of q.soldiers) if (x.hp / x.maxHp < worst && dist(x, s) < u.range + 1.5) { worst = x.hp / x.maxHp; t = x; host = q; }
  }
  if (!t) {
    const front = c.soldiers.find((q) => UNITS[q.type].role === 'front') ?? c;
    if (dist(front, s) > 2.2) walk(w.map, s, front.x, front.y, u.speed * DT); else if (s.anim === 'walk') s.anim = 'idle';
    return;
  }
  if (dist(s, t) > u.range) { walk(w.map, s, t.x, t.y, u.speed * DT); return; }
  if (s.cooldown > 0) { s.aimTick = w.tick; if (s.anim === 'walk') s.anim = 'idle'; return; }
  s.anim = 'attack'; s.attackTick = w.tick; s.cooldown = Math.round(u.cooldown * TPS);
  t.hp = Math.min(t.maxHp, t.hp + u.heals!);
  host.morale = Math.min(100, host.morale + 0.8);
  w.events.push({ type: 'heal', x: t.x, y: t.y });
}

/** Engineers do not stand to be cut down: when a fight finds them they make for safety, unless an outpost of theirs is going up beside them. */
function escape(w: World, c: Company, fromX: number, fromY: number): void {
  if (c.state === 'routing' || w.settlements.some((s) => s.owner === c.owner && s.upgrade !== null && s.level === 0 && dist(c, s) < BUILD_REACH)) return;
  // The nearest town that does not lie past the attacker; with none, straight away from the blow.
  const away = Math.atan2(c.y - fromY, c.x - fromX);
  const behind = (s: Settlement) => Math.cos(Math.atan2(s.y - c.y, s.x - c.x) - away) > 0;
  const home = w.settlements.filter((s) => s.owner === c.owner && s.level > 0 && dist(s, c) > 3 && behind(s)).sort((a, b) => dist(a, c) - dist(b, c))[0];
  const goal = home ? { x: home.x, y: home.y + 2.4 } : { x: c.x + Math.cos(away) * FLIGHT, y: c.y + Math.sin(away) * FLIGHT };
  delete c.next;
  giveOrder(w, c, { type: 'march', ...goal });
}

function hurt(w: World, victim: Company, t: Soldier, dmg: number, fromX: number, fromY: number, by: Company | null, delay: number): void {
  if (t.hp <= 0) return;
  let off = Math.abs(((Math.atan2(fromY - t.y, fromX - t.x) - victim.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const flanked = off > BLOW.flankAngle;
  if (flanked) dmg *= BLOW.flank;
  if (victim.owner === w.spared) dmg = 0;
  t.hp -= dmg;
  if (victim.design.front === 'engineer' && w.tick - victim.lastCombatTick >= TPS * 3) escape(w, victim, fromX, fromY);
  victim.lastCombatTick = w.tick;
  w.events.push({ type: 'hit', x: t.x, y: t.y, soldierId: t.id, heavy: dmg > 18, delay });
  const pool = victim.rosterSize * 80;
  loseMorale(w, victim, (dmg / pool) * 62 * (flanked ? BLOW.flankMorale : 1));
  if (t.hp > 0) return;
  victim.soldiers = victim.soldiers.filter((s) => s !== t);
  w.events.push({ type: 'death', x: t.x, y: t.y, soldier: t.type, ...(rideAs(victim, t.type) !== t.type && { mounted: true }), owner: victim.owner, facing: t.facing, delay });
  loseMorale(w, victim, t.type === 'captain' ? 20 : 10);
  if (by) {
    by.morale = Math.min(100, by.morale + 3);
    if (victim.kind === 'monster' && !victim.soldiers.length && by.owner !== NEUTRAL && !purseless(w.players[by.owner].locked)) {
      const gold = { wolf: 60, brigand: 110, ogre: 170, troll: 170 }[t.type as 'wolf' | 'brigand' | 'ogre' | 'troll'] ?? 50;
      w.players[by.owner].gold += gold;
      w.events.push({ type: 'bounty', owner: by.owner, gold, x: t.x, y: t.y });
    }
  }
}

function loseMorale(w: World, c: Company, n: number): void {
  if (isGuard(c) || c.state === 'routing') return;
  c.morale = Math.max(0, c.morale - n);
  if (c.morale > 0 || !c.soldiers.length) return;
  scatter(w, c);
}

function stepRouting(ctx: Ctx, c: Company): void {
  const { w } = ctx;
  if (!c.path.length) {
    const home = w.settlements.filter((s) => s.owner === c.owner).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (home && dist(home, c) > 3) c.path = findPath(w.map, c, { x: home.x, y: home.y + 1.5 }) ?? [];
  }
  const threatened = hostilesNear(w, c.owner, c.x, c.y, 6).length > 0;
  if (!threatened || c.supplied) {
    c.morale = Math.min(100, c.morale + (c.supplied ? 7 : 4) * DT);
    if (c.morale >= RALLY_AT) {
      c.state = 'idle';
      const told = w.script?.held.find((h) => h.id === c.id);
      if (!told || !giveOrder(w, c, told.order)) giveOrder(w, c, { type: 'hold' });
      w.events.push({ type: 'rally', companyId: c.id, owner: c.owner, x: c.x, y: c.y });
      return;
    }
  }
  if (c.path.length) stepMarch(ctx, c);
  else followSlots(ctx, c, companySpeed(w, c));
}

function besiege(ctx: Ctx, c: Company, s: Settlement): void {
  const { w } = ctx;
  for (const q of c.soldiers) {
    const u = UNITS[q.type];
    if (q.cooldown > 0) q.cooldown--;
    if (u.heals) { mend(ctx, c, q); continue; }
    // Hand weapons have to reach the wall, not the middle of town.
    const gap = Math.hypot(Math.max(0, Math.abs(q.x - s.x) - TOWN_HALF), Math.max(0, Math.abs(q.y - s.y) - TOWN_HALF));
    if (u.range > SHOOTS_FROM ? dist(q, s) > u.range : gap > 0.7) { advance(ctx, q, u.range > SHOOTS_FROM ? s : openWall(ctx, q, s), UNITS[rideAs(c, q.type)].speed * DT, s); continue; }
    q.facing = turn(q.facing, Math.atan2(s.y - q.y, s.x - q.x), 10 * DT);
    if (q.cooldown > 0) { q.aimTick = w.tick; if (q.anim === 'walk') q.anim = 'idle'; continue; }
    q.anim = 'attack'; q.attackTick = w.tick; q.cooldown = Math.round(u.cooldown * TPS);
    if (u.range > SHOOTS_FROM) w.events.push({ type: 'projectile', kind: u.cls === 'caster' ? 'ember' : 'arrow', x: q.x, y: q.y, tx: s.x, ty: s.y - 0.4, ticks: 6 });
    s.hp -= u.atk * SIEGE_FACTOR * formationFor(c.formation, q.type).atk * sharpened(w, c, q.type);
    s.lastHitTick = w.tick;
    if (!s.raided) { s.raided = true; refreshSupply(w); }
    c.lastCombatTick = w.tick;
    w.events.push({ type: 'settlementHit', settlementId: s.id, x: s.x, y: s.y, delay: u.range > SHOOTS_FROM ? 6 : 0 });
    if (s.hp <= 0) { captureSettlement(w, s, c.owner); return; }
  }
  faceEnemy(c, s);
}

/** Out of combat: steady nerves, and in supply heal and replace the fallen. */
function recover(w: World, c: Company): void {
  const broke = isBroke(w, c.owner);
  const cap = broke ? 60 : 100;
  if (c.morale < cap) c.morale = Math.min(cap, c.morale + (c.supplied ? 5 : 2) * DT);
  // A new company is already paid for, so its recruits come even when the treasury is empty.
  if (!c.supplied || (broke && !c.mustering)) return;
  let hurtAny = false;
  // The muster itself is not hurried: only wounds, and places emptied since.
  const pace = c.mustering || !hasBoon(w, c.owner, 'market') ? 1 : BOONS.provisioner;
  if (!broke) for (const s of c.soldiers) if (s.hp < s.maxHp) { s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.04 * pace * DT); hurtAny = true; }
  if (c.soldiers.length >= c.rosterSize) { c.reinforce = 0; finishMuster(w, c); return; }
  c.reinforce += (pace * DT) / (c.mustering ? designSeconds(c.design) / (c.rosterSize - 1) : hurtAny ? 8 : 5);
  if (c.reinforce < 1) return;
  c.reinforce = 0;
  const missing = companyRoster(c).slice();
  for (const s of c.soldiers) { const i = missing.indexOf(s.type); if (i >= 0) missing.splice(i, 1); }
  if (!missing.length) return;
  // Close to home they walk out of the gate; further off they join at the captain's side.
  const town = w.settlements.find((s) => s.owner === c.owner && dist(s, c) < 8);
  const from = town ? gateOf(w, town) : c;
  c.soldiers.push(makeSoldier(w, missing[0], from.x, from.y, c.facing));
  if (c.soldiers.length >= c.rosterSize) finishMuster(w, c);
}

function finishMuster(w: World, c: Company): void {
  if (!c.mustering) return;
  c.mustering = false;
  // Filling up is quiet: the supply badge has shown it coming, and a horn for every company was noise.
  if (c.rally && c.state === 'idle') giveOrder(w, c, { type: 'march', ...c.rally });
  c.rally = null;
}

/** Keep soldiers from standing on top of one another. In a fight those who have planted their feet hold their ground, and whoever is still walking goes round. */
function separate(w: World): void {
  const grid = new Map<number, Soldier[]>();
  const all = w.companies.flatMap((c) => c.soldiers);
  const planted = new Set(plantedSoldiers(w));
  // Those slipping through unseen neither push nor are pushed.
  const ghosts = new Set(w.companies.flatMap((c) => (c.state === 'fighting' ? c.soldiers.filter((s) => !planted.has(s) && unseen(w, c, s)) : [])));
  for (const s of all) {
    if (ghosts.has(s)) continue;
    const k = Math.floor(s.y) * 1024 + Math.floor(s.x);
    const cell = grid.get(k);
    if (cell) cell.push(s); else grid.set(k, [s]);
  }
  for (const s of all) {
    const gx = Math.floor(s.x), gy = Math.floor(s.y);
    for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) for (const o of grid.get(y * 1024 + x) ?? []) {
      if (o.id <= s.id || ghosts.has(o)) continue;
      const min = bodyGap(s.type, o.type);
      let dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < 1e-3) { const a = (s.id * 2.399) % 6.283; dx = Math.cos(a); dy = Math.sin(a); d = 1; }
      const push = (min - Math.min(d, min)) * 0.7;
      const still = planted.has(s), other = planted.has(o);
      const mine = still === other ? 0.5 : still ? 0 : 1;
      const ux = (dx / d) * push, uy = (dy / d) * push;
      if (mine && passable(w.map, s.x - ux * mine, s.y - uy * mine)) { s.x -= ux * mine; s.y -= uy * mine; }
      if (mine < 1 && passable(w.map, o.x + ux * (1 - mine), o.y + uy * (1 - mine))) { o.x += ux * (1 - mine); o.y += uy * (1 - mine); }
    }
  }
}
