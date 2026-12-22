import { tr } from '../i18n';
import type { GameRenderer, OrderMarkerKind, ViewState } from '../render/contract';
import { RivalAI, type Difficulty } from '../sim/ai';
import { applyCommand, inCombat, type Command } from '../sim/commands';
import { step } from '../sim/step';
import { TICKS_PER_SECOND, type Company, type CompanyDesign, type GameEvent, type PlayerId, type Settlement, type World } from '../sim/types';
import { refreshEconomy } from '../sim/economy';
import { createWorld } from '../sim/world';
import { DesignBook } from './designs';
import type { Setup } from '../sim/world';
import type { Campaign } from '../world/campaign';
import { encode, type Match } from './save';
import { loadScrollMode, saveScrollMode, type ScrollMode } from './wheel';

export type Speed = 0 | 1 | 2 | 4;
export type Mode = 'normal' | 'march' | 'withdraw' | 'found';

/** One running match: world, opponent, view state and the player's selection. */
export class Game {
  readonly me: PlayerId = 0;
  readonly world: World;
  readonly view: ViewState;
  readonly selected = new Set<number>();
  private ai: RivalAI;
  private acc = 0;
  /** What the player's own commands have caused since the last tick. It is told with the next one's news, because a tick starts its list afresh. */
  private news: GameEvent[] = [];
  private lastSpeed: Speed = 1;
  speed: Speed = 1;
  mode: Mode = 'normal';
  scrollMode: ScrollMode = loadScrollMode();
  /** Units that were selected when a settlement was opened; they come back when it closes. */
  private setAside: number[] = [];
  readonly book = new DesignBook();
  onEvents: (events: GameEvent[]) => void = () => {};
  onRefusal: (reason: string) => void = () => {};
  /** After each tick, and when an order has been taken. Both are for sound. */
  onTick: () => void = () => {};
  onOrder: (kind: OrderMarkerKind) => void = () => {};
  /** The player picked these companies out, even if they were selected already. Also for sound. */
  onSelect: (ids: readonly number[]) => void = () => {};

  constructor(readonly renderer: GameRenderer, seed: number, public difficulty: Difficulty, setup: Setup = {}, saved: Match | null = null) {
    this.world = saved?.world ?? createWorld(seed, setup);
    // Company limits and income are right from the first moment, even if the player pauses at once.
    if (!saved) refreshEconomy(this.world);
    this.ai = new RivalAI(1, difficulty, seed);
    if (saved) { this.ai.recall(saved.ai); this.speed = 0; }
    const { map, settlements, companies } = this.world, mine = (q: { owner: PlayerId }) => q.owner === this.me;
    const home = settlements.find(mine) ?? companies.find(mine) ?? settlements[0] ?? { x: map.w / 2, y: map.h / 2 };
    this.view = {
      viewer: this.me, camera: saved?.camera ?? { x: home.x, y: home.y, zoom: Math.min(56, Math.max(34, (innerWidth / 1440) * 34)) }, width: innerWidth, height: innerHeight,
      selectedCompanies: this.selected, selectedSettlement: null, hoverCompany: null, hoverSettlement: null,
      dragBox: null, placement: null, aim: null, pointOut: saved ? null : companies.find((c) => mine(c) && c.kind === 'army')?.id ?? null, showSupply: false, revealAll: false,
    };
    this.view.revealAll = this.world.winner !== null;
    if (!saved) this.uncover(home);
    this.clampCamera();
  }

  /** Open the match a little higher or lower if that brings a site near home out from under the bar along the top. */
  private uncover(home: { x: number; y: number }): void {
    const { camera: c, height } = this.view, bar = 72, half = height / 2 / c.zoom, reach = 1.4;
    const hidden = this.world.sites.filter((s) => Math.abs(s.x - home.x) < innerWidth / 2 / c.zoom && s.y - reach < c.y - half + bar / c.zoom && s.y + reach > c.y - half).map((s) => c.y - half + bar / c.zoom - (s.y - reach));
    if (hidden.length) c.y -= Math.min(3.5, Math.max(...hidden));
  }

  setDifficulty(d: Difficulty): void { this.difficulty = d; this.ai.setDifficulty(d); }

  /** The match as it stands between two ticks, with the campaign it belongs to if any. */
  save(campaign: Campaign | null): string {
    const { x, y, zoom } = this.view.camera;
    return encode({ difficulty: this.difficulty, campaign, match: { world: this.world, ai: this.ai.memory(), camera: { x, y, zoom } } }, Date.now());
  }

  frame(dt: number): void {
    if (this.speed && this.world.winner === null) {
      this.acc += Math.min(dt, 0.1) * this.speed * TICKS_PER_SECOND;
      while (this.acc >= 1) {
        this.acc -= 1;
        step(this.world);
        this.ai.update(this.world);
        this.world.events.unshift(...this.news.splice(0));
        this.renderer.onTick(this.world, this.view);
        if (this.world.events.length) this.onEvents(this.world.events);
        this.onTick();
        if (this.world.winner !== null) { this.view.revealAll = true; this.acc = 0; break; }
      }
      this.prune();
    }
    this.renderer.render(this.world, this.view, this.world.winner === null ? this.acc : 1, dt);
  }

  /** The line from a level's script being spoken now, or null. The battle goes on meanwhile. */
  words = () => this.world.script?.saying[0] ?? null;
  heard(): void { this.world.script?.saying.shift(); }

  private prune(): void {
    for (const id of this.selected) if (this.company(id)?.owner !== this.me) this.selected.delete(id);
    const s = this.settlement();
    if (this.view.selectedSettlement !== null && (!s || s.owner !== this.me)) this.selectSettlement(null);
    if (this.mode !== 'normal' && !this.selected.size) this.setMode('normal');
  }

  company = (id: number): Company | undefined => this.world.companies.find((c) => c.id === id);
  /** The first of those selected who can found a village or build an outpost. */
  builder = (): Company | undefined => this.selection().find((c) => c.kind === 'settler');
  settlement = (): Settlement | undefined => this.world.settlements.find((s) => s.id === this.view.selectedSettlement);
  selection = (): Company[] => this.world.companies.filter((c) => this.selected.has(c.id));

  command(cmd: Command): boolean {
    if ('companyIds' in cmd && this.guarding()) { this.onRefusal(this.guarding()!); return false; }
    const { events } = this.world, told = events.length;
    const refusal = applyCommand(this.world, this.me, cmd);
    this.news.push(...events.splice(told));
    if (refusal) this.onRefusal(refusal);
    return !refusal;
  }

  /** Why the selected militia will not take orders, or null if the selection is not militia. */
  guarding(): string | null {
    const list = this.selection();
    if (!list.length || list.some((c) => c.kind !== 'militia')) return null;
    const home = this.world.settlements.find((s) => s.id === list[0].homeId);
    return tr`Militia guard ${tr(home?.name ?? 'their settlement')} on their own and take no orders`;
  }

  selectCompanies(ids: number[], add = false): void {
    if (ids.length) this.view.pointOut = null;
    if (!add) this.selected.clear();
    for (const id of ids) if (add && ids.length === 1 && this.selected.has(id)) this.selected.delete(id); else this.selected.add(id);
    // Militia are only ever selected alone, so group orders stay clean.
    const troops = this.selection().filter((c) => c.kind !== 'militia');
    if (troops.length) { this.selected.clear(); for (const c of troops) this.selected.add(c.id); }
    this.view.selectedSettlement = null;
    this.setAside = [];
    this.setMode('normal');
    if (this.selected.size && ids.some((id) => this.selected.has(id))) this.onSelect(ids);
  }
  /** Companies kept under the number keys. Not saved with the match. */
  private groups: number[][] = [];
  private lastGroup = { n: -1, at: 0 };
  /** Ctrl and a number keep the selection under it, Shift adds the selection to it, the number alone selects it, and twice quickly goes to it. */
  group(n: number, how: 'keep' | 'add' | 'pick'): void {
    const mine = (ids: number[]) => ids.filter((id) => this.company(id)?.owner === this.me);
    const picked = [...this.selected].filter((id) => this.company(id)?.kind !== 'militia');
    if (how === 'keep' || how === 'add') {
      this.groups[n] = how === 'keep' ? picked : [...new Set([...mine(this.groups[n] ?? []), ...picked])];
      this.markGroups();
      return;
    }
    const ids = this.groups[n] = mine(this.groups[n] ?? []);
    if (!ids.length) return;
    const now = performance.now(), again = this.lastGroup.n === n && now - this.lastGroup.at < 400;
    this.lastGroup = { n, at: now };
    this.selectCompanies(ids);
    if (again) {
      const list = this.selection();
      this.centerOn(list.reduce((a, c) => a + c.x, 0) / list.length, list.reduce((a, c) => a + c.y, 0) / list.length);
    }
  }
  /** The groups kept so far that still have someone in them, lowest number first: for the bar over the minimap. */
  groupList(): { n: number; companies: Company[] }[] {
    return this.groups.flatMap((ids, n) => {
      const companies = (ids ?? []).map((id) => this.company(id)).filter((c): c is Company => !!c && c.owner === this.me && c.soldiers.length > 0);
      return companies.length ? [{ n, companies }] : [];
    });
  }
  /** Tell the renderer which number to put on each crest. */
  private markGroups(): void {
    const marks = new Map<number, number>();
    this.groups.forEach((ids, n) => { for (const id of ids ?? []) if (!marks.has(id)) marks.set(id, n); });
    this.view.groups = marks;
  }
  /** Open a settlement, or close it and return to the units that were selected before. */
  selectSettlement(id: number | null): void {
    if (id !== null) {
      if (this.selected.size) this.setAside = [...this.selected];
      this.selected.clear();
    } else if (this.view.selectedSettlement !== null) {
      for (const c of this.setAside) if (this.company(c)) this.selected.add(c);
      this.setAside = [];
    }
    this.view.selectedSettlement = id;
    this.setMode('normal');
  }
  setScrollMode(m: ScrollMode): void { this.scrollMode = m; saveScrollMode(m); }
  setMode(m: Mode): void {
    if (m !== 'normal' && this.guarding()) { this.onRefusal(this.guarding()!); return; }
    if (m === 'march' && this.selection().length && this.selection().every(inCombat)) { this.onRefusal(tr('In combat: withdraw or rout only')); return; }
    this.mode = m;
    if (m !== 'found') this.view.placement = null;
    if (m !== 'march' && m !== 'withdraw') this.view.aim = null;
  }
  setSpeed(s: Speed): void {
    if (s) this.lastSpeed = s;
    this.speed = s;
  }
  togglePause(): void { this.setSpeed(this.speed ? 0 : this.lastSpeed); }

  /** Context order at a world position, as from a right click. */
  /** `queue`: after the orders they already have (Shift). */
  orderAt(x: number, y: number, settlement: Settlement | null, forced: 'march' | 'withdraw' | null = null, queue = false): void {
    const list = this.selection().filter((c) => c.kind === 'army' || c.kind === 'settler');
    if (!list.length) {
      const guarding = this.guarding();
      if (guarding) { this.onRefusal(guarding); return; }
      const s = this.settlement();
      if (s && this.command({ type: 'rally', settlementId: s.id, x, y })) this.mark(x, y, 'march');
      return;
    }
    const ids = list.map((c) => c.id);
    let marker: OrderMarkerKind = 'march';
    if (settlement && settlement.owner !== this.me && !forced) {
      if (this.command({ type: 'order', companyIds: ids, order: { type: 'attackSettlement', settlementId: settlement.id }, queue })) this.mark(settlement.x, settlement.y, 'attack');
      return;
    }
    // Those already in a fight stay in it: only Withdraw and Rout get them out.
    const foe = this.world.companies.some((c) => c.owner !== this.me && Math.hypot(c.x - x, c.y - y) < 2);
    if (forced === 'withdraw') marker = 'withdraw'; else if (foe) marker = 'attack';
    if (this.command({ type: 'order', companyIds: ids, order: { type: forced === 'withdraw' ? 'withdraw' : 'march', x, y }, queue })) this.mark(x, y, marker);
  }
  private mark(x: number, y: number, kind: OrderMarkerKind): void { this.renderer.orderMarker(x, y, kind); this.onOrder(kind); }

  centerOn(x: number, y: number): void { this.view.camera.x = x; this.view.camera.y = y; this.clampCamera(); }
  clampCamera(): void {
    const { camera: c, width, height } = this.view, { w, h } = this.world.map;
    const hw = Math.min(w / 2, width / 2 / c.zoom), hh = Math.min(h / 2, height / 2 / c.zoom);
    c.x = Math.min(w - hw + 2, Math.max(hw - 2, c.x));
    c.y = Math.min(h - hh + 3, Math.max(hh - 2, c.y));
  }
}
