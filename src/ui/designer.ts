import { listed, tr } from '../i18n';
import { PLURAL } from './describe';
import { esc } from './text';
import { type DesignBook, place, type SupportSlot, type Target } from '../game/designs';
import type { Game, Speed } from '../game/game';
import { icon } from '../render/icons';
import { whyNotRecruit } from '../sim/commands';
import { BUILDINGS, COMPANY_TYPES, LEADERS, canLead, eliteFor, FRONT_COUNT, FRONT_TYPES, SUPPORT_TYPES, UNITS, designCost, designMasters, designRequires, IMPROVEMENTS, designSeconds, designUpkeep, mounted, rosterOf, type UnitClass } from '../sim/data';
import type { CompanyDesign, Rates, Settlement, SoldierType } from '../sim/types';
import { hasBuilding, isImproved, slotOffset } from '../sim/world';

interface Drag { type: SoldierType; from: SupportSlot | null; x: number; y: number; moved: boolean; over: Target | null; ghost: HTMLElement | null }

const MAX_DESIGNS = 10;
const CLASS_NAMES: Record<UnitClass, string> = { infantry: 'Footmen', spear: 'Spearmen', heavy: 'Shieldbearers', cavalry: 'Lancers', ranged: 'Archers', caster: 'Mages', beast: 'Beasts' };
/** What a soldier does that its numbers do not show. */
const TRICK: Partial<Record<SoldierType, string>> = { priest: 'Heals the company', assassin: 'Kills the weakest' };

const isFront = (t: SoldierType) => UNITS[t].role === 'front';
const same = (a: CompanyDesign, b: CompanyDesign) => a.name === b.name && a.front === b.front && a.support[0] === b.support[0] && a.support[1] === b.support[1];

const damage = (t: SoldierType) => UNITS[t].atk / UNITS[t].cooldown;
const toughness = (t: SoldierType) => UNITS[t].hp * (1 + UNITS[t].armor / 10);
const ratings = (d: CompanyDesign) => {
  const r = rosterOf(d);
  return { attack: r.reduce((n, t) => n + damage(t), 0), endurance: r.reduce((n, t) => n + toughness(t), 0), speed: Math.min(...r.map((t) => UNITS[t].speed)) };
};
/** Best value any legal company reaches, so full bars mean "as good as it gets". */
const BEST = (() => {
  const best = { attack: 0, endurance: 0, speed: 0 }, sup = [null, ...COMPANY_TYPES];
  for (const front of LEADERS) for (const a of sup) for (const b of sup) {
    const r = ratings({ name: '', front, support: [a, b] });
    for (const k of ['attack', 'endurance', 'speed'] as const) best[k] = Math.max(best[k], r[k]);
  }
  return best;
})();

function strengths(d: CompanyDesign): { good: string[]; bad: string[] } {
  const good = new Set<string>(), bad: string[] = [];
  for (const t of [d.front, ...d.support]) if (t) for (const [c, v] of Object.entries(UNITS[t].bonus)) if (v! >= 1.25 && c !== 'beast') good.add(tr(CLASS_NAMES[c as UnitClass]));
  // An elite shares its base form's strengths, so naming one of them is enough.
  for (const t of COMPANY_TYPES) if (!UNITS[t].eliteOf && (UNITS[t].bonus[UNITS[d.front].cls] ?? 1) >= 1.25) bad.push(tr(PLURAL[t]!));
  return { good: [...good], bad };
}

/**
 * The muster table: drag units from the left onto a formation. Changes save as they are made,
 * with undo. The match pauses while it is open. Without a match, on the world map, it only designs.
 */
export class Designer {
  private index = 0;
  private draft: CompanyDesign;
  private undo: { index: number; design: CompanyDesign }[] = [];
  private next: SupportSlot = 0;
  /** The player clicked that post, so the next soldier clicked goes there, even one that usually stands in front. */
  private picked = false;
  private drag: Drag | null = null;
  private suppressClick = false;
  /** Delete was clicked once and is waiting for a second click. */
  private armed = false;
  private resume: Speed;
  private abort = new AbortController();

  constructor(private book: DesignBook, private g: Game | null, private root: HTMLElement, private changed: () => void, private notify: (text: string, tone: 'good' | 'bad' | '') => void,
    /** Soldiers not unlocked yet. They are left out, and so are the designs that use them: those return once everything in them is unlocked. */
    private locked: (t: SoldierType) => boolean) {
    const front = this.recruits();
    // Every design may be waiting for something. Then start one that can be used now.
    if (front && !this.usable().length) book.storeDesign({ name: 'Levy', front, support: [null, null] }, null);
    this.index = this.usable()[0] ?? 0;
    this.draft = structuredClone(book.designs[this.index]);
    this.aim();
    this.resume = g?.speed ?? 0;
    g?.setSpeed(0);
    const opt = { signal: this.abort.signal };
    root.addEventListener('pointerdown', (e) => this.down(e), opt);
    addEventListener('pointermove', (e) => this.move(e), opt);
    addEventListener('pointerup', (e) => this.up(e), opt);
    addEventListener('pointercancel', () => this.cancelDrag(), opt);
    addEventListener('blur', () => this.cancelDrag(), opt);
    root.addEventListener('click', (e) => { if (this.suppressClick) { e.stopPropagation(); e.preventDefault(); } }, { ...opt, capture: true });
    root.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      // While Chinese is being typed in letters there is no name yet, and drawing the field again would break it off.
      if (t.dataset.field === 'name' && !(e as InputEvent).isComposing) { this.draft.name = t.value; this.store(); }
    }, opt);
    root.addEventListener('compositionend', (e) => {
      const t = e.target as HTMLInputElement;
      if (t.dataset.field === 'name') { this.draft.name = t.value; this.store(); }
    }, opt);
    root.addEventListener('keydown', (e) => {
      const post = (e.target as HTMLElement).closest?.<HTMLElement>('[data-post]');
      if ((e.key === 'Delete' || e.key === 'Backspace') && post?.dataset.post?.startsWith('s')) { e.preventDefault(); this.change(place(this.draft, 'archer', { kind: 'out' }, +post.dataset.post[1] as SupportSlot)); }
    }, opt);
  }

  dispose(): void {
    this.cancelDrag();
    this.abort.abort();
    if (this.g?.speed === 0) this.g.setSpeed(this.resume);
  }

  /** True if Escape was used up by cancelling a drag. */
  escape(): boolean {
    const had = !!this.drag?.moved;
    this.cancelDrag();
    return had;
  }

  private open(i: number): void {
    this.index = i;
    this.draft = structuredClone(this.book.designs[i]);
    this.aim();
  }
  /** The first soldier that can stand in front, if there is one yet. */
  private recruits(): SoldierType | undefined { return FRONT_TYPES.find((t) => !this.locked(t)); }
  /** Where in the book the designs are that use nothing locked. */
  private usable(): number[] { return this.book.designs.flatMap((d, i) => ([d.front, ...d.support].some((t) => t && this.locked(t)) ? [] : [i])); }
  /** Point the next clicked support unit at the first empty post. */
  private aim(): void { this.next = this.draft.support[0] === null ? 0 : this.draft.support[1] === null ? 1 : this.next; }
  private store(): void { this.book.storeDesign({ ...structuredClone(this.draft), name: this.draft.name.trim() || 'Company' }, this.index); }

  private change(d: CompanyDesign | null): void {
    if (!d || same(d, this.draft)) return;
    this.undo.push({ index: this.index, design: structuredClone(this.draft) });
    if (this.undo.length > 40) this.undo.shift();
    this.draft = d;
    this.aim();
    this.store();
    this.changed();
  }

  /** Handles `muster:*` buttons. */
  act(action: string, arg: string): void {
    if (!this.recruits()) return;
    const { book, g } = this, { armed, picked } = this;
    this.armed = this.picked = false;
    switch (action) {
      case 'unit': {
        const t = arg as SoldierType;
        if (isFront(t) && !picked) { this.change(place(this.draft, t, { kind: 'front' })); break; }
        const slot = this.next;
        this.next = slot === 0 ? 1 : 0;
        this.change(place(this.draft, t, { kind: 'support', slot }));
        break;
      }
      case 'post': if (arg !== 'front') { this.next = +arg[1] as SupportSlot; this.picked = true; } break;
      case 'clear': { const slot = +arg as SupportSlot; this.next = slot; this.change(place(this.draft, 'archer', { kind: 'out' }, slot)); break; }
      case 'open': this.open(+arg); break;
      case 'new':
      case 'copy': {
        if (this.usable().length >= MAX_DESIGNS) { this.notify(tr`You can keep ${MAX_DESIGNS} designs. Delete one first.`, 'bad'); break; }
        const d: CompanyDesign = action === 'copy' ? { ...structuredClone(this.draft), name: tr`${tr(this.draft.name.trim()).slice(0, 13)} copy` } : { name: tr('New company'), front: this.recruits()!, support: [null, null] };
        book.storeDesign(d, null);
        this.open(book.designs.length - 1);
        this.changed();
        const input = this.root.querySelector<HTMLInputElement>('[data-field="name"]');
        input?.focus(); input?.select();
        break;
      }
      case 'delete': {
        if (this.usable().length < 2) break;
        if (!armed) { this.armed = true; break; }
        book.removeDesign(this.index);
        // Earlier undo steps may refer to positions that have moved.
        this.undo = [];
        this.open(this.usable().filter((i) => i <= this.index).pop() ?? this.usable()[0]);
        break;
      }
      case 'undo': {
        const u = this.undo.pop();
        if (u) { this.index = u.index; this.draft = u.design; this.aim(); this.store(); }
        break;
      }
      case 'recruit': {
        const s = this.town(this.draft).at;
        if (s && g?.command({ type: 'recruit', settlementId: s.id, design: structuredClone({ ...this.draft, name: this.draft.name.trim() || 'Company' }) })) this.notify(tr`${tr(this.draft.name.trim() || 'Company')} is mustering at ${tr(s.name)}`, 'good');
        break;
      }
    }
  }

  /** Where this company could be raised now, or the most useful reason it cannot. */
  private town(d: CompanyDesign): { at: Settlement | null; why: string } {
    const { g } = this;
    if (!g) return { at: null, why: '' };
    const picked = g.settlement();
    const mine = g.world.settlements.filter((s) => s.owner === g.me).sort((a, b) => Number(b === picked) - Number(a === picked));
    const needs = designRequires(d);
    const ready = mine.filter((s) => needs.every((b) => hasBuilding(s, b)));
    if (!ready.length) {
      const missing = needs.filter((b) => !mine.some((s) => hasBuilding(s, b))).map((b) => tr(BUILDINGS[b].label));
      return { at: null, why: missing.length ? tr`Build a ${missing.join(tr(' and a '))} first` : tr`Needs ${needs.map((b) => tr(BUILDINGS[b].label)).join(tr(' and '))} in one settlement` };
    }
    const masters = designMasters(d), skilled = ready.filter((s) => masters.every((b) => isImproved(s, b, 'elite')));
    if (!skilled.length) return { at: null, why: whyNotRecruit(g.world, ready[0], d)! };
    const at = skilled.find((s) => whyNotRecruit(g.world, s, d) === null);
    return at ? { at, why: '' } : { at: null, why: whyNotRecruit(g.world, skilled[0], d)! };
  }

  // -------------------------------------------------------------- dragging

  private down(e: PointerEvent): void {
    this.suppressClick = false;
    if (e.button !== 0 || this.drag) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-unit]');
    if (!el || (e.target as HTMLElement).closest('[data-act^="muster:clear"]')) return;
    const post = el.dataset.post;
    this.drag = { type: el.dataset.unit as SoldierType, from: post?.startsWith('s') ? (+post[1] as SupportSlot) : null, x: e.clientX, y: e.clientY, moved: false, over: null, ghost: null };
  }

  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      d.moved = true;
      d.ghost = document.createElement('div');
      this.carry(d, isFront(d.type) && d.from === null);
      this.root.append(d.ghost);
      this.root.classList.add('dragging');
      this.changed();
    }
    d.ghost!.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -60%)`;
    const over = this.targetAt(e.clientX, e.clientY);
    d.ghost!.classList.toggle('ok', !!over && over.kind !== 'out');
    if (JSON.stringify(over) === JSON.stringify(d.over)) return;
    d.over = over;
    // Four of them over the front line, one over a support post.
    if (canLead(d.type) && over) this.carry(d, over.kind === 'front');
    this.changed();
  }

  /** Draw what hangs from the pointer: a whole front line, or one soldier. */
  private carry(d: Drag, line: boolean): void {
    d.ghost!.classList.add('drag-ghost');
    d.ghost!.classList.toggle('front', line);
    d.ghost!.classList.toggle('support', !line);
    d.ghost!.innerHTML = icon(d.type).repeat(line ? FRONT_COUNT : 1);
  }

  /** Forgiving hit test: anywhere on the field picks the nearest post that accepts the unit. */
  private targetAt(x: number, y: number): Target | null {
    const d = this.drag!, field = this.root.querySelector('.muster-field')?.getBoundingClientRect();
    if (!field || x < field.left || x > field.right || y < field.top || y > field.bottom) return d.from !== null ? { kind: 'out' } : null;
    let best: Target = { kind: 'support', slot: 0 }, bd = Infinity;
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-post]')) {
      const post = el.dataset.post!, r = el.getBoundingClientRect();
      if (post === 'front' && !canLead(d.type)) continue;
      const q = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
      if (q < bd) { bd = q; best = post === 'front' ? { kind: 'front' } : { kind: 'support', slot: +post[1] as SupportSlot }; }
    }
    return best;
  }

  private up(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    if (!d.moved) { this.drag = null; return; }
    const target = this.targetAt(e.clientX, e.clientY);
    this.cancelDrag();
    // The browser may still send a click to whatever is under the pointer.
    this.suppressClick = true;
    setTimeout(() => (this.suppressClick = false), 0);
    if (!target) return;
    const next = place(this.draft, d.type, target, d.from);
    this.picked = false;
    if (next && target.kind === 'support') this.next = target.slot === 0 ? 1 : 0;
    this.change(next);
  }

  private cancelDrag(): void {
    const had = this.drag?.moved;
    this.drag?.ghost?.remove();
    this.drag = null;
    this.root.classList.remove('dragging');
    if (had) this.changed();
  }

  // -------------------------------------------------------------- markup

  html(): string {
    if (!this.recruits()) return `<div class="modal-back"><div class="panel designer" role="dialog" aria-label="${tr('Design companies')}"><div class="panel-title">${icon('seal')}${tr('Design companies')}</div>
      <p class="muster-none">${tr('You have no soldiers to design with yet. Win your first battle to unlock some.')}</p><div class="designer-row"><button class="btn primary" data-act="close">${tr('Close')}</button></div></div></div>`;
    const { book, g } = this, d = this.drag?.moved ? this.drag : null;
    const preview = d?.over ? place(this.draft, d.type, d.over, d.from) : null;
    const shown = preview ?? this.draft;
    const mine = g?.world.settlements.filter((s) => s.owner === g.me) ?? [];

    /** A soldier and its elite form, side by side. */
    const rank = (both: SoldierType[]) => `<div class="unit-rank">${both.map(card).join('')}</div>`;
    const ranks = (list: SoldierType[]) => list.filter((t) => !UNITS[t].eliteOf).map((t) => [t, eliteFor(t)!].filter((q) => !this.locked(q))).filter((both) => both.length);
    const fronts = ranks(FRONT_TYPES), backs = ranks(SUPPORT_TYPES), spare = 8 - fronts.length - backs.length, usable = this.usable();
    const veterans = (list: SoldierType[][]) => (list.some((both) => both.length > 1) ? `<em data-tip="${tr('The same soldiers, better trained. They cost more.')}">${tr('Elite')} <small>${tr('stronger, costs more')}</small></em>` : '');
    const more = [...FRONT_TYPES, ...SUPPORT_TYPES].some((t) => !UNITS[t].eliteOf && this.locked(t));
    // Rows keep their usual height however few there are.
    const rows = (n: number) => (n ? `auto repeat(${n}, minmax(0, 1fr)) ` : ''), list = `grid-template-rows:${rows(fronts.length)}${rows(backs.length)}${spare ? `minmax(0, ${spare}fr)` : ''}`;
    const card = (t: SoldierType) => {
      const u = UNITS[t], needs = u.requires ?? u.master, best = u.eliteOf ? ' elite' : '', plain = TRICK[t] ? tr(TRICK[t]!) : note(t), locked = !g ? null : needs && !mine.some((s) => hasBuilding(s, needs)) ? tr`Needs a ${tr(BUILDINGS[needs].label)}` : u.master && !mine.some((s) => isImproved(s, u.master!, 'elite')) ? tr`Needs ${tr(IMPROVEMENTS[u.master].elite.label)}` : null;
      const used = shown.front === t || shown.support.includes(t);
      const tip = `${u.eliteOf ? tr`${tr(u.label)}, the elite ${tr(UNITS[u.eliteOf].label)}. ` : ''}${tr`${tr(u.blurb)} Health ${u.hp}, ${u.heals ? tr`heals ${u.heals}` : tr`attack ${u.atk}`}, armour ${u.armor}, range ${u.range}, speed ${u.speed}.`}${isFront(t) ? tr` One in support costs ${u.cost} gold.` : ''}${!g && needs ? (u.master ? tr` Needs a ${tr(BUILDINGS[needs].label)} with ${tr(IMPROVEMENTS[u.master].elite.label)} in battle.` : tr` Needs a ${tr(BUILDINGS[needs].label)} in battle.`) : ''}${u.eliteOf && locked ? tr` ${locked}.` : ''}`;
      return `<button class="unit-card${best}${used ? ' used' : ''}${locked ? ' locked' : ''}${d?.type === t ? ' lifted' : ''}" data-unit="${t}" data-act="muster:unit:${t}" data-tip="${esc(tip)}" aria-pressed="${used}">
        <span class="unit-art">${icon(t)}</span><span class="unit-copy"><span class="unit-name">${tr(u.label)}</span>
        ${best ? '' : `${locked ? `<span class="unit-role">${plain}</span>` : ''}
        <span class="unit-note">${locked ? esc(locked) : plain}</span>`}</span>
        ${best && locked ? `<span class="unit-note">${esc(locked)}</span>` : ''}<span class="cost">${icon('gold')}${isFront(t) ? `${u.cost * FRONT_COUNT}` : u.cost}</span></button>`;
    };

    // Posts use the real battle formation, turned so the enemy is at the top.
    const at = (i: number) => { const o = slotOffset(i, 'line', 'army'); return `left:${(50 + o.y * 21).toFixed(1)}%;top:${(45 - o.x * 30).toFixed(1)}%`; };
    const aims = (kind: 'front' | 'support') => !!d && (kind === 'support' || canLead(d.type));
    const front = Array.from({ length: FRONT_COUNT }, (_, i) =>
      `<div class="post front${aims('front') ? ' open' : d ? ' shut' : ''}${d?.over?.kind === 'front' ? ' over' : ''}" style="${at(i + 1)}">
        <button class="stand" data-post="front" data-unit="${shown.front}" data-act="muster:post:front" aria-label="${tr`Front line: ${tr(UNITS[shown.front].label)}`}" tabindex="${i ? -1 : 0}">${icon(shown.front)}</button></div>`).join('');
    const support = ([0, 1] as const).map((i) => {
      const t = shown.support[i], over = d?.over?.kind === 'support' && d.over.slot === i;
      return `<div class="post support${t ? '' : ' empty'}${aims('support') ? ' open' : d ? ' shut' : ''}${over ? ' over' : ''}${!d && this.next === i ? ` next${this.picked ? ' picked' : ''}` : ''}" style="${at(FRONT_COUNT + 1 + i)}">
        <button class="stand" data-post="s${i}"${t ? ` data-unit="${t}"` : ''} data-act="muster:post:s${i}" aria-label="${tr`Support ${i + 1}: ${t ? tr(UNITS[t].label) : tr('empty')}`}">${t ? icon(t) : '<span class="plus">+</span>'}</button>
        <span class="post-name">${t ? tr(UNITS[t].label) : tr`Support ${i + 1}`}</span>
        ${t && !d ? `<button class="post-clear" data-act="muster:clear:${i}" aria-label="${tr`Remove ${tr(UNITS[t].label)}`}">${icon('close')}</button>` : ''}</div>`;
    }).join('');

    const hint = !d ? (this.picked ? tr('Click any soldier to put it in this post.') : backs.length ? tr('Drag a unit onto the field, or click it.') : tr`${tr(PLURAL[fronts[0][0]]!)} can stand in support too.`)
      : d.over?.kind === 'out' ? tr('Let go to dismiss this soldier.')
      : d.over?.kind === 'front' ? tr`${tr(PLURAL[d.type]!)} will fill all four front posts.`
      : isFront(d.type) || (canLead(d.type) && d.from === null) ? (d.over ? tr`One ${tr(UNITS[d.type].label)} will stand in support.` : tr('Drop it on the front line, or on a support post.'))
      : d.from !== null ? tr('Move it to the other post, or off the field to dismiss.') : tr('Place it on either support post.');

    const was = ratings(this.draft), now = ratings(shown), vs = strengths(shown);
    const rate = (k: 'attack' | 'endurance' | 'speed', label: string) => {
      const a = (100 * was[k]) / BEST[k], b = (100 * now[k]) / BEST[k];
      return `<div class="rating stat-${k}${b > a + 0.5 ? ' up' : b < a - 0.5 ? ' down' : ''}"><span class="stat-label">${label}</span><span class="bar" style="--was:${a.toFixed(1)}%"><i style="width:${b.toFixed(1)}%"></i></span></div>`;
    };
    const cost = designCost(shown), delta = cost - designCost(this.draft);
    const upkeep = (Object.entries(designUpkeep(shown)) as [keyof Rates, number][]).filter(([, v]) => v)
      .map(([k, v]) => `<span class="upkeep" data-tip="${tr`${+v.toFixed(2)} ${tr(k)} upkeep`}">${icon(k)}${+v.toFixed(2)}</span>`).join('') || `<span class="upkeep">${tr('None')}</span>`;
    const { at: town, why } = this.town(shown);

    return `<div class="modal-back"><div class="muster panel" role="dialog" aria-label="${tr('Design companies')}">
      <header class="muster-head"><div class="panel-title">${icon('seal')}${tr('Design companies')}</div>
        <div class="muster-roster">${usable.map((i) => [book.designs[i], i] as const).map(([q, i]) => `<button class="roster${i === this.index ? ' active' : ''}" data-act="muster:open:${i}" aria-pressed="${i === this.index}">${icon(q.front)}<span>${esc(tr(q.name))}</span></button>`).join('')}</div>
        <button class="roster new" data-act="muster:new" aria-label="${tr('New company design')}">${icon('found')}<span>${tr('New')}</span></button>
        <button class="btn muster-close" data-act="close" aria-label="${tr('Close')}">${icon('close')}</button></header>
      <div class="muster-body">
        <aside class="muster-units" aria-label="${tr('Units')}" style="${list}"><h3><span>${tr('Front line')} <small>${tr('fills all four front places')}</small></span>${veterans(fronts)}</h3>${fronts.map(rank).join('')}${backs.length ? `<h3><span>${tr('Support')} <small>${tr('fills one support place')}</small></span>${veterans(backs)}</h3>${backs.map(rank).join('')}` : ''}${more ? `<p class="muster-more">${tr('More units join as you win realms.')}${!g && !this.locked('engineer') ? `${tr(' ')}${tr('Engineers are mustered in a town.')}` : ''}</p>` : ''}</aside>
        <section class="muster-field${d ? ' live' : ''}" aria-label="${tr('Formation')}">
          <span class="field-label ahead">${tr('Enemy')}</span>
          <div class="rank-rail" aria-hidden="true" style="${at(1)}"><i></i></div>${front}
          <div class="post captain" style="${at(0)}"><div class="stand" data-tip="${tr('Every company has a captain. Losing the captain shakes its morale.')}">${icon(mounted(shown) ? 'captainRide' : 'captain')}</div><span class="post-name">${tr('Captain')}</span></div>
          ${support}<p class="muster-hint">${hint}</p></section>
        <aside class="muster-info">
          <div class="record-head">${icon('crest')}
          <label class="muster-name">${tr('Company name')}<input data-field="name" maxlength="18" value="${esc(tr(this.draft.name))}" autocomplete="off" spellcheck="false" /></label></div>
          <div class="ratings">
          ${rate('attack', tr('Attack'))}${rate('endurance', tr('Endurance'))}${rate('speed', tr('Speed'))}</div>
          <div class="matchups">
          <p class="versus good"><b>${tr('Strong against')}</b> ${listed(vs.good) || tr('nothing in particular')}</p>
          <p class="versus bad"><b>${tr('Beware of')}</b> ${listed(vs.bad) || tr('nothing in particular')}</p></div>
          <div class="expenses"><div class="muster-cost"><span class="cost">${icon('gold')}${cost}${delta ? `<em class="${delta > 0 ? 'bad' : 'good'}">${delta > 0 ? '+' : '−'}${Math.abs(delta)}</em>` : ''}</span><span class="time">${tr`Full in ${designSeconds(shown)}s`}</span></div>
          <div class="muster-upkeep"><span>${tr('Upkeep')}</span>${upkeep}</div></div>
          <div class="record-actions">
          ${g ? `<button class="btn primary muster-go" data-act="muster:recruit"${town ? '' : ' disabled'}>${icon('company')}<span>${town ? tr`Muster at ${esc(tr(town.name))}` : esc(why)}</span></button>` : `<p class="muster-later">${tr('Saved. Muster it from your settlements in battle.')}</p>`}
          <div class="muster-tools"><button class="btn" data-act="muster:undo"${this.undo.length ? '' : ' disabled'}>${tr('Undo')}</button><button class="btn" data-act="muster:copy">${tr('Copy')}</button><button class="btn${this.armed ? ' armed' : ''}" data-act="muster:delete"${usable.length > 1 ? '' : ` disabled data-tip="${tr('You need at least one company.')}"`}>${this.armed ? tr('Confirm?') : tr('Delete')}</button></div>
        </div></aside></div></div></div>`;
  }
}

function note(t: SoldierType): string {
  const list = Object.entries(UNITS[t].bonus).filter(([c, v]) => v! >= 1.2 && c !== 'beast').sort((a, b) => b[1]! - a[1]!).slice(0, 2).map(([c]) => tr(CLASS_NAMES[c as UnitClass]));
  return list.length ? tr`Beats ${listed(list)}` : tr('All-round');
}
