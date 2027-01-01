import type { Game, Speed } from '../game/game';
import { companyName, choose, listed, tr } from '../i18n';
import { icon } from '../render/icons';
import { LOCK } from '../render/badges';
import './level.css';
import { Talk } from './talk';
import { fire, goalPlaces } from '../sim/script';
import { Designer } from './designer';
import type { Saved, Slot } from '../game/save';
import { SaveDesk } from './saves';
import { esc } from './text';
import { sound } from '../sound';
import { METALWORK, difficultyPicker, guide, languagePicker, scrollPicker, showTips, volumeDials } from './fittings';
import { PLURAL, describe, faces, needing } from './describe';
import type { Difficulty } from '../sim/ai';
import {
  BUILDINGS, FORMATIONS, ENGINEER_COST, IMPROVEMENTS, IMPROVEMENTS_ORDER, IMPROVING, LEVELS, MAX_COMPANIES, OUTPOST_COST, SALE_PRICE, SETTLER_COST, SHORTFALL_PRICE, UNITS, designCost, designSeconds, designUpkeep,
  SUPPLY_BACK_AT, elitesOf, improvementCost,
} from '../sim/data';
import { isRecovering, soldOf } from '../sim/economy';
import { inCombat, type Party, whyNotBuild, whyNotFound, whyNotImprove, whyNotRecruit, whyNotUpgrade } from '../sim/commands';
import { improvementLocked, lockedIn, openedBy, purseless } from '../sim/locks';
import { militiaSize } from '../sim/world';
import { TICKS_PER_SECOND, type BuildingType, type Company, type CompanyDesign, type Formation, type GameEvent, type Improvement, type Kit, type Rates, type Settlement, type SiteKind, type SoldierType } from '../sim/types';
// Last, so that it overrides the styles the imports above bring in.
import './compact.css';

const tip = (s: string) => ` data-tip="${esc(s)}"`;
const LOCKED = 'In combat: withdraw or rout only';
const RES: SiteKind[] = ['gold', 'stone', 'wood', 'iron', 'mana'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const perMinute = (u: Partial<Rates>) => { const all = Object.entries(u).filter(([, v]) => v).map(([k, v]) => `${+v!.toFixed(2)} ${tr(k)}`).join(tr(', ')); return all ? tr`${all} per minute` : tr('none'); };
/** What growing a settlement brings, in numbers. */
const growth = (level: 1 | 2) => { const a = LEVELS[level], b = LEVELS[(level + 1) as 2 | 3]; return [tr`Building slots: ${a.slots} → ${b.slots}`, tr`Companies: +${b.cap - a.cap}`, tr`Gold: +${b.gold - a.gold} per minute`, tr('Wider supply'), '', tr`Upkeep: ${perMinute(b.upkeep)}`, tr`Takes ${a.upgradeSeconds}s`].join('\n'); };
/** Where goods come from, and what their shortfall costs in gold each minute. */
const MAKERS = { stone: 'quarry', wood: 'sawmill', iron: 'forge', mana: 'shrine' } as const;
const bill = (net: number) => Math.max(1, Math.round(-net * SHORTFALL_PRICE));

export interface HudHooks {
  restart(): void;
  /** A match on a new map. */
  another(): void;
  menu(): void;
  save(): string;
  /** The player chose another difficulty. */
  difficulty(d: Difficulty): void;
  load(s: Saved, from: Slot | 'file'): void;
  /** Set when this match is a battle for a region: its name, and the way back to the world map. Leaving early gives the battle up. */
  battle: { place: string; /** What winning it unlocks, by picture and name. */ unlocks: { icon: string; name: string }[]; leave(): void } | null;
  /** Where something locked can be unlocked, in a few words. */
  earned(kind: keyof Kit, item: string): string;
  /** Set when a level is being tried out from the editor. Nothing is saved then. */
  test: { back(): void } | null;
}

/**
 * The HUD is plain HTML rebuilt only when its markup changes. Values that move every
 * frame (bars, progress) are patched through data-live so buttons stay stable under the cursor.
 */
export class Hud {
  private zones = new Map<string, { el: HTMLElement; html: string }>();
  private designer: Designer | null = null;
  private help = false;
  private told = false;
  /** Set while the game menu is open: the speed to go back to. */
  private menu: { speed: Speed } | null = null;
  private readonly desk: SaveDesk;
  private tab: 'build' | 'muster' = 'build';
  /** The building whose page is open, in place of the lists. */
  private open: { town: number; type: BuildingType } | null = null;
  private scriptOpen = true;
  private goalsOpen = true;
  private ended = false;
  private abort = new AbortController();
  private minimap!: HTMLCanvasElement;
  private alertsEl!: HTMLElement;
  private lastAlert = new Map<string, number>();
  private timer = 0;
  private talk!: Talk;

  constructor(private g: Game, private root: HTMLElement, private hooks: HudHooks) {
    this.desk = new SaveDesk({
      snapshot: () => hooks.save(), load: (s, from) => hooks.load(s, from),
      say: (t, tone) => this.alert(t, tone, undefined, true), changed: () => this.refresh(),
    });
    root.innerHTML = `
      ${METALWORK}
      <div class="topbar panel" data-zone="top"></div>
      <div class="alerts" role="status" aria-live="polite"></div>
      <div data-zone="goals"></div><div data-zone="script"></div>
      <div data-zone="groups"></div>
      <div class="minimap panel"><canvas aria-label="${tr('Minimap')}"></canvas></div>
      <div class="talk panel" data-act="heard" hidden></div>
      <div data-zone="selection"></div>
      <div data-zone="commands"></div>
      <div data-zone="settlement"></div>
      <div class="strips" data-zone="strips"></div>
      <div data-zone="modal"></div>`;
    for (const el of root.querySelectorAll<HTMLElement>('[data-zone]')) this.zones.set(el.dataset.zone!, { el, html: '' });
    this.minimap = root.querySelector('canvas')!;
    this.alertsEl = root.querySelector('.alerts')!;
    this.talk = new Talk(root.querySelector('.talk')!);
    const opt = { signal: this.abort.signal };
    root.addEventListener('click', (e) => this.click(e), opt);
    // A press and its release must land on the same button, or the browser sends no click: hold a panel still while a button in it is pressed.
    root.addEventListener('pointerdown', (e) => { this.held = (e.target as HTMLElement).closest<HTMLElement>('[data-zone]'); }, { ...opt, capture: true });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { this.held = null; }, opt);
    root.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
    showTips(root, this.abort.signal);
    this.bindMinimap(opt);
    g.onEvents = (ev) => this.events(ev);
    g.onRefusal = (r) => { sound.play('refuse'); this.alert(r, 'bad'); };
    this.refresh();
  }

  dispose(): void { this.designer?.dispose(); this.abort.abort(); this.root.innerHTML = ''; }

  update(dt: number): void {
    const { g } = this;
    // A line keeps its time while the match is paused, a dialog covers it, or the pointer rests on it.
    if (g.world.winner === null && this.talk.update(dt, g.words(), !g.speed || this.modalOpen())) g.heard();
    if (g.world.winner !== null) this.talk.update(dt, null, false);
    this.makeRoom(dt);
    this.timer += dt;
    if (this.timer < 0.12) return;
    this.timer = 0;
    this.refresh();
    const r = this.minimap.getBoundingClientRect(), k = Math.min(2, devicePixelRatio);
    if (r.width) {
      const w = Math.round(r.width * k), h = Math.round(r.height * k);
      if (this.minimap.width !== w || this.minimap.height !== h) { this.minimap.width = w; this.minimap.height = h; }
      this.g.renderer.drawMinimap(this.minimap, this.g.world, this.g.view);
    }
  }

  /** Slide the map when a settlement that was just opened lies under its own panel. */
  private makeRoom(dt: number): void {
    const { g } = this, s = g.settlement(), { camera, width } = g.view;
    if (!s || s.id !== this.opened) {
      this.opened = s?.id ?? null; this.slide = 0;
      const panel = s && this.root.querySelector('.settlement-panel');
      if (panel) this.slide = Math.max(0, width / 2 + (s.x - camera.x) * camera.zoom - (panel.getBoundingClientRect().left - 110)) / camera.zoom;
      else if (s) this.opened = null;
    }
    if (!this.slide) return;
    const step = this.slide < 0.05 || matchMedia('(prefers-reduced-motion: reduce)').matches ? this.slide : this.slide * Math.min(1, dt * 9);
    camera.x += step; this.slide -= step;
    g.clampCamera();
  }
  private opened: number | null = null;
  private slide = 0;
  /** The panel under a pressed pointer, which is not redrawn until the pointer is released. */
  private held: HTMLElement | null = null;

  private set(zone: string, html: string): void {
    const z = this.zones.get(zone)!;
    if (z.html === html || z.el === this.held) return;
    const active = document.activeElement as HTMLElement | null;
    const key = active && z.el.contains(active) ? active.dataset.act ?? active.dataset.field : null;
    const caret = active instanceof HTMLInputElement ? active.selectionStart : null;
    // A redraw must not throw the player back to the first company.
    const scrolled = z.el.querySelector('.cards')?.scrollTop;
    z.html = html;
    z.el.innerHTML = html;
    const cards = z.el.querySelector('.cards');
    if (cards && scrolled) cards.scrollTop = scrolled;
    if (!key) return;
    const again = z.el.querySelector<HTMLElement>(`[data-act="${CSS.escape(key)}"], [data-field="${CSS.escape(key)}"]`);
    again?.focus({ preventScroll: true });
    if (caret !== null && again instanceof HTMLInputElement) again.setSelectionRange(caret, caret);
  }
  private live(name: string, fn: (el: HTMLElement, arg: string) => void): void {
    for (const el of this.root.querySelectorAll<HTMLElement>(`[data-live^="${name}:"]`)) fn(el, el.dataset.live!.slice(name.length + 1));
  }

  refresh(): void {
    const { g } = this, p = g.world.players[g.me];
    this.set('top', this.topHtml());
    this.live('res', (el, k) => { el.textContent = String(Math.floor(p.gold)); void k; });
    this.live('clock', (el) => { const s = Math.floor(g.world.tick / TICKS_PER_SECOND); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; });

    const list = g.selection();
    this.set('selection', this.selectionHtml(list));
    this.set('commands', this.commandsHtml(list));
    this.set('groups', this.groupsHtml());
    this.live('hp', (el, id) => { const c = g.company(+id); if (c) el.style.width = `${(100 * c.soldiers.reduce((n, s) => n + s.hp / s.maxHp, 0)) / c.rosterSize}%`; });
    this.live('morale', (el, id) => { const c = g.company(+id); if (c) el.style.width = `${c.morale}%`; });

    const s = g.settlement();
    this.set('settlement', this.settlementHtml());
    if (s) {
      this.live('build', (el, i) => el.style.setProperty('--p', String(s.buildings[+i]?.improving ?? s.buildings[+i]?.progress ?? 1)));
      this.live('upgrade', (el) => { el.textContent = s.upgrade === null ? '' : `${Math.floor(s.upgrade * 100)}%`; });
      this.live('town', (el) => { el.style.width = `${(100 * s.hp) / s.maxHp}%`; });
    }
    if (g.world.winner !== null) this.ended = true;
    this.set('goals', this.goalsHtml());
    this.set('script', this.scriptHtml());
    this.set('strips', this.stripHtml());
    this.set('modal', this.modalHtml());
  }

  /** What the match is waiting for, in a slim strip under the top bar: it must not cover what the player is looking at or aiming for. */
  private stripHtml(): string {
    const { g } = this;
    if (g.world.winner !== null || this.modalOpen()) return '';
    const lacking = LEVELS[0].upkeep.stone! - Math.max(0, g.world.players[g.me].net.stone);
    const place = g.view.placement, no = place && whyNotFound(g.world, g.me, place.x, place.y, place.outpost);
    const aim = g.mode === 'normal' ? '' : `<div class="strip aim panel" role="status">${icon(g.mode === 'found' ? (g.builder()?.design.front === 'engineer' ? 'outpost' : 'found') : g.mode)}<b>${tr(
      { march: 'Choose where to march', withdraw: 'Choose where to withdraw to', found: g.builder()?.design.front === 'engineer' ? 'Choose where the outpost will stand' : 'Choose where the village will stand' }[g.mode])}</b>
      ${place?.outpost ? `<span class="cost${g.world.players[g.me].gold < OUTPOST_COST ? ' bad' : ''}">${icon('gold')}${OUTPOST_COST}</span>${lacking > 0 ? `<span class="bad"${tip(tr('An outpost uses stone. You do not have enough, so gold is paid instead.'))}>${tr`Upkeep: ${perMinute({ gold: bill(-lacking) })}`}</span>` : `<span>${tr`Upkeep: ${perMinute(LEVELS[0].upkeep)}`}</span>`}` : ''}${no ? `<span class="bad">${esc(no)}</span>` : ''}
      <button class="btn" data-act="mode:normal">${tr('Cancel')} <span class="key">Esc</span></button></div>`;
    return aim;
  }

  /** One button hung from the top bar: it says that the match is paused, and pressing it goes on. */
  private pausedHtml(): string {
    if (this.g.speed || this.g.world.winner !== null || this.modalOpen()) return '';
    return `<div class="hung" role="status"><button class="btn primary paused" data-act="resume">${icon('play')}${tr('Paused')}<span class="key">· ${tr('Space')}</span><span class="sr">${tr('Resume')}</span></button></div>`;
  }

  private goalsHtml(): string {
    const { script } = this.g.world, list = script?.goals.filter((q) => q.state !== 'hidden') ?? [];
    // A match without a story is won the plain way, and says so.
    if (!script) list.push({ id: '', text: 'Take every Crimson settlement', optional: false, state: this.g.world.winner === null ? 'open' : this.g.world.winner === this.g.me ? 'done' : 'failed' } as (typeof list)[number]);
    // One voice at a time: what to do comes once the first words have been heard.
    if (!list.length || (!this.told && !(this.told = !this.g.words() && (!script || this.g.world.tick > 10)))) return '';
    const places = goalPlaces(this.g.world);
    const goal = (q: { id: string; text: string }) => { const at = places.find((p) => p.id === q.id); return at ? `<button class="goal-go" data-act="goto:${at.x}:${at.y}"${tip(tr('Show it on the map'))}>${esc(tr(q.text))}</button>` : esc(tr(q.text)); };
    const mark = { open: '', done: 'done', failed: 'failed', hidden: '' };
    return `<div class="goals panel"><h2><button data-act="goals" aria-expanded="${this.goalsOpen}"${tip(this.goalsOpen ? tr('Hide the objectives') : tr('Show the objectives'))}>${tr('Objectives')}<i aria-hidden="true">${this.goalsOpen ? '−' : '+'}</i></button></h2>${this.goalsOpen ? `<ul>${list.map((q) => `<li class="${mark[q.state]}"><span class="goal-mark" aria-hidden="true">${q.state === 'done' ? '✓' : q.state === 'failed' ? '✕' : ''}</span><span>${goal(q)}${q.optional ? ` <small>${tr('Optional')}</small>` : ''}${q.state === 'open' ? '' : `<span class="sr"> (${tr(q.state)})</span>`}</span></li>`).join('')}</ul>` : ''}</div>`;
  }

  /** While a level is tried out: what each trigger is doing, and a way to set it off by hand. */
  private scriptHtml(): string {
    const { script, tick } = this.g.world;
    if (!this.hooks.test || !script) return '';
    const rows = script.triggers.map((t, i) => {
      const left = script.queue.filter((q) => q.trigger === t.id).length;
      const now = left ? 'Waiting between actions' : !t.on ? 'Off' : t.times ? `Fired${t.times > 1 ? ` ${t.times} times` : ''}, ${Math.floor((tick - t.last) / TICKS_PER_SECOND / 5) * 5}s ago` : 'Watching';
      return `<li class="${t.on ? '' : 'off'}${t.times ? ' fired' : ''}"><span><b>${esc(t.name || 'Unnamed')}</b><small>${now}</small></span><button data-act="fire:${i}"${tip('Set this trigger off now, whatever its conditions')}>Fire</button></li>`;
    }).join('');
    const facts = [...script.flags.map((x) => `${x}: set`), ...script.counters.map((c) => `${c.name}: ${c.n}`)];
    return `<div class="script-watch panel"><div class="script-head"><button data-act="scriptwatch" aria-expanded="${this.scriptOpen}">${this.scriptOpen ? 'Hide' : 'Show'} triggers</button><button data-act="fog" class="${this.g.view.revealAll ? 'active' : ''}">Whole map</button><button class="btn primary" data-act="testback">Back to the editor</button></div>
      ${this.scriptOpen ? `${rows ? `<ul>${rows}</ul>` : '<p>This level has no triggers.</p>'}${facts.length ? `<p>${facts.map(esc).join(', ')}</p>` : ''}` : ''}</div>`;
  }

  private topHtml(): string {
    const { g } = this, p = g.world.players[g.me], poor = purseless(p.locked);
    const res = poor ? '' : RES.map((k) => {
      const net = k === 'gold' ? Math.round(p.net.gold) : +p.net[k].toFixed(1);
      const t = k === 'gold' ? tr`Gold: ${Math.round(p.production.gold)} earned per minute, ${(net >= 0 ? '+' : '') + net} after upkeep`
        : !p.production[k] && !p.upkeep[k] ? tr`${cap(tr(k))}: none made and none needed yet. A ${tr(BUILDINGS[MAKERS[k]].label)} makes it.`
        : `${tr`${cap(tr(k))}: ${p.production[k]} produced and ${+p.upkeep[k].toFixed(2)} used per minute.`}${tr(' ')}${soldOf(p, k) > 0 ? `${tr`${+soldOf(p, k).toFixed(1)} sold for ${Math.round(soldOf(p, k) * SALE_PRICE)} gold.`}${tr(' ')}` : ''}${net < 0 ? tr`What is missing costs ${bill(net)} gold per minute. A ${tr(BUILDINGS[MAKERS[k]].label)} makes more.` : net > 0 ? tr('Spare capacity for more companies.') : tr('All of it is in use.')}`;
      // Gold is a store, so it shows what is held and what comes in. The rest are rates: only what is spare or short.
      const signed = `${net < 0 ? '−' : '+'}${Math.abs(net)}`, sign = net < 0 ? ' neg' : net > 0 ? ' pos' : '';
      const figures = k === 'gold' ? `<span class="res-value" data-live="res:gold">${Math.floor(p.gold)}</span><span class="res-rate${sign}">(${signed})</span>` : `<span class="res-value${sign}">${net ? signed : 0}</span>`;
      return `<div class="res${k !== 'gold' && !p.production[k] && !p.upkeep[k] ? ' unused' : ''}" data-kind="${k}"${tip(t)}><span class="res-icon">${icon(k)}</span>${figures}</div>`;
    }).join('');
    const speed = ([[0, 'pause', 'Pause (Space)'], [1, 'play', 'Normal speed'], [2, 'fast', 'Double speed'], [4, 'fastest', 'Four times speed']] as const)
      .map(([v, i, t]) => `<button data-act="speed:${v}" class="${g.speed === v ? 'active' : ''}" aria-label="${tr(t)}"${tip(tr(t))}>${icon(i)}</button>`).join('');
    return `${res}${poor ? '' : `<div class="companies-count"${tip(tr`Companies and company limit. Larger settlements and barracks raise it, up to ${MAX_COMPANIES}.`)}>${icon('company')} ${p.companyCount}/${p.companyCap}</div>`}
      <div class="clock" data-live="clock:"></div><div class="speed">${speed}</div>
      <button class="btn" data-act="help" aria-label="${tr('Help')}"${tip(tr('Help (?)'))}>${icon('help')}</button><button class="btn" data-act="gamemenu" aria-label="${tr('Menu')}"${tip(tr('Save, load or leave (M)'))}>${icon('menu')}</button>${this.pausedHtml()}`;
  }

  private selectionHtml(list: Company[]): string {
    if (!list.length) return '';
    // Sending a company home for good is no order for the field, so it stays away from those.
    const lone = list.length === 1 && list[0].kind !== 'militia' && !inCombat(list[0]) && !purseless(this.g.world.players[this.g.me].locked);
    return `<div class="selection panel${list.length === 1 ? ' one' : ''}"><div class="cards">${list.slice(0, 12).map((c) => {
      const tags: string[] = [];
      if (c.state === 'routing') tags.push(`<span class="tag bad">${tr('Routing')}</span>`);
      else if (c.state === 'fighting') tags.push(`<span class="tag">${tr('Fighting')}</span>`);
      else if (c.state === 'withdrawing') tags.push(`<span class="tag">${tr('Withdrawing')}</span>`);
      // A fixed card may cut this line short, so the tooltip says it too.
      const guards = c.kind === 'militia' ? tr`Guards ${tr(this.g.world.settlements.find((q) => q.id === c.homeId)?.name ?? 'home')}. Takes no orders.` : '';
      if (guards) tags.push(`<span class="tag">${esc(guards)}</span>`);
      else if (c.supplied) tags.push(`<span class="tag good">+ ${isRecovering(this.g.world, c) ? (c.mustering ? tr('Mustering') : tr('Reinforcing')) : tr('In supply')}</span>`);
      else if (c.mustering) tags.push(`<span class="tag">${tr('Recruits wait in supply')}</span>`);
      return `<button class="company-card selected ${c.state}" data-act="pick:${c.id}"${tip(tr`${companyName(c.name)}: ${describe(c.design, c.kind)}` + (guards && ` ${guards}`))}>
        <span class="portrait">${icon(c.design.front)}</span><span class="card-name">${esc(companyName(c.name))}</span>
        <span class="meter">${icon('morale')}<span class="bar hp"><i data-live="hp:${c.id}"></i></span></span><span class="meter">${icon('found')}<span class="bar morale"><i data-live="morale:${c.id}"></i></span></span>
        <span class="tags"><span class="tag">${c.soldiers.length}/${c.rosterSize}</span>${list.length <= 4 ? tags.join('') : tags[0]}</span></button>`;
    }).join('')}${list.length > 12 ? `<span class="panel-sub">${tr`+${list.length - 12} more`}</span>` : ''}${lone ? `<button class="btn dismiss" data-act="disband"${tip(tr('Dismiss this company and stop paying its upkeep.'))}>${icon('close')}${tr('Disband')}</button>` : ''}</div></div>`;
  }

  /** The control groups, over the minimap: a number, who leads the first company, how many there are and how hale they are. */
  private groupsHtml(): string {
    const groups = this.g.groupList();
    if (!groups.length || this.g.world.winner !== null) return '';
    return `<div class="groups" role="toolbar" aria-label="${tr('Groups')}">${groups.map(({ n, companies }) => {
      const hale = companies.reduce((a, c) => a + c.soldiers.reduce((h, s) => h + s.hp / s.maxHp, 0) / c.rosterSize, 0) / companies.length;
      const on = companies.every((c) => this.g.selected.has(c.id));
      return `<button class="group-tab${on ? ' on' : ''}" data-act="group:${n}" aria-pressed="${on}"${tip(tr`Group ${n}. Press ${n} to select it, twice to go there.`)}>
        <b>${n}</b>${icon(companies[0].design.front)}${companies.length > 1 ? `<small>×${companies.length}</small>` : ''}<span class="bar"><i style="width:${Math.round(hale * 100)}%"></i></span></button>`;
    }).join('')}</div>`;
  }

  private commandsHtml(list: Company[]): string {
    if (!list.some((c) => c.kind !== 'militia')) return '';
    const { g } = this;
    /** `able`: how many of those selected can do it, shown when that is only some of them. */
    const cmd = (act: string, ic: string, label: string, key: string, t: string, active = false, off = false, able = list.length) =>
      `<button class="cmd${active ? ' active' : ''}" data-act="${act}"${tip(`${tr(t)}${able && able < list.length ? ` ${tr`Only ${able} of the ${list.length} companies can do this now.`}` : ''}`)}${off ? ' disabled' : ''}>${icon(ic)}<span class="cmd-label">${tr(label)}${able && able < list.length ? ` <small>${able}/${list.length}</small>` : ''}</span><span class="key">${key}</span></button>`;
    // In a fight the only way is out: withdraw in order, or break and run.
    const fighting = list.filter(inCombat).length, free = list.length - fighting, busy = fighting > 0, all = !free, army = list.some((c) => c.kind === 'army');
    const same = list.every((c) => c.formation === list[0].formation) ? list[0].formation : null;
    const ranks: Formation[] = ['line', 'column', 'wedge', 'shield'];
    return `<div class="commands panel">
      ${cmd('mode:march', 'march', 'March', 'E', all ? LOCKED : 'March and engage anything met on the way. Right-click does the same.', g.mode === 'march', all, free)}
      ${cmd('mode:withdraw', 'withdraw', 'Withdraw', 'R', 'Break off and go without fighting. Takes extra damage while leaving.', g.mode === 'withdraw')}
      ${cmd('hold', 'hold', 'Hold', 'X', all ? LOCKED : 'Stop and defend this ground.', false, all, free)}
      ${g.builder()?.design.front === 'engineer' ? cmd('mode:found', 'outpost', 'Outpost', 'F', tr`Choose a place for an outpost. It costs ${OUTPOST_COST} gold, then ${LEVELS[0].upkeep.stone!} stone as upkeep.`, g.mode === 'found')
        : g.builder() ? cmd('mode:found', 'found', 'Found', 'F', 'Choose a place for a new village.', g.mode === 'found') : ''}
      ${busy || army ? cmd('rout', 'rout', 'Rout', 'T', busy ? 'Break ranks and run for the nearest settlement. Faster than withdrawing, but they take no orders until they rally.' : 'Only companies in combat can rout', false, !busy, fighting) : ''}
      ${army ? ranks.map((f) => { const name = tr(FORMATIONS[f].label); return `<button class="cmd ranks${same === f ? ' active' : ''}" data-act="formation:${f}" aria-label="${name}" aria-pressed="${same === f}"${tip(all ? tr`${name}. ${tr(LOCKED)}` : tr`${name}: ${tr(FORMATIONS[f].blurb)}`)}${all ? ' disabled' : ''}>${icon(`formation:${f}`)}</button>`; }).join('') : ''}</div>`;
  }

  private settlementHtml(): string {
    const { g, hooks } = this, s = g.settlement();
    if (!s) return '';
    const { locked } = g.world.players[g.me];
    const L = LEVELS[s.level];
    if (purseless(locked)) return `<div class="settlement-panel panel"><div class="ledger-head">${icon('company')}<div class="panel-title">${esc(tr(s.name))}</div><div class="panel-sub">${this.garrisonText(s)}${tr(' ')}${tr('Companies near it heal and refill their ranks.')}</div></div><div class="bar hp"><i data-live="town:"></i></div></div>`;
    if (s.level === 0) return this.outpostHtml(s);
    const page = this.open?.town === s.id ? s.buildings.find((b) => b.type === this.open!.type) : undefined;
    const slots = Array.from({ length: L.slots }, (_, i) => {
      const b = s.buildings[i];
      if (!b) return `<button class="slot empty" data-act="tab:build" aria-label="${tr('Room for a building')}"${tip(tr('Room for a building. Choose one under Build.'))}></button>`;
      const d = BUILDINGS[b.type];
      const more = b.improved && b.improving === undefined ? `${tr(IMPROVEMENTS[b.type][b.improved].label)}: ${this.does(b.type, b.improved)}${tr(' ')}` : '';
      return `<button class="slot${b.progress < 1 || b.improving !== undefined ? ' building' : ''}${page === b ? ' active' : ''}" aria-pressed="${page === b}" data-act="slot:${b.type}" data-live="build:${i}"${tip(tr`${tr(d.label)}. ${tr(d.blurb)} ${more}Click to upgrade or demolish.`)} aria-label="${tr(d.label)}">${icon(b.type)}${b.improved ? `<span class="way">${icon(`path:${b.improved}`)}</span>` : ''}</button>`;
    }).join('');
    const lacks = (cost: number) => (g.world.players[g.me].gold < cost ? ' bad' : '');
    const free = s.buildings.length < L.slots;
    const builds = !free ? `<div class="panel-sub">${tr('Every slot is in use. Grow the settlement or demolish a building to make room.')}</div>` : `<div class="build-list">${(Object.keys(BUILDINGS) as BuildingType[]).filter((b) => !s.buildings.some((x) => x.type === b)).sort((a, b) => Number(locked.buildings.includes(a)) - Number(locked.buildings.includes(b))).map((b) => {
      const shut = locked.buildings.includes(b), no = shut ? hooks.earned('buildings', b) : whyNotBuild(g.world, s, b), d = BUILDINGS[b];
      return `<button class="build${shut ? ' unearned' : ''}" data-act="build:${b}"${no ? ' disabled' : ''}${tip(no ?? tr`Upkeep: ${perMinute(d.upkeep)}. Takes ${d.seconds}s.`)}>${icon(b)}${shut ? `<span class="lock" aria-hidden="true">${LOCK}</span>` : ''}<span class="build-name">${tr(d.label)}</span><span class="build-blurb">${shut ? esc(no!) : tr(d.blurb)}</span><span class="cost${lacks(d.cost)}">${icon('gold')}${d.cost}</span></button>`;
    }).join('')}</div>`;
    // Designs with soldiers not unlocked yet are left out until they are.
    const recruits = g.book.designs.map((d, i) => {
      if (lockedIn(locked, d)) return '';
      const no = whyNotRecruit(g.world, s, d);
      return `<button class="build" data-act="recruit:${i}"${no ? ' disabled' : ''}${tip(no ?? tr`${describe(d, 'army')}. Upkeep: ${perMinute(designUpkeep(d))}. The captain appears at once; the rest join over ${designSeconds(d)}s in supply.`)}>${faces(d)}<span class="build-name">${esc(tr(d.name))}</span><span class="build-blurb">${describe(d, 'army')}</span>${no ? `<span class="need">${esc(needing(d, no, s))}</span>` : ''}<span class="cost${lacks(designCost(d))}">${icon('gold')}${designCost(d)}</span></button>`;
    }).join('');
    const party = (what: Party, unit: SoldierType, name: string, does: string, more: string, cost: number) => {
      if (locked.units.includes(unit)) return '';
      const no = whyNotRecruit(g.world, s, what);
      return `<button class="build" data-act="${what}"${no ? ' disabled' : ''}${tip(no ?? tr(more))}>${icon(unit)}<span class="build-name">${tr(name)}</span><span class="build-blurb">${tr(does)}</span>${no ? `<span class="need">${esc(no)}</span>` : ''}<span class="cost${lacks(cost)}">${icon('gold')}${cost}</span></button>`;
    };
    const up = whyNotUpgrade(g.world, s);
    const upgrade = s.level === 3 ? '' : s.upgrade !== null
      ? `<button class="btn" disabled>${icon('upgrade')} ${tr`Growing to ${tr(LEVELS[(s.level + 1) as 2 | 3].label)}`} <span data-live="upgrade:"></span></button>`
      : `<button class="btn primary" data-act="upgrade"${up ? ' disabled' : ''}${tip(`${up ? `${up}. ` : ''}${growth(s.level as 1 | 2)}`)}>${icon('upgrade')} ${tr`Grow to ${tr(LEVELS[(s.level + 1) as 2 | 3].label)}`} <span class="cost${lacks(L.upgradeCost)}">${icon('gold')}${L.upgradeCost}</span>${lacks(L.upgradeCost) ? ` <small class="lacking">${tr`${Math.ceil(L.upgradeCost - g.world.players[g.me].gold)} more needed`}</small>` : ''}</button>`;
    const tab = (id: 'build' | 'muster', ic: string, label: string) =>
      `<button class="tab${this.tab === id && !page ? ' active' : ''}" role="tab" aria-selected="${this.tab === id && !page}" data-act="tab:${id}">${icon(ic)}${tr(label)}</button>`;
    const muster = `<div class="build-list">${recruits}
      ${party('engineers', 'engineer', 'Engineers', 'Build outposts.', 'Three engineers who build outposts in the field. They stay to build more.', ENGINEER_COST)}
      ${party('settlers', 'settler', 'Settlers', 'Found a new village.', 'Four settlers who can found a new village.', SETTLER_COST)}</div>
      <button class="btn foot" data-act="design">${icon('company')} ${tr('Design companies')} <span class="key">B</span></button>`;
    return `<div class="settlement-panel panel"><div class="ledger-head">${icon('company')}<div class="panel-title">${esc(tr(s.name))}</div><div class="panel-sub">${tr`${tr(L.label)}.`}${tr(' ')}${s.raided ? `<b>${tr`Raided: no supply until ${SUPPLY_BACK_AT * 100}% repaired.`}</b>${tr(' ')}` : ''}${this.garrisonText(s)}</div><button class="rally" data-act="rallyhelp" aria-label="${tr('Rally point')}"${tip(tr('Rally point: right-click the map while this panel is open, and new companies go there.'))}>${icon('found')}</button></div>
      <div class="bar hp"><i data-live="town:"></i></div><div class="slots"><span>${tr`${s.buildings.length} of ${L.slots} built`}</span>${slots}</div>${upgrade}
      <div class="tabs" role="tablist">${tab('build', 'hammer', 'Build')}${tab('muster', 'company', 'Muster')}</div>
      ${page ? this.buildingHtml(s, page.type) : this.tab === 'build' ? builds : muster}</div>`;
  }

  /** What improving a building does. Elites not unlocked yet are not named. */
  private does(b: BuildingType, i: Improvement): string {
    const { locked } = this.g.world.players[this.g.me], elites = i === 'elite' ? elitesOf(b).filter((t) => !locked.units.includes(t)) : [];
    return elites.length ? tr`Allows ${listed(elites.map((t) => tr(PLURAL[t]!)))} here.` : tr(IMPROVEMENTS[b][i].blurb);
  }

  /** One building: the three paths it can take, or the one it took, and pulling it down. */
  private buildingHtml(s: Settlement, type: BuildingType): string {
    const { g, hooks } = this, { locked, gold } = g.world.players[g.me], index = s.buildings.findIndex((b) => b.type === type), b = s.buildings[index], d = BUILDINGS[type];
    // A building takes one path for good, so once it has, the others are not worth showing.
    const cards = IMPROVEMENTS_ORDER.filter((i) => !b.improved || b.improved === i).map((i) => {
      const way = IMPROVEMENTS[type][i], cost = improvementCost(type, i), mine = b.improved === i, shut = !mine && improvementLocked(locked, type, i);
      // The nearest place that opens it, if one can be seen yet.
      const places = shut ? openedBy(type).map((t) => hooks.earned('units', t)) : [], no = mine ? null : shut ? places.find((p) => p !== tr('Unlocked later in the campaign')) ?? places[0] : whyNotImprove(g.world, s, index, i);
      const state = mine ? (b.improving !== undefined ? tr('Under way') : tr('Done')) : '';
      return `<button class="build way-${i}${shut ? ' unearned' : ''}${mine ? ' chosen' : ''}" data-act="improve:${i}"${no || mine ? ' disabled' : ''}${tip(no ?? (mine ? this.does(type, i) : tr`Takes ${IMPROVING[i].seconds}s. A building follows one path for good.`))}>${icon(i === 'elite' ? `elite:${type}` : `path:${i}`)}${shut ? `<span class="lock" aria-hidden="true">${LOCK}</span>` : ''}<span class="build-name">${tr(way.label)}</span><span class="build-blurb">${shut ? esc(no!) : this.does(type, i)}</span>${mine ? `<span class="cost">${state}</span>` : `<span class="cost${gold < cost ? ' bad' : ''}">${icon('gold')}${cost}</span>`}</button>`;
    }).join('');
    return `<div class="build-list"><div class="page-head"${tip(tr(d.blurb))}>${icon(type)}<span class="build-name">${tr(d.label)}</span><span class="build-blurb">${tr`Upkeep: ${perMinute(d.upkeep)}.`}</span></div>
      ${b.progress < 1 ? `<div class="panel-sub">${tr('It can be upgraded once it is built.')}</div>` : ''}${cards}</div>
      <button class="btn quiet" data-act="demolish:${index}"${tip(tr('Returns part of its price and frees the slot.'))}>${icon('close')} ${tr`Demolish ${tr(d.label)}`}</button>`;
  }

  /** An outpost builds and musters nothing. It only needs to say how it fares, and to be given up. */
  private outpostHtml(s: Settlement): string {
    const short = this.g.world.players[this.g.me].net.stone < 0;
    const state = s.upgrade !== null ? `${tr('Under construction.')} ${tr('Engineers must stay beside it until it stands.')}`
      : `${s.raided ? `<b>${tr`Raided: no supply until ${SUPPLY_BACK_AT * 100}% repaired.`}</b>${tr(' ')}` : ''}${this.garrisonText(s)}${tr(' ')}${tr('Supplies companies near it.')}`;
    return `<div class="settlement-panel panel"><div class="ledger-head">${icon('outpost')}<div class="panel-title">${esc(tr(s.name))}</div><div class="panel-sub">${tr`${tr(LEVELS[0].label)}.`}${tr(' ')}${state}</div></div>
      <div class="bar hp"><i data-live="town:"></i></div><div class="panel-sub${short ? ' bad' : ''}">${tr`Upkeep: ${perMinute(LEVELS[0].upkeep)}.`}${short ? ` ${tr`No stone left: it costs ${bill(Math.max(this.g.world.players[this.g.me].net.stone, -LEVELS[0].upkeep.stone!))} gold per minute.`}` : ''}</div>
      <button class="btn quiet" data-act="abandon"${tip(tr('Pull it down and stop paying its upkeep.'))}>${icon('close')} ${tr('Abandon outpost')}</button></div>`;
  }

  private garrisonText(s: Settlement): string {
    if (s.militiaId !== null) return tr('Militia are out defending.');
    const n = Math.round(s.garrison), full = militiaSize(s);
    return n >= full ? tr`${full} militia inside.` : tr`${n} of ${full} militia inside.`;
  }

  private modalHtml(): string {
    const { g } = this;
    if (this.designer) return this.designer.html();
    if (this.menu) return `<div class="modal-back"><div class="designer game-menu panel" role="dialog" aria-label="${tr('Game menu')}"><div class="panel-title">${icon('seal')}${tr('Game menu')}</div>
      <div class="menu-body">${this.hooks.test ? `<p>${tr('You are trying out a level. Nothing is saved.')}</p>` : this.desk.html()}<div class="prefs">${g.world.script && !g.world.script.rival ? '' : difficultyPicker(g.difficulty)}${volumeDials()}${scrollPicker(g.scrollMode)}${languagePicker()}</div></div>
      <div class="designer-row"><button class="btn primary" data-act="close">${tr('Back to the field')} <span class="key">Esc</span></button>${this.hooks.test ? `<button class="btn" data-act="testback">${tr('Back to the editor')}</button>` : ''}${this.hooks.battle ? `<button class="btn" data-act="retreat">${tr('Give up this battle')}</button>` : ''}<button class="btn" data-act="menu">${this.hooks.test ? tr('Leave to the title screen') : tr('Save and leave to the title screen')}</button></div></div></div>`;
    if (this.help) return `<div class="modal-back"><div class="designer guide-page panel" role="dialog" aria-label="${tr('Help')}"><div class="panel-title">${icon('compass')}${tr('How to play')}</div>${guide()}<div class="page-foot"><button class="btn primary" data-act="close">${tr('Back to the field')} <span class="key">Esc</span></button></div></div></div>`;
    if (this.ended) {
      const won = g.world.winner === g.me, battle = this.hooks.battle, { script } = g.world, title = script && esc(tr(script.title)), place = battle && esc(tr(battle.place));
      return `<div class="modal-back"><div class="banner-end panel ${won ? 'win' : 'lose'}" role="dialog"><div class="panel-title">${won ? icon('crown') : icon('defeat')}${won ? tr('Victory') : tr('Defeat')}</div>
        <div class="panel-sub">${battle ? (won ? tr`${place!} is yours.` : tr`${place!} remains out of your hands. You can march on it again.`) : title ? (won ? tr`${title} is won.` : tr`${title} is lost.`) : won ? tr('Every Crimson settlement has fallen.') : tr('Your last settlement has fallen.')}</div>
        ${won && battle?.unlocks.length ? `<section class="spoils panel"><h3>${tr('Unlocked')}</h3><ul class="wm-gain">${battle.unlocks.map((u) => `<li>${icon(u.icon)}<span>${esc(u.name)}</span></li>`).join('')}</ul></section>` : ''}
        <div class="designer-row">${battle ? `<button class="btn primary" data-act="leave">${tr('To the world map')}</button>` : this.hooks.test ? `<button class="btn primary" data-act="restart">${tr('Play again')}</button><button class="btn" data-act="testback">${tr('Back to the editor')}</button>`
          : won ? `<button class="btn primary" data-act="another">${tr('New map')}</button><button class="btn" data-act="restart">${tr('Same map again')}</button><button class="btn" data-act="menu">${tr('Title screen')}</button>`
          : `<button class="btn primary" data-act="restart">${tr('Try this map again')}</button><button class="btn" data-act="another">${tr('New map')}</button><button class="btn" data-act="menu">${tr('Title screen')}</button>`}</div></div></div>`;
    }
    return '';
  }

  toggleDesigner(): void {
    if (this.designer) { this.designer.dispose(); this.designer = null; }
    else if (!this.ended) this.designer = new Designer(this.g.book, this.g, this.root, () => this.set('modal', this.modalHtml()), (t, tone) => this.alert(t, tone),
      (t) => this.g.world.players[this.g.me].locked.units.includes(t));
    this.refresh();
  }
  modalOpen(): boolean { return !!this.designer || this.help || !!this.menu || this.ended; }
  /** Move on to the next line. False if nobody is speaking. */
  heard(): boolean { if (!this.g.words()) return false; this.g.heard(); this.talk.update(0, this.g.words(), false); return true; }
  /** The match waits while the help is open, as it does behind the designer and the menu. */
  toggleHelp(): void {
    if (this.help) { this.closeModal(); return; }
    this.help = true; this.helpSpeed = this.g.speed; this.g.setSpeed(0);
    this.refresh();
  }
  private helpSpeed: Speed = 1;

  /** The match waits while the game menu is open. */
  toggleMenu(): void {
    if (this.menu) { this.closeModal(); return; }
    if (this.ended) return;
    if (this.designer || this.help) this.closeModal();
    this.desk.reopen();
    this.menu = { speed: this.g.speed };
    this.g.setSpeed(0);
    this.refresh();
  }
  quickSave(): void { if (this.hooks.test) this.alert(tr('Nothing is saved while trying out a level'), ''); else if (!this.ended) this.desk.saveTo('quick'); }
  closeModal(): boolean {
    if (this.designer?.escape()) return true;
    const open = !!this.designer || this.help || !!this.menu;
    if (this.menu && !this.g.speed) this.g.setSpeed(this.menu.speed);
    if (this.help && !this.g.speed) this.g.setSpeed(this.helpSpeed);
    this.menu = null;
    this.designer?.dispose();
    this.designer = null; this.help = false;
    if (open) this.refresh();
    return open;
  }

  private armed: { key: string; t: number } | null = null;
  /** Destructive buttons need a second click within two seconds. */
  private confirm(key: string, msg: string): boolean {
    const now = performance.now();
    if (this.armed?.key === key && now - this.armed.t < 2000) { this.armed = null; return true; }
    this.armed = { key, t: now };
    this.alert(msg, '');
    return false;
  }

  private click(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    const { g } = this, [act, a, b] = el.dataset.act!.split(':');
    const s = g.settlement(), ids = [...g.selected];
    if (this.desk.act(act, a)) return;
    switch (act) {
      case 'speed': g.setSpeed(+a as Speed); break;
      case 'resume': if (!g.speed) g.togglePause(); break;
      case 'rout': g.command({ type: 'rout', companyIds: ids }); break;
      case 'help': this.toggleHelp(); break;
      case 'rallyhelp': this.alert(tr('Right-click the map to set a rally point.'), ''); break;
      case 'gamemenu': this.toggleMenu(); break;
      case 'leave': this.hooks.battle?.leave(); return;
      case 'heard': this.heard(); break;
      case 'difficulty': g.setDifficulty(a as Difficulty); this.hooks.difficulty(a as Difficulty); break;
      case 'language': choose(a); this.desk.reopen(); break;
      case 'testback': this.hooks.test?.back(); return;
      case 'goals': this.goalsOpen = !this.goalsOpen; break;
      case 'scriptwatch': this.scriptOpen = !this.scriptOpen; break;
      case 'fog': g.view.revealAll = !g.view.revealAll; break;
      case 'fire': { const t = g.world.script?.triggers[+a]; if (t && this.hooks.test && g.world.winner === null) { fire(g.world, t); this.events(g.world.events.splice(0)); } break; }
      case 'retreat': if (this.confirm('retreat', tr('Click again to give up this battle and return to the world map'))) { this.hooks.battle?.leave(); return; } break;
      case 'menu': this.hooks.menu(); return;
      case 'restart': this.hooks.restart(); return;
      case 'another': this.hooks.another(); return;
      case 'pick': { const c = g.company(+a); if (c) { g.selectCompanies([c.id], e.shiftKey); if (!e.shiftKey) g.centerOn(c.x, c.y); } break; }
      case 'mode': g.setMode(g.mode === a ? 'normal' : (a as 'march')); break;
      case 'hold': g.command({ type: 'order', companyIds: ids, order: { type: 'hold' } }); break;
      case 'formation': g.command({ type: 'formation', companyIds: ids, formation: a as Formation }); break;
      case 'disband': if (this.confirm(`disband${ids[0]}`, tr('Click again to disband this company'))) g.command({ type: 'disband', companyId: ids[0] }); break;
      case 'build': if (s) g.command({ type: 'build', settlementId: s.id, building: a as BuildingType }); break;
      case 'demolish': if (s && this.confirm(`demolish${s.id}:${a}`, tr('Click again to demolish'))) { g.command({ type: 'demolish', settlementId: s.id, index: +a }); this.open = null; } break;
      case 'slot': if (s) this.open = this.open?.town === s.id && this.open.type === a ? null : { town: s.id, type: a as BuildingType }; break;
      case 'improve': if (s && this.open) g.command({ type: 'improve', settlementId: s.id, index: s.buildings.findIndex((b) => b.type === this.open!.type), to: a as Improvement }); break;
      case 'scroll': g.setScrollMode(a as 'auto'); break;
      case 'tab': this.tab = a as 'build' | 'muster'; this.open = null; break;
      case 'upgrade': if (s) g.command({ type: 'upgrade', settlementId: s.id }); break;
      case 'recruit': if (s) g.command({ type: 'recruit', settlementId: s.id, design: g.book.designs[+a] }); break;
      case 'settlers': case 'engineers': if (s) g.command({ type: act, settlementId: s.id }); break;
      case 'abandon': if (s && this.confirm(`abandon${s.id}`, tr('Click again to abandon this outpost'))) g.command({ type: 'abandon', settlementId: s.id }); break;
      case 'design': this.toggleDesigner(); break;
      case 'muster': this.designer?.act(a, b ?? ''); break;
      case 'close': this.closeModal(); break;
      case 'goto': g.centerOn(+a, +b); break;
      case 'group': g.group(+a, 'pick'); break;
    }
    this.refresh();
  }

  private bindMinimap(opt: { signal: AbortSignal }): void {
    const at = (e: PointerEvent) => {
      const r = this.minimap.getBoundingClientRect(), { w, h } = this.g.world.map;
      return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
    };
    this.minimap.addEventListener('pointerdown', (e) => {
      const p = at(e);
      if (e.button === 2) { const s = this.g.world.settlements.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 2.5 && this.g.world.players[this.g.me].explored[Math.floor(q.y) * this.g.world.map.w + Math.floor(q.x)]); this.g.orderAt(p.x, p.y, s ?? null); return; }
      this.minimap.setPointerCapture(e.pointerId);
      this.g.centerOn(p.x, p.y);
    }, opt);
    this.minimap.addEventListener('pointermove', (e) => { if (e.buttons & 1) { const p = at(e); this.g.centerOn(p.x, p.y); } }, opt);
  }

  /** Repeats of the same message inside a few seconds are dropped. */
  alert(text: string, tone: 'good' | 'bad' | '', at?: { x: number; y: number }, repeat = false): void {
    const now = performance.now();
    if (!repeat && now - (this.lastAlert.get(text) ?? -1e9) < 4000) return;
    this.lastAlert.set(text, now);
    const el = document.createElement(at ? 'button' : 'div');
    el.className = `alert ${tone}`;
    el.textContent = text;
    if (at) el.dataset.act = `goto:${at.x}:${at.y}`;
    this.alertsEl.append(el);
    while (this.alertsEl.children.length > 5) this.alertsEl.firstElementChild!.remove();
    setTimeout(() => el.remove(), 6500);
  }

  private events(list: GameEvent[]): void {
    const { g } = this, me = g.me;
    // An outpost may be gone again before its news is read.
    const at = (id: number) => g.world.settlements.find((s) => s.id === id) ?? { name: 'Outpost', owner: null, level: 0 as const }, town = (id: number) => tr(at(id).name);
    const who = (id: number) => { const c = g.company(id); return c ? companyName(c.name) : tr('A company'); };
    for (const e of list) switch (e.type) {
      case 'rout': if (e.owner === me) this.alert(tr`${who(e.companyId)} routing!`, 'bad', e); break;
      case 'rally': if (e.owner === me) this.alert(tr`${who(e.companyId)} rallied`, 'good', e); break;
      case 'companyLost': if (e.owner === me) this.alert(tr`${companyName(e.name)} destroyed`, 'bad', e); break;
      case 'companyMustered': if (e.owner === me) this.alert(tr`${who(e.companyId)} mustered. Soldiers are joining.`, 'good', e); break;
      case 'companyReady': if (e.owner === me) this.alert(tr`${who(e.companyId)} ready`, 'good', e); break;
      case 'settlementHit': if (at(e.settlementId).owner === me) this.alert(tr`${town(e.settlementId)} is under attack. Its supply is cut.`, 'bad', e); break;
      case 'settlementCaptured':
        if (e.to === me) this.alert(tr`${town(e.settlementId)} is yours`, 'good', e);
        else if (e.from === me) this.alert(tr`${town(e.settlementId)} has fallen`, 'bad', e);
        break;
      case 'supplyRestored': if (e.owner === me) this.alert(tr`${town(e.settlementId)} is repaired and supplies again`, 'good', e); break;
      case 'settlementFounded': if (e.owner === me) this.alert(tr`${town(e.settlementId)} founded`, 'good', e); break;
      case 'outpostBegun': if (e.owner === me) this.alert(tr`Building ${town(e.settlementId)}`, '', e); break;
      case 'outpostBuilt': if (e.owner === me) this.alert(tr`${town(e.settlementId)} stands, and supplies companies near it`, 'good', e); break;
      case 'outpostGone':
        if (e.owner === me) this.alert(e.by === null ? tr`${tr(e.name)} abandoned` : tr`${tr(e.name)} destroyed`, e.by === null ? '' : 'bad', e);
        else if (e.by === me) this.alert(tr`${tr(e.name)} destroyed`, 'good', e);
        break;
      case 'settlementUpgraded': if (e.owner === me) this.alert(tr`${town(e.settlementId)} is now a ${tr(LEVELS[at(e.settlementId).level].label).toLowerCase()}`, 'good', e); break;
      case 'buildingDone': if (e.owner === me) this.alert(tr`${tr(e.improved ? IMPROVEMENTS[e.building][e.improved].label : BUILDINGS[e.building].label)} finished in ${town(e.settlementId)}`, 'good', e); break;
      case 'siteClaimed': if (e.owner === me) this.alert(tr`${cap(tr(g.world.sites.find((s) => s.id === e.siteId)!.kind))} site claimed`, 'good', e); break;
      case 'look': g.centerOn(e.at.x, e.at.y); break;
      case 'goal': this.alert(tr`${{ open: tr('New objective'), done: tr('Objective done'), failed: tr('Objective failed') }[e.state]}: ${tr(e.text)}`, e.state === 'failed' ? 'bad' : 'good', undefined, true); break;
      case 'unlock': if (e.side === me) { const name = tr(e.kind === 'units' ? UNITS[e.item as SoldierType].label : BUILDINGS[e.item as BuildingType].label); this.alert(e.open ? tr`${name} unlocked` : e.kind === 'units' ? tr`${name} can no longer be mustered` : tr`${name} can no longer be built`, e.open ? 'good' : 'bad', undefined, true); } break;
      case 'bounty': if (e.owner === me) this.alert(tr`Lair cleared: ${e.gold} gold`, 'good', e); break;
    }
  }
}

