import { BUILDINGS, ENGINEER_COST, LEVELS, OUTPOST_COST, SALE_PRICE, SETTLER_COST, SHORTFALL_PRICE, UNITS, designCost, elitesOf, eliteFor, improvementCost, IMPROVEMENTS } from './data';
import { applyCommand, unmastered, whyNotFound, whyNotImprove, whyNotRecruit } from './commands';
import { isHeld } from './economy';
import { nextRandom } from './rng';
import { NEUTRAL, TICKS_PER_SECOND, type BuildingType, type Company, type CompanyDesign, type Improvement, type PlayerId, type Settlement, type SoldierType, type World } from './types';
import { companyRoster, isVisible } from './world';

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTY: Record<Difficulty, { label: string; says: string }> = {
  easy: { label: 'Easy', says: 'The enemy earns less, thinks slowly and leaves your towns alone for 11 minutes.' },
  normal: { label: 'Normal', says: 'The enemy earns as much as you do and marches on your towns after 7 minutes.' },
  hard: { label: 'Hard', says: 'The enemy earns a quarter more, thinks fast and marches on your towns after 4 minutes.' },
};
/** `truce`: minutes before it marches on enemy settlements. It still fights over sites and free villages. `DIFFICULTY` tells the player about these. */
const TUNE = {
  easy:   { think: 5, caution: 1.7, maxCompanies: 5, income: 0.8, scatter: 1, truce: 11 },
  normal: { think: 2.5, caution: 1.3, maxCompanies: 9, income: 1, scatter: 2, truce: 7 },
  hard:   { think: 1.25, caution: 1.15, maxCompanies: 99, income: 1.25, scatter: 3, truce: 4 },
};

const value = (t: SoldierType) => {
  const u = UNITS[t];
  return Math.sqrt(u.hp * (1 + u.armor / 10) * ((u.heals ?? u.atk) / u.cooldown) * (u.range > 2 ? 1.5 : 1));
};
export const power = (c: Company) => c.soldiers.reduce((n, s) => n + value(s.type) * (0.3 + (0.7 * s.hp) / s.maxHp), 0);
const fullPower = (c: Company) => companyRoster(c).reduce((n, t) => n + value(t), 0);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

interface Target { key: string; x: number; y: number; worth: number; danger: number; settlementId: number | null }

/**
 * Plays one side using the same commands as a human. It knows where settlements and sites
 * are (as a player learns from the map) but only reacts to companies it can actually see.
 */
export class RivalAI {
  private missions = new Map<number, string>();
  private t;
  private rng: { rng: number };
  constructor(readonly me: PlayerId, difficulty: Difficulty = 'normal', seed = 1) {
    this.t = TUNE[difficulty];
    this.rng = { rng: seed * 7919 + me };
  }

  /** Play on at another strength from now on. */
  setDifficulty(d: Difficulty): void { this.t = TUNE[d]; }

  /** Everything it remembers between ticks, for saving a match. */
  memory() { return { rng: this.rng.rng, missions: [...this.missions] }; }
  recall(m: ReturnType<RivalAI['memory']>): void { this.rng.rng = m.rng; this.missions = new Map(m.missions); }

  update(w: World): void {
    if (w.winner !== null || (this.me === 1 && w.script && !w.script.rival)) return;
    // Difficulty shows up as an income modifier applied smoothly, never as hidden units.
    const p = w.players[this.me];
    if (p.production.gold > 0) p.gold = Math.max(0, p.gold + (p.production.gold * (this.t.income - 1)) / 60 / TICKS_PER_SECOND);
    if ((w.tick + this.me * 7) % Math.round(this.t.think * TICKS_PER_SECOND) !== 0) return;
    this.economy(w);
    this.army(w);
  }

  private economy(w: World): void {
    const p = w.players[this.me];
    const mine = w.settlements.filter((s) => s.owner === this.me && s.level > 0).sort((a, b) => b.level - a.level || a.id - b.id);
    const has = (b: BuildingType) => mine.some((s) => s.buildings.some((x) => x.type === b));
    const armies = w.companies.filter((c) => c.owner === this.me && c.kind === 'army' && !isHeld(w, c)).length;
    const calm = (s: Settlement) => !w.companies.some((c) => c.owner !== this.me && c.kind === 'army' && isVisible(w, this.me, c.x, c.y) && dist(c, s) < 9);

    // Keep a minimum army before investing.
    if (armies < Math.min(2, p.companyCap) && this.recruit(w, mine)) return;

    for (const s of mine) {
      if (!calm(s) || s.buildings.some((b) => b.progress < 1 || b.improving !== undefined) || s.buildings.length >= LEVELS[s.level].slots) continue;
      const want: BuildingType[] = [];
      const short = { stone: 'quarry', wood: 'sawmill', iron: 'forge', mana: 'shrine' } as const;
      for (const k of ['iron', 'wood', 'stone', 'mana'] as const) if (p.net[k] < -0.5) want.push(short[k]);
      // Before the first market: a capital full of markets can muster only footmen, and its gold piles up.
      if (!has('forge')) want.push('forge');
      if (!s.buildings.some((b) => b.type === 'market')) want.push('market');
      if (!has('barracks')) want.push('barracks');
      if (!has('shrine') && p.production.gold > 120) want.push('shrine');
      if (!has('stable') && p.production.gold > 115) want.push('stable');
      if (!has('hideout') && p.production.gold > 150) want.push('hideout');
      if (s.level >= 2) want.push('walls', 'barracks');
      const open = want.filter((b) => !p.locked.buildings.includes(b));
      const pick = open.find((b) => applyCommand(w, this.me, { type: 'build', settlementId: s.id, building: b }) === null);
      if (pick) return;
      if (open.some((b) => p.gold < BUILDINGS[b].cost)) break;
    }
    for (const s of mine) {
      const full = s.buildings.length >= LEVELS[s.level].slots;
      if (full && calm(s) && s.level < 3 && armies >= 2 + s.level && p.gold > LEVELS[s.level].upgradeCost + 60) {
        if (applyCommand(w, this.me, { type: 'upgrade', settlementId: s.id }) === null) return;
      }
    }
    if (armies >= 3 && this.improve(w, mine.filter(calm))) return;
    const settlers = w.companies.filter((c) => c.owner === this.me && c.design.front === 'settler' && !isHeld(w, c));
    for (const c of settlers) if (c.order.type === 'hold') this.sendSettlers(w, c, mine);
    if (armies >= 3 && !settlers.length && mine.length < 5 && p.gold > SETTLER_COST + 150 && this.findVillageSpot(w, mine)) {
      if (applyCommand(w, this.me, { type: 'settlers', settlementId: mine[0].id }) === null) return;
    }
    if (this.outposts(w, armies)) return;
    const limit = this.t.maxCompanies + Math.floor(w.tick / (TICKS_PER_SECOND * 240));
    if (armies < limit) this.recruit(w, mine);
  }

  /** Once it has an army, it improves what it has built: against a shortage first, then for elites as company slots run out, then for gold. */
  private improve(w: World, mine: Settlement[]): boolean {
    const p = w.players[this.me], crowded = p.companyCount >= p.companyCap - 3;
    // What these do holds for the whole side, so one of each is enough.
    const taught = (b: BuildingType) => w.settlements.some((s) => s.owner === this.me && s.buildings.some((x) => x.type === b && x.improved === 'elite'));
    let best: { s: Settlement; index: number; to: Improvement; worth: number } | null = null;
    for (const s of mine) {
      if (s.buildings.some((b) => b.progress < 1 || b.improving !== undefined)) continue;
      s.buildings.forEach((b, index) => {
        const gold = (r: Partial<Record<string, number>> = {}, each: (k: 'stone' | 'wood' | 'iron' | 'mana', n: number) => number) => (['stone', 'wood', 'iron', 'mana'] as const).reduce((n, k) => n + each(k, r[k] ?? 0), r.gold ?? 0);
        const plans = IMPROVEMENTS[b.type], worth: Record<Improvement, number> = {
          trade: gold(plans.trade.sells, (k, n) => Math.max(0, Math.min(n, p.net[k])) * SALE_PRICE),
          yield: gold(plans.yield.produces, (k, n) => Math.max(0, Math.min(n, -p.net[k])) * SHORTFALL_PRICE),
          elite: !crowded ? 0 : elitesOf(b.type).some((t) => !p.locked.units.includes(t)) ? 40 : b.type === 'walls' ? 8 : taught(b.type) ? 0 : 20,
        };
        for (const to of ['trade', 'yield', 'elite'] as const) {
          const value = worth[to] / improvementCost(b.type, to);
          if (worth[to] >= 8 && (!best || value > best.worth) && p.gold > improvementCost(b.type, to) + 80 && whyNotImprove(w, s, index, to) === null) best = { s, index, to, worth: value };
        }
      });
    }
    const pick = best as { s: Settlement; index: number; to: Improvement } | null;
    return !!pick && applyCommand(w, this.me, { type: 'improve', settlementId: pick.s.id, index: pick.index, to: pick.to }) === null;
  }

  private recruit(w: World, mine: Settlement[]): boolean {
    const r = () => nextRandom(this.rng);
    // Lean toward whatever beats the enemy companies in sight.
    const seen = w.companies.filter((c) => c.owner !== this.me && c.owner !== NEUTRAL && isVisible(w, this.me, c.x, c.y)).map((c) => UNITS[c.design.front].cls);
    const count = (k: string) => seen.filter((c) => c === k).length;
    const fronts: [SoldierType, number][] = [['shieldbearer', 2.2 + count('infantry') + count('spear')], ['footman', 1 + count('spear')], ['spearman', 1 + count('cavalry') * 2], ['lancer', 1.8 + count('ranged')]];
    const supports: [SoldierType, number][] = [['archer', 2], ['mage', 1.2 + count('heavy') * 1.5], ['priest', 1.4], ['assassin', 1 + count('ranged')]];
    const { locked } = w.players[this.me], open = (list: [SoldierType, number][]) => list.filter(([t]) => !locked.units.includes(t)), front = open(fronts), support = open(supports);
    if (!front.length) return false;
    const roll = (list: [SoldierType, number][]) => [...list].sort((a, b) => b[1] * (0.4 + r()) - a[1] * (0.4 + r()))[0][0];
    // Recruits cannot reach a company at a raided settlement, so buy elsewhere while there is a choice.
    const safe = mine.filter((s) => !s.raided);
    for (const s of safe.length ? safe : mine) {
      for (let i = 0; i < 5; i++) {
        const design: CompanyDesign = { name: 'Guard', front: roll(front), support: support.length ? [roll(support), roll(support)] : [null, null] };
        design.name = { footman: 'Footmen', spearman: 'Spears', shieldbearer: 'Shieldbearers', lancer: 'Lancers' }[design.front as 'footman'] ?? 'Guard';
        // Elites are worth their price once company slots, not gold, are what it runs out of.
        const me = w.players[this.me], best = (t: SoldierType) => { const e = eliteFor(t); return e && !locked.units.includes(e) && !unmastered({ name: '', front: e, support: [null, null] }, s).length ? e : t; };
        const picked: CompanyDesign = { name: design.name, front: best(design.front), support: [design.support[0] && best(design.support[0]), design.support[1] && best(design.support[1])] };
        const finer = picked.front !== design.front || picked.support.some((t, k) => t !== design.support[k]);
        // The last places are kept for them: better to wait for the gold than to fill up with everyday soldiers.
        if (finer && me.companyCount >= Math.max(3, me.companyCap - 2) && me.companyCount < me.companyCap && me.net.gold > 0 && me.gold < designCost(picked) && whyNotRecruit(w, s, design) === null) return false;
        if (finer && me.companyCount >= me.companyCap - 2 && whyNotRecruit(w, s, picked) === null) return applyCommand(w, this.me, { type: 'recruit', settlementId: s.id, design: picked }) === null;
        if (whyNotRecruit(w, s, design) === null) return applyCommand(w, this.me, { type: 'recruit', settlementId: s.id, design }) === null;
      }
      const cheap: CompanyDesign = { name: 'Footmen', front: 'footman', support: [null, null] };
      if (w.players[this.me].net.gold < 40 && w.players[this.me].gold > designCost(cheap) + 80 && whyNotRecruit(w, s, cheap) === null)
        return applyCommand(w, this.me, { type: 'recruit', settlementId: s.id, design: cheap }) === null;
    }
    return false;
  }

  private findVillageSpot(w: World, mine: Settlement[]): { x: number; y: number } | null {
    for (let i = 0; i < 60; i++) {
      const s = mine[Math.floor(nextRandom(this.rng) * mine.length)];
      const a = nextRandom(this.rng) * Math.PI * 2, d = 13 + nextRandom(this.rng) * 6;
      const x = Math.floor(s.x + Math.cos(a) * d) + 0.5, y = Math.floor(s.y + Math.sin(a) * d) + 0.5;
      if (whyNotFound(w, this.me, x, y) === null) return { x, y };
    }
    return null;
  }
  private sendSettlers(w: World, c: Company, mine: Settlement[]): void {
    const spot = mine.length ? this.findVillageSpot(w, mine) : null;
    if (spot) applyCommand(w, this.me, { type: 'order', companyIds: [c.id], order: { type: 'found', ...spot } });
  }

  /** Open ground beside a mine it holds that lies out of supply. */
  private findOutpostSpot(w: World): { x: number; y: number } | null {
    const { supply } = w.players[this.me];
    for (const s of w.sites) {
      if (s.owner !== this.me || supply[Math.floor(s.y) * w.map.w + Math.floor(s.x)]) continue;
      for (let i = 0; i < 16; i++) {
        const a = nextRandom(this.rng) * Math.PI * 2, d = 3.5 + nextRandom(this.rng) * 2.5;
        const x = Math.floor(s.x + Math.cos(a) * d) + 0.5, y = Math.floor(s.y + Math.sin(a) * d) + 0.5;
        if (whyNotFound(w, this.me, x, y, true) === null) return { x, y };
      }
    }
    return null;
  }
  /** Engineers follow the army and hold what it takes. Once there is nothing left to build they make room for soldiers. True if any were sent for. */
  private outposts(w: World, armies: number): boolean {
    const p = w.players[this.me], posts = w.settlements.filter((s) => s.owner === this.me && s.level === 0);
    const crews = w.companies.filter((c) => c.owner === this.me && c.design.front === 'engineer' && !isHeld(w, c));
    for (const c of crews) {
      if (c.order.type !== 'hold' || c.state === 'routing' || posts.some((s) => s.upgrade !== null && dist(s, c) < 5) || p.gold < OUTPOST_COST) continue;
      const spot = posts.length < 3 ? this.findOutpostSpot(w) : null;
      if (spot) applyCommand(w, this.me, { type: 'order', companyIds: [c.id], order: { type: 'found', ...spot } });
      else applyCommand(w, this.me, { type: 'disband', companyId: c.id });
    }
    if (crews.length || posts.length >= 3 || armies < 3 || p.net.stone < -1 || p.gold < ENGINEER_COST + OUTPOST_COST + 80 || !this.findOutpostSpot(w)) return false;
    const from = w.settlements.find((s) => s.owner === this.me && s.level > 0 && !s.raided);
    return !!from && applyCommand(w, this.me, { type: 'engineers', settlementId: from.id }) === null;
  }

  private targets(w: World): Target[] {
    const list: Target[] = [];
    const dangerAt = (x: number, y: number, r: number) =>
      w.companies.filter((c) => c.owner !== this.me && Math.hypot(c.x - x, c.y - y) < r && (c.owner === NEUTRAL || isVisible(w, this.me, c.x, c.y))).reduce((n, c) => n + power(c), 0);
    for (const s of w.sites) if (s.owner !== this.me)
      list.push({ key: `site${s.id}`, x: s.x, y: s.y, worth: s.kind === 'gold' ? 75 : 45, danger: dangerAt(s.x, s.y, 6), settlementId: null });
    for (const s of w.settlements) if (s.owner !== this.me) {
      if (s.owner !== NEUTRAL && w.tick < this.t.truce * 60 * TICKS_PER_SECOND) continue;
      // Militia wait out of sight inside, so allow for them, and for more where we cannot look.
      const hidden = s.owner !== NEUTRAL && !isVisible(w, this.me, s.x, s.y);
      const garrison = hidden || s.militiaId === null ? LEVELS[s.level].militia * value('militia') * (hidden ? 1.6 : 1) : 0;
      list.push({ key: `town${s.id}`, x: s.x, y: s.y, worth: s.level ? 90 + s.level * 30 : 60, danger: (hidden ? Math.max(garrison, dangerAt(s.x, s.y, 7)) : garrison + dangerAt(s.x, s.y, 7)) + 25 + s.level * 20, settlementId: s.id });
    }
    return list;
  }

  private army(w: World): void {
    const all = w.companies.filter((c) => c.owner === this.me && c.kind === 'army' && !isHeld(w, c));
    const homes = w.settlements.filter((s) => s.owner === this.me);
    if (!homes.length) return;
    for (const id of this.missions.keys()) if (!all.some((c) => c.id === id)) this.missions.delete(id);
    const order = (c: Company, o: Parameters<typeof applyCommand>[2] & { type: 'order' }) => applyCommand(w, this.me, o);
    const nearestHome = (c: Company) => [...homes].sort((a, b) => dist(a, c) - dist(b, c))[0];

    // A raided settlement cannot heal or refill anyone, so go to one that can, if there is one.
    const shelter = (c: Company) => [...homes].sort((a, b) => Number(a.raided) - Number(b.raided) || dist(a, c) - dist(b, c))[0];

    // Save companies that are about to break.
    for (const c of all) {
      if (c.state === 'routing' || c.state === 'withdrawing') { this.missions.delete(c.id); continue; }
      const strength = power(c) / fullPower(c);
      const losing = c.state === 'fighting' && (c.morale < 28 || strength < 0.4) && dist(c, nearestHome(c)) > 6;
      const worn = c.state !== 'fighting' && strength < 0.72 && !c.supplied;
      if (losing || worn) {
        this.missions.delete(c.id);
        const home = shelter(c);
        order(c, { type: 'order', companyIds: [c.id], order: { type: losing ? 'withdraw' : 'march', x: home.x, y: home.y + 2 } });
      }
    }
    const ready = all.filter((c) => c.state !== 'routing' && c.state !== 'withdrawing' && c.state !== 'fighting' && power(c) > fullPower(c) * 0.8 && c.morale > 60);

    // Defend first.
    for (const s of homes) {
      const raiders = w.companies.filter((c) => c.owner !== this.me && c.kind === 'army' && isVisible(w, this.me, c.x, c.y) && dist(c, s) < 10);
      if (!raiders.length) continue;
      let need = raiders.reduce((n, c) => n + power(c), 0) * 1.2;
      for (const c of [...ready].sort((a, b) => dist(a, s) - dist(b, s))) {
        // An assault under way goes on. Two armies that each turn back on seeing the other would never meet.
        if (this.missions.get(c.id)?.startsWith('storm')) continue;
        if (need <= 0 || dist(c, s) > 40) break;
        need -= power(c);
        ready.splice(ready.indexOf(c), 1);
        if (this.missions.get(c.id) !== `defend${s.id}` || c.state === 'idle') {
          this.missions.set(c.id, `defend${s.id}`);
          order(c, { type: 'order', companyIds: [c.id], order: { type: 'march', x: raiders[0].x, y: raiders[0].y } });
        }
      }
    }

    const targets = this.targets(w);
    const live = new Set(targets.flatMap((t) => (t.settlementId === null ? [t.key] : [t.key, `storm${t.settlementId}`])));
    const idle = ready.filter((c) => {
      const m = this.missions.get(c.id);
      if (m && live.has(m) && c.state !== 'idle') return false;
      if (m && live.has(m) && m.startsWith('site')) { const t = targets.find((q) => q.key === m)!; if (dist(c, t) < 2.5) return false; }
      return true;
    });
    if (!idle.length) return;
    // With every place in the army filled and gold to spare, raids lead nowhere: gather, then go for one enemy town together.
    const p = w.players[this.me], full = p.companyCount >= p.companyCap || all.length >= this.t.maxCompanies;
    if (w.tick > TICKS_PER_SECOND * 60 * 8 && all.length >= 5 && full && p.gold > 400) {
      const towns = homes.filter((s) => s.level > 0), from = (s: Settlement) => Math.min(...towns.map((h) => dist(h, s)));
      const prey = w.settlements.filter((s) => s.owner !== this.me && s.owner !== NEUTRAL && s.level > 0).sort((a, b) => from(a) + a.level * 5 - from(b) - b.level * 5)[0];
      if (prey && towns.length) {
        const camp = [...towns].sort((a, b) => Number(a.raided) - Number(b.raided) || dist(a, prey) - dist(b, prey))[0], there = idle.filter((c) => dist(c, camp) < 8);
        if (there.length >= Math.max(4, Math.ceil(all.length * 0.7))) {
          for (const c of there) this.missions.set(c.id, `storm${prey.id}`);
          applyCommand(w, this.me, { type: 'order', companyIds: there.map((c) => c.id), order: { type: 'attackSettlement', settlementId: prey.id } });
        } else for (const c of idle) if (!there.includes(c) && (c.state === 'idle' || this.missions.has(c.id))) {
          this.missions.delete(c.id);
          order(c, { type: 'order', companyIds: [c.id], order: { type: 'march', x: camp.x, y: camp.y + 3 } });
        }
        return;
      }
    }
    const taken = new Set(this.missions.values());
    const cx = idle.reduce((a, c) => a + c.x, 0) / idle.length, cy = idle.reduce((a, c) => a + c.y, 0) / idle.length;
    const ranked = targets.filter((t) => !taken.has(t.key) || t.settlementId !== null)
      .map((t) => ({ t, score: t.worth / (12 + dist(t, { x: cx, y: cy })) / (1 + t.danger / 250) })).sort((a, b) => b.score - a.score);
    let launched = 0;
    for (const { t } of ranked) {
      if (launched >= this.t.scatter || !idle.length) break;
      const near = [...idle].sort((a, b) => dist(a, t) - dist(b, t));
      const team: Company[] = [];
      let sum = 0;
      const need = Math.max(20, t.danger * this.t.caution);
      while (near.length && sum < need) { const c = near.shift()!; team.push(c); sum += power(c); }
      if (sum < need) continue;
      for (const c of team) { this.missions.set(c.id, t.key); idle.splice(idle.indexOf(c), 1); }
      applyCommand(w, this.me, {
        type: 'order', companyIds: team.map((c) => c.id),
        order: t.settlementId !== null ? { type: 'attackSettlement', settlementId: t.settlementId } : { type: 'march', x: t.x, y: t.y },
      });
      launched++;
    }
    // Nothing worth attacking alone: gather so strength adds up.
    if (!launched && idle.length > 1) {
      const hub = [...homes].sort((a, b) => b.level - a.level)[0];
      for (const c of idle) if (dist(c, hub) > 7) order(c, { type: 'order', companyIds: [c.id], order: { type: 'march', x: hub.x, y: hub.y + 3 } });
    }
  }
}
