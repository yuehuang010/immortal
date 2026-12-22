import { BUILDINGS, IMPROVEMENTS, LEVELS, MAX_COMPANIES, SALE_PRICE, SHORTFALL_PRICE, SITE_YIELD, UNITS } from './data';
import { NEUTRAL, TICKS_PER_SECOND, type Company, type Player, type PlayerId, type Rates, type World } from './types';
import { companyRoster, hasBuilding, zeroRates } from './world';

/** Obeys a level's script instead of Crimson's general. */
export const isHeld = (w: World, c: Company) => !!w.script?.held.some((h) => h.id === c.id);

const add = (into: Rates, r: Partial<Rates>) => {
  for (const k in r) into[k as keyof Rates] += r[k as keyof Rates]!;
};

export function refreshEconomy(w: World): void {
  for (const p of w.players) {
    if (p.id === NEUTRAL) continue;
    const prod = zeroRates(), up = zeroRates(), sells = zeroRates();
    let cap = 0, count = 0;
    for (const s of w.settlements) {
      if (s.owner !== p.id) continue;
      const level = LEVELS[s.level];
      if (s.level === 0 && s.upgrade !== null) continue; // not built yet
      prod.gold += level.gold;
      add(up, level.upkeep);
      for (const b of s.buildings) if (b.progress >= 1) {
        add(prod, BUILDINGS[b.type].produces); add(up, BUILDINGS[b.type].upkeep);
        const more = b.improved && b.improving === undefined ? IMPROVEMENTS[b.type][b.improved] : null;
        if (more) { add(prod, more.produces ?? {}); add(sells, more.sells ?? {}); }
      }
      cap += level.cap + (hasBuilding(s, 'barracks') ? 1 : 0);
    }
    for (const s of w.sites) if (s.owner === p.id) prod[s.kind] += SITE_YIELD[s.kind];
    for (const c of w.companies) {
      // Companies a level's script commands are outside Crimson's purse and limit.
      if (c.owner !== p.id || c.kind === 'militia' || isHeld(w, c)) continue;
      count++;
      // A company still filling its ranks only pays for those who have joined.
      for (const t of c.mustering ? c.soldiers.map((s) => s.type) : companyRoster(c)) add(up, UNITS[t].upkeep);
    }
    const net = zeroRates();
    let bought = 0;
    for (const k of ['stone', 'wood', 'iron', 'mana'] as const) {
      net[k] = prod[k] - up[k];
      if (net[k] < 0) bought -= net[k] * SHORTFALL_PRICE;
      // Only what nobody needs is sold, so a new company simply lowers the sales.
      const sold = Math.max(0, Math.min(net[k], sells[k]));
      net[k] -= sold; prod.gold += sold * SALE_PRICE;
    }
    net.gold = prod.gold - up.gold - bought;
    p.production = prod; p.upkeep = up; p.net = net; p.companyCap = Math.min(MAX_COMPANIES, cap); p.companyCount = count;
  }
}

/** How much of a resource is sold each minute. */
export const soldOf = (p: Player, k: Exclude<keyof Rates, 'gold'>): number => Math.max(0, p.production[k] - p.upkeep[k] - Math.max(0, p.net[k]));

export const isBroke = (w: World, id: PlayerId) => id !== NEUTRAL && w.players[id].gold <= 0 && w.players[id].net.gold < 0;

/** Out of combat, in supply and paid for: recruits are joining, wounds are closing or the fallen are being replaced. */
export const isRecovering = (w: World, c: Company) =>
  c.supplied && c.state !== 'routing' && w.tick - c.lastCombatTick >= TICKS_PER_SECOND * 3 && (c.mustering || !isBroke(w, c.owner)) &&
  (c.soldiers.length < c.rosterSize || c.soldiers.some((s) => s.hp < s.maxHp));

export function tickGold(w: World): void {
  for (const p of w.players) if (p.id !== NEUTRAL) p.gold = Math.max(0, p.gold + p.net.gold / 60 / TICKS_PER_SECOND);
}
