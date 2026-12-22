import { tr } from '../i18n';
import {
  BUILDINGS, COMPANY_TYPES, canLead, ENGINEERS, ENGINEER_COST, IMPROVEMENTS, LEVELS, MIN_OUTPOST_DISTANCE, MIN_SETTLEMENT_DISTANCE, OUTPOST_COST, SETTLER_COST, UNITS, designCost, designMasters, designRequires, improvementCost,
} from './data';
import { refreshEconomy } from './economy';
import { improvementLocked, lockedIn } from './locks';
import { approach, findPath, nearestPassable, passable } from './path';
import { NEUTRAL, type BuildingType, type Company, type CompanyDesign, type Formation, type Improvement, type Order, type PlayerId, type Settlement, type World } from './types';
import { hasBuilding, isImproved, removeOutpost, spawnCompany } from './world';

/** Those who build: bought whole, for one price. */
export type Party = 'settlers' | 'engineers';
const PARTIES = {
  settlers: { unit: 'settler', cost: SETTLER_COST, size: 4, name: 'Settlers' }, engineers: { unit: 'engineer', cost: ENGINEER_COST, size: ENGINEERS, name: 'Engineers' },
} as const;

export type Command =
  | { type: 'order'; companyIds: number[]; order: Order; /** After the orders it already has, instead of in their place. */ queue?: boolean }
  | { type: 'formation'; companyIds: number[]; formation: Formation }
  | { type: 'rout'; companyIds: number[] }
  | { type: 'disband'; companyId: number }
  | { type: 'build'; settlementId: number; building: BuildingType }
  | { type: 'improve'; settlementId: number; index: number; to: Improvement }
  | { type: 'demolish'; settlementId: number; index: number }
  | { type: 'upgrade'; settlementId: number }
  | { type: 'recruit'; settlementId: number; design: CompanyDesign }
  | { type: Party; settlementId: number }
  | { type: 'abandon'; settlementId: number }
  | { type: 'rally'; settlementId: number; x: number; y: number };

/** null when the command is legal, otherwise the reason it is not. */
export type Refusal = string | null;

export const isHostile = (a: PlayerId, b: PlayerId) => a !== b;

export function whyNotBuild(w: World, s: Settlement, b: BuildingType): Refusal {
  if (s.buildings.some((x) => x.type === b)) return tr('Already built here');
  if (w.players[s.owner].locked.buildings.includes(b)) return tr('Not unlocked yet');
  if (s.buildings.length >= LEVELS[s.level].slots) return tr('No free building slot');
  if (w.players[s.owner].gold < BUILDINGS[b].cost) return tr('Not enough gold');
  return null;
}
/** Each building follows one path for good. Only demolishing it opens the choice again. */
export function whyNotImprove(w: World, s: Settlement, index: number, to: Improvement): Refusal {
  const b = s.buildings[index], p = w.players[s.owner];
  if (!b) return tr('Nothing there');
  if (b.progress < 1) return tr('Not built yet');
  if (b.improved) return tr('Already upgraded another way');
  if (improvementLocked(p.locked, b.type, to)) return tr('Not unlocked yet');
  if (p.gold < improvementCost(b.type, to)) return tr('Not enough gold');
  return null;
}
export function whyNotUpgrade(w: World, s: Settlement): Refusal {
  if (s.level === 0) return tr('An outpost cannot grow');
  if (s.level === 3) return tr('Already a city');
  if (s.upgrade !== null) return tr('Already upgrading');
  if (w.players[s.owner].gold < LEVELS[s.level].upgradeCost) return tr('Not enough gold');
  return null;
}
/** The buildings a company needs that this settlement does not have. */
export const missing = (d: CompanyDesign, s: Settlement): BuildingType[] => designRequires(d).filter((b) => !hasBuilding(s, b));
/** The buildings a company needs improved for elites, that are not here. */
export const unmastered = (d: CompanyDesign, s: Settlement): BuildingType[] => designMasters(d).filter((b) => !isImproved(s, b, 'elite'));
export function whyNotRecruit(w: World, s: Settlement, d: CompanyDesign | Party): Refusal {
  const p = w.players[s.owner];
  if (s.level === 0) return tr('An outpost musters nobody');
  if (typeof d !== 'string') {
    if (!canLead(d.front) || d.support.some((t) => t && !COMPANY_TYPES.includes(t))) return tr('Invalid company');
    const locked = lockedIn(p.locked, d);
    if (locked) return tr`${tr(UNITS[locked].label)} is not unlocked yet`;
    const short = missing(d, s);
    if (short.length) return tr`Needs a ${short.map((b) => tr(BUILDINGS[b].label)).join(tr(' and a '))} in ${tr(s.name)}`;
    const [raw] = unmastered(d, s);
    if (raw) return tr`Upgrade the ${tr(BUILDINGS[raw].label)} to ${tr(IMPROVEMENTS[raw].elite.label)} first`;
  } else if (p.locked.units.includes(PARTIES[d].unit)) return tr('Not unlocked yet');
  if (p.companyCount >= p.companyCap) return tr('Company limit reached');
  if (p.gold < (typeof d === 'string' ? PARTIES[d].cost : designCost(d))) return tr('Not enough gold');
  return null;
}
/** Why a village, or an outpost, cannot stand here. */
export function whyNotFound(w: World, player: PlayerId, x: number, y: number, outpost = false): Refusal {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 3 || ty < 3 || tx >= w.map.w - 3 || ty >= w.map.h - 3) return tr('Too close to the edge');
  if (!w.players[player].explored[ty * w.map.w + tx]) return tr('Unexplored');
  // The town itself and a ring around it, so nothing new can ever plug a pass.
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (!passable(w.map, tx + dx + 0.5, ty + dy + 0.5)) return tr('Needs open ground');
  if (w.settlements.some((s) => Math.hypot(s.x - x, s.y - y) < (outpost || s.level === 0 ? MIN_OUTPOST_DISTANCE : MIN_SETTLEMENT_DISTANCE))) return tr('Too close to another settlement');
  if (w.sites.some((s) => Math.hypot(s.x - x, s.y - y) < 3)) return tr('Too close to a site');
  if (outpost && w.players[player].gold < OUTPOST_COST) return tr('Not enough gold');
  return null;
}

/** In a fight, or storming a settlement. Such a company hears only the call to get out. */
export const inCombat = (c: Company): boolean => c.state === 'fighting';

/** Ranks break and everyone runs for home. They take no orders until they rally. */
export function scatter(w: World, c: Company): void {
  c.morale = 0;
  c.state = 'routing';
  c.order = { type: 'hold' };
  c.after = null; delete c.next;
  c.path = [];
  for (const s of c.soldiers) s.targetId = null;
  w.events.push({ type: 'rout', companyId: c.id, owner: c.owner, x: c.x, y: c.y });
}

/** Set an order and path. Routing companies do not listen. */
export function giveOrder(w: World, c: Company, order: Order): boolean {
  if (c.state === 'routing') return false;
  c.rally = null; c.after = null;
  if (order.type === 'hold') {
    c.order = order; c.path = []; c.homeX = c.x; c.homeY = c.y; c.state = 'idle';
    return true;
  }
  let goal: { x: number; y: number };
  if (order.type === 'attackSettlement') {
    const s = w.settlements.find((q) => q.id === order.settlementId);
    if (!s || !isHostile(c.owner, s.owner)) return false;
    // Stop short, on the side we come from, with a little spread between companies.
    const a = Math.atan2(c.y - s.y, c.x - s.x) + ((c.id % 5) - 2) * 0.35;
    goal = { x: s.x + Math.cos(a) * 2.7, y: s.y + Math.sin(a) * 2.7 };
  } else goal = { x: order.x, y: order.y };
  goal = approach(w.map, c, goal);
  const path = findPath(w.map, c, goal);
  if (!path) return false;
  c.order = order.type === 'attackSettlement' ? order : { ...order, ...goal };
  c.path = path;
  c.homeX = goal.x; c.homeY = goal.y;
  c.state = order.type === 'withdraw' ? 'withdrawing' : 'marching';
  return true;
}

/** A clear spot beside the settlement, so a new company does not appear on top of another. */
function musterPoint(w: World, s: Settlement): { x: number; y: number } {
  const ahead = s.x < w.map.w / 2 ? 0 : Math.PI;
  for (const r of [3.6, 5.4, 7.2]) for (const turn of [0, -0.8, 0.8, -1.6, 1.6, -2.4, 2.4, Math.PI]) {
    const x = s.x + Math.cos(ahead + turn) * r, y = s.y + Math.sin(ahead + turn) * r;
    if (!passable(w.map, x, y) || !findPath(w.map, s, { x, y })) continue;
    if (w.companies.every((c) => Math.hypot(c.x - x, c.y - y) > 3.2)) return { x, y };
  }
  return nearestPassable(w.map, s.x + Math.cos(ahead) * 2.5, s.y + 0.5);
}

/** Bought and on the map at once: a captain whose soldiers follow, or a full party of settlers or engineers. */
function muster(w: World, s: Settlement, what: CompanyDesign | Party): void {
  const party = typeof what === 'string' ? PARTIES[what] : null, design = typeof what === 'string' ? null : what;
  const c = spawnCompany(w, {
    owner: s.owner, kind: design ? 'army' : 'settler', design: design ?? { name: party!.name, front: party!.unit, support: [null, null] },
    ...musterPoint(w, s), facing: s.x < w.map.w / 2 ? 0 : Math.PI, size: party?.size, name: party?.name, captainOnly: !!design,
  });
  c.supplied = true;
  if (design) c.rally = s.rally && { ...s.rally };
  else if (s.rally) giveOrder(w, c, { type: 'march', ...s.rally });
  w.events.push({ type: design ? 'companyMustered' : 'companyReady', companyId: c.id, owner: c.owner, x: c.x, y: c.y });
}

/** A point asked for beyond the edge of the map, where the view reaches a little, is the nearest one on it. */
const onMap = (w: World, x: number, y: number) => ({ x: Math.min(w.map.w, Math.max(0, x)), y: Math.min(w.map.h, Math.max(0, y)) });

/** Most orders a company keeps waiting. */
export const QUEUE = 12;
/** Do it when the orders it has are done, or now if it has none. */
export function queueOrder(w: World, c: Company, order: Order): boolean {
  if (c.order.type === 'hold' && c.state !== 'fighting' && !c.next?.length) return giveOrder(w, c, order);
  if (c.state === 'routing' || (c.next?.length ?? 0) >= QUEUE) return false;
  (c.next ??= []).push('x' in order ? { ...order, ...onMap(w, order.x, order.y) } : order);
  return true;
}

/** Give several companies one order, so that they arrive side by side. False if none of them can follow it. */
export function orderAll(w: World, list: Company[], order: Order, give = (c: Company, o: Order) => giveOrder(w, c, o)): boolean {
  let ok = false;
  const spread = 3.2, n = list.length;
  const cx = list.reduce((a, c) => a + c.x, 0) / n, cy = list.reduce((a, c) => a + c.y, 0) / n;
  if ((order.type === 'march' || order.type === 'withdraw') && n > 1) {
    // Arrive side by side, three abreast, keeping left-right order so paths do not cross.
    const dir = Math.atan2(order.y - cy, order.x - cx), rx = -Math.sin(dir), ry = Math.cos(dir);
    const sorted = [...list].sort((a, b) => (a.x - b.x) * rx + (a.y - b.y) * ry || a.id - b.id);
    const rows = Math.ceil(n / 3);
    sorted.forEach((c, i) => {
      const col = Math.floor(i / rows), row = i % rows, cols = Math.ceil(n / rows);
      const side = (col - (cols - 1) / 2) * 4.4, back = row * spread;
      const x = order.x + rx * side - Math.cos(dir) * back, y = order.y + ry * side - Math.sin(dir) * back;
      ok = give(c, { type: order.type, x, y }) || ok;
    });
  } else for (const c of list) {
    const o = c.kind === 'settler' && order.type === 'attackSettlement' ? null : order;
    if (o) ok = give(c, o) || ok;
  }
  return ok;
}

/** Validates ownership and legality. Returns the refusal reason, or null on success. */
export function applyCommand(w: World, player: PlayerId, cmd: Command): Refusal {
  if (w.winner !== null) return tr('The battle is over');
  if ('companyIds' in cmd) {
    const list = w.companies.filter((c) => cmd.companyIds.includes(c.id) && c.owner === player && c.kind !== 'militia');
    if (!list.length) return tr('No company');
    const busy = list.filter(inCombat), free = list.filter((c) => !inCombat(c));
    if (cmd.type === 'rout') { for (const c of busy) scatter(w, c); return busy.length ? null : tr('Only companies in combat can rout'); }
    // Those in a fight can be told what to do once it is over.
    if (cmd.type === 'order' && cmd.queue && cmd.order.type !== 'found') return orderAll(w, list, cmd.order, (c, o) => queueOrder(w, c, o)) ? null : tr('Cannot follow that order');
    if (!free.length && (cmd.type === 'formation' || cmd.order.type !== 'withdraw')) return tr('In combat: withdraw or rout only');
    if (cmd.type === 'formation') { for (const c of free) c.formation = cmd.formation; return null; }
    const { order } = cmd;
    for (const c of order.type === 'withdraw' ? list : free) delete c.next;
    if (order.type === 'found') {
      const c = list.find((q) => q.kind === 'settler');
      if (!c) return tr('Needs settlers or engineers');
      const no = whyNotFound(w, player, order.x, order.y, c.design.front === 'engineer');
      if (no) return no;
      return giveOrder(w, c, order) ? null : tr('No route there');
    }
    return orderAll(w, order.type === 'withdraw' ? list : free, order) ? null : tr('Cannot follow that order');
  }
  if (cmd.type === 'disband') {
    const i = w.companies.findIndex((c) => c.id === cmd.companyId && c.owner === player && c.kind !== 'militia');
    if (i < 0) return tr('No company');
    if (inCombat(w.companies[i])) return tr('In combat: withdraw or rout only');
    w.companies.splice(i, 1);
    refreshEconomy(w);
    return null;
  }
  const s = w.settlements.find((q) => q.id === cmd.settlementId);
  if (!s || s.owner !== player || player === NEUTRAL) return tr('Not your settlement');
  const p = w.players[player];
  let no: Refusal = null;
  switch (cmd.type) {
    case 'build':
      if ((no = whyNotBuild(w, s, cmd.building))) return no;
      p.gold -= BUILDINGS[cmd.building].cost;
      s.buildings.push({ type: cmd.building, progress: 0 });
      break;
    case 'improve':
      if ((no = whyNotImprove(w, s, cmd.index, cmd.to))) return no;
      p.gold -= improvementCost(s.buildings[cmd.index].type, cmd.to);
      Object.assign(s.buildings[cmd.index], { improved: cmd.to, improving: 0 });
      break;
    case 'demolish': {
      const b = s.buildings[cmd.index];
      if (!b) return tr('Nothing there');
      p.gold += Math.round(BUILDINGS[b.type].cost * (b.progress < 1 ? 0.8 : 0.3) + (b.improved ? improvementCost(b.type, b.improved) * (b.improving !== undefined ? 0.8 : 0.3) : 0));
      s.buildings.splice(cmd.index, 1);
      break;
    }
    case 'upgrade':
      if ((no = whyNotUpgrade(w, s))) return no;
      p.gold -= LEVELS[s.level].upgradeCost;
      s.upgrade = 0;
      break;
    case 'recruit':
      if ((no = whyNotRecruit(w, s, cmd.design))) return no;
      p.gold -= designCost(cmd.design);
      muster(w, s, cmd.design);
      break;
    case 'settlers':
    case 'engineers':
      if ((no = whyNotRecruit(w, s, cmd.type))) return no;
      p.gold -= PARTIES[cmd.type].cost;
      muster(w, s, cmd.type);
      break;
    case 'abandon':
      if (s.level !== 0) return tr('Only an outpost can be abandoned');
      removeOutpost(w, s, null);
      break;
    case 'rally':
      s.rally = onMap(w, cmd.x, cmd.y);
      break;
  }
  refreshEconomy(w);
  return null;
}
