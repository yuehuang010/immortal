import { orderAll } from './commands';
import { refreshEconomy } from './economy';
import { ACTIONS, type Area, type Rule, type Script } from './level';
import { withItem } from './locks';
import { passable, nearestPassable } from './path';
import { nextRandom } from './rng';
import { TICKS_PER_SECOND as TPS, type Company, type Order, type PlayerId, type Settlement, type SoldierType, type World } from './types';
import { militiaSize, refreshSupply, refreshVision, spawnTroops } from './world';

/** How often triggers are looked at, in ticks. */
const EVERY = 5;
/** Enough for any level, and few enough that a runaway trigger cannot fill the memory or the map. */
const MOST_QUEUED = 500, MOST_COMPANIES = 150, MOST_SAID = 20;
const FOREVER = 1e12, FRESH = 3 * TPS;

type Live = Script['triggers'][number];

/** Look at every trigger of the level being fought, and carry out those whose moment has come. */
export function runScript(w: World): void {
  const { script } = w;
  if (!script || w.winner !== null || w.tick % EVERY !== 1) return;
  if (script.held.length) script.held = script.held.filter((h) => w.companies.some((c) => c.id === h.id));
  const ready = (q: Script['queue'][number]) => q.at <= w.tick && !(q.said && script.saying.some((s) => s.from === q.trigger));
  const due = script.queue.filter(ready);
  if (due.length) script.queue = script.queue.filter((q) => !due.includes(q));
  for (const q of due) { const t = script.triggers.find((x) => x.id === q.trigger); if (t) carryOut(w, script, t, q.next, q.quiet); }
  for (const t of script.triggers) {
    if (!t.on || !t.ready || (t.repeat !== null && t.times > 0 && w.tick - t.last < t.repeat * TPS)) continue;
    if (t.when.length && !t.when[t.any ? 'some' : 'every']((c) => holds(w, script, c))) continue;
    fire(w, t);
  }
}

/** Carry out a trigger now, whether or not its conditions hold. */
export function fire(w: World, t: Live): void {
  t.times++;
  t.last = w.tick;
  t.ready = t.repeat !== null;
  carryOut(w, w.script!, t, 0);
}

const members = (w: World, s: Script, group: unknown): Company[] => {
  const ids = s.groups.find((g) => g.name === group)?.ids ?? [];
  return ids.length ? w.companies.filter((c) => ids.includes(c.id) && c.soldiers.length > 0) : [];
};
const placeId = (s: Script, key: unknown) => s.places.find((p) => p.key === key)?.id;
const town = (w: World, s: Script, key: unknown): Settlement | undefined => { const id = placeId(s, key); return w.settlements.find((q) => q.id === id); };
const areaOf = (s: Script, key: unknown): Area | undefined => s.areas.find((a) => a.id === key);
const within = (a: Area, p: { x: number; y: number }) => p.x >= a.x && p.y >= a.y && p.x < a.x + a.w && p.y < a.y + a.h;
const middle = (a: Area) => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
const measure = (c: Rule, have: number) => (c.cmp === 'most' ? have <= +c.n : have >= +c.n);
const troops = (w: World, side: unknown) => w.companies.filter((c) => c.owner === side && c.kind !== 'militia' && c.soldiers.length > 0);

/** Whether a condition is true now. One that refers to something missing never is. */
function holds(w: World, s: Script, c: Rule): boolean {
  switch (c.type) {
    case 'time': return w.tick >= +c.seconds * TPS;
    case 'after': { const t = s.triggers.find((q) => q.id === c.trigger); return !!t && t.times > 0 && w.tick - t.last >= +c.seconds * TPS; }
    case 'sideInArea': { const a = areaOf(s, c.area); return !!a && troops(w, c.side).filter((q) => within(a, q)).length >= +c.n; }
    case 'groupInArea': { const a = areaOf(s, c.area); return !!a && members(w, s, c.group).filter((q) => within(a, q)).length >= +c.n; }
    case 'groupLost': return s.groups.some((g) => g.name === c.group) && members(w, s, c.group).length <= +c.n;
    case 'groupGone': { const a = areaOf(s, c.area); return !!a && s.groups.some((g) => g.name === c.group) && !members(w, s, c.group).some((q) => q.state !== 'routing' && within(a, q)); }
    case 'holdsTown': return town(w, s, c.town)?.owner === c.side;
    case 'townHit': { const t = town(w, s, c.town); return !!t && t.lastHitTick >= 0 && w.tick - t.lastHitTick < TPS * 5; }
    case 'holdsSite': { const id = placeId(s, c.site); return w.sites.some((q) => q.id === id && q.owner === c.side); }
    case 'count': return measure(c, c.what === 'companies' ? troops(w, c.side).length : (c.what === 'sites' ? w.sites : w.settlements.filter((q) => q.level > 0)).filter((q) => q.owner === c.side).length);
    case 'gold': return measure(c, w.players[c.side as PlayerId].gold);
    case 'flag': return s.flags.includes(c.flag as string) === (c.is === 'set');
    case 'counter': return measure(c, s.counters.find((q) => q.name === c.counter)?.n ?? 0);
    case 'goal': return s.goals.some((g) => g.id === c.goal && g.state === c.state);
    default: return false;
  }
}

/** Do a trigger's actions in order from the one at `from`, leaving the rest for later at a wait or while someone speaks. */
function carryOut(w: World, s: Script, t: Live, from: number, quiet = false): void {
  for (let i = from; i < t.then.length && w.winner === null; i++) {
    const a = t.then[i];
    if (a.type === 'wait') {
      if (s.queue.length < MOST_QUEUED && i + 1 < t.then.length) s.queue.push({ trigger: t.id, next: i + 1, at: w.tick + Math.max(1, Math.round(+a.seconds * TPS)) });
      return;
    }
    if (a.type === 'say') {
      if (quiet) continue;
      interrupt(w, s, t);
      if (s.saying.length >= MOST_SAID) continue;
      s.saying.push({ speaker: String(a.speaker), text: String(a.text), from: t.id });
      // The battle goes on while someone speaks, but the rest of this trigger waits for the end of the line.
      if (!a.wait || i + 1 >= t.then.length || s.queue.length >= MOST_QUEUED) continue;
      s.queue.push({ trigger: t.id, next: i + 1, at: w.tick + 1, said: true });
      return;
    }
    if (Object.hasOwn(ACTIONS, a.type)) act(w, s, a);
  }
}

/** News cuts off older talk, or a warning would come too late. What else those triggers do still happens. Talk that began just now is not cut off. */
function interrupt(w: World, s: Script, t: Live): void {
  const old = new Set(s.triggers.filter((q) => q.id !== t.id && q.last < t.last && w.tick - q.last >= FRESH).map((q) => q.id));
  s.saying = s.saying.filter((q) => q.from && !old.has(q.from));
  for (const q of s.queue) if (q.said && old.has(q.trigger)) q.quiet = true;
}

/** Orders from the script stay in force: a company that breaks and rallies takes them up again. Azure's companies are the player's, so theirs do not. */
function tell(w: World, s: Script, list: Company[], order: Order): void {
  orderAll(w, list, order);
  for (const c of list) {
    const own: Order = order.type === 'hold' || order.type === 'attackSettlement' || c.order.type !== order.type ? order : { ...c.order };
    s.held = s.held.filter((h) => h.id !== c.id);
    if (c.owner !== 0) s.held.push({ id: c.id, order: own });
  }
}

/** Where the open objectives are, for those that have a place. */
export const goalPlaces = (w: World): { id: string; x: number; y: number }[] =>
  w.script?.goals.flatMap((g) => { const a = g.state === 'open' && g.area ? areaOf(w.script!, g.area) : undefined; return a ? [{ id: g.id, ...middle(a) }] : []; }) ?? [];

function act(w: World, s: Script, a: Rule): void {
  const list = members(w, s, a.group);
  switch (a.type) {
    case 'spawn': spawn(w, s, a); break;
    case 'march': { const to = areaOf(s, a.area); if (to) tell(w, s, list, { type: a.how === 'withdraw' ? 'withdraw' : 'march', ...middle(to) }); break; }
    case 'attack': { const t = town(w, s, a.town); if (t) tell(w, s, list.filter((c) => c.kind !== 'settler' && c.owner !== t.owner), { type: 'attackSettlement', settlementId: t.id }); break; }
    case 'hold': tell(w, s, list, { type: 'hold' }); break;
    case 'release': s.held = s.held.filter((h) => !list.some((c) => c.id === h.id)); refreshEconomy(w); break;
    case 'turncoat':
      for (const c of list) { c.owner = a.side as PlayerId; for (const q of c.soldiers) q.targetId = null; }
      tell(w, s, list, { type: 'hold' });
      refreshEconomy(w); refreshVision(w);
      break;
    case 'remove': w.companies = w.companies.filter((c) => !list.includes(c)); refreshEconomy(w); break;
    case 'giveTown': { const t = town(w, s, a.town); if (t && t.owner !== a.side) handOver(w, t, a.side as PlayerId, !!a.quiet); break; }
    case 'gold': { const p = w.players[a.side as PlayerId]; p.gold = Math.max(0, p.gold + +a.n); break; }
    case 'goal': {
      const g = s.goals.find((q) => q.id === a.goal), state = a.state as 'open' | 'done' | 'failed' | 'hidden';
      if (!g || g.state === state) break;
      g.state = state;
      if (state !== 'hidden') w.events.push({ type: 'goal', text: g.text, state });
      break;
    }
    case 'unlockUnit': case 'unlockBuilding': {
      const kind = a.type === 'unlockUnit' ? 'units' : 'buildings', item = String(a.type === 'unlockUnit' ? a.unit : a.building), open = a.is === 'unlocked', p = w.players[a.side as PlayerId];
      if (p.id === 0) s.earned = withItem(s.earned, kind, item, open);
      if ((p.locked[kind] as string[]).includes(item) !== open) break;
      p.locked = withItem(p.locked, kind, item, !open);
      w.events.push({ type: 'unlock', side: p.id, kind, item, open });
      break;
    }
    case 'reveal':
      s.reveals = s.reveals.filter((r) => r.until > w.tick && r.area !== a.area);
      s.reveals.push({ area: String(a.area), until: +a.seconds ? w.tick + Math.round(+a.seconds * TPS) : FOREVER });
      refreshVision(w);
      break;
    case 'look': { const to = areaOf(s, a.area); if (to) w.events.push({ type: 'look', at: middle(to) }); break; }
    case 'flag': s.flags = s.flags.filter((x) => x !== a.flag); if (a.is === 'set' && a.flag) s.flags.push(String(a.flag)); break;
    case 'counter': { const c = s.counters.find((q) => q.name === a.counter); if (c) c.n += +a.n; else s.counters.push({ name: String(a.counter), n: +a.n }); break; }
    case 'trigger': { const t = s.triggers.find((q) => q.id === a.trigger); if (t) { t.on = a.is === 'on'; if (t.on) t.ready = true; } break; }
    case 'rival': s.rival = a.is === 'on'; break;
    case 'win': case 'lose':
      w.winner = a.type === 'win' ? 0 : 1;
      w.events.push({ type: 'victory', winner: w.winner });
      break;
  }
}

function spawn(w: World, s: Script, a: Rule): void {
  const at = areaOf(s, a.area);
  if (!at) return;
  const support = [a.support1 || null, a.support2 || null] as [SoldierType | null, SoldierType | null], owner = a.side as PlayerId, name = String(a.group);
  for (let i = 0; i < +a.n && w.companies.length < MOST_COMPANIES; i++) {
    const c = spawnTroops(w, { owner, front: a.front as SoldierType, support, size: Math.round(+a.size), tough: +a.tough, name: String(a.name), ...room(w, at), facing: at.x + at.w / 2 < w.map.w / 2 ? 0 : Math.PI });
    if (owner === 1 && !a.free) s.held.push({ id: c.id, order: { type: 'hold' } });
    if (!name) continue;
    const g = s.groups.find((q) => q.name === name);
    if (g) g.ids.push(c.id); else s.groups.push({ name, ids: [c.id] });
  }
  refreshEconomy(w); refreshVision(w);
}

/** Open ground in an area, as far from other companies as a few tries can find. */
function room(w: World, a: Area): { x: number; y: number } {
  const inset = (lo: number, len: number) => (len <= 2 ? lo + len / 2 : lo + 1 + nextRandom(w) * (len - 2));
  let best = nearestPassable(w.map, middle(a).x, middle(a).y), space = w.companies.reduce((d, c) => Math.min(d, Math.hypot(c.x - best.x, c.y - best.y)), 99);
  for (let i = 0; i < 24 && space < 3.6; i++) {
    const x = inset(a.x, a.w), y = inset(a.y, a.h);
    if (!passable(w.map, x, y)) continue;
    const d = w.companies.reduce((n, c) => Math.min(n, Math.hypot(c.x - x, c.y - y)), 99);
    if (d > space) { space = d; best = { x, y }; }
  }
  return best;
}

/** A settlement changes hands in peace: nothing is lost or damaged. */
function handOver(w: World, t: Settlement, to: PlayerId, quiet: boolean): void {
  const from = t.owner;
  t.owner = to;
  t.rally = null;
  if (t.militiaId !== null) {
    w.companies = w.companies.filter((c) => c.id !== t.militiaId);
    t.militiaId = null;
    t.garrison = militiaSize(t);
  }
  if (!quiet) w.events.push({ type: 'settlementCaptured', settlementId: t.id, from, to, x: t.x, y: t.y });
  refreshSupply(w); refreshEconomy(w); refreshVision(w);
}
