import './worldmap.css';
import { levelFor } from '../game/levels';
import type { Saved, Slot } from '../game/save';
import { choose, tr } from '../i18n';
import { paintTownIcons } from '../render/art';
import { icon, townPicture } from '../render/icons';
import { paintRealm } from '../render/realm';
import type { Biome, MapSize } from '../sim/mapgen';
import type { PlayerId } from '../sim/types';
import { type Campaign, beatBefore, finished, inSight, locks, nextBeat, spoils, tribute, whereEarned, whyNotAttack } from '../world/campaign';
import { type Geography, HIGH, WIDE, geography } from '../world/geography';
import type { Beat, Realm } from '../world/types';
import type { Level } from '../sim/level';
import { DesignBook } from '../game/designs';
import { Designer } from './designer';
import { sound } from '../sound';
import { METALWORK, difficultyPicker, languagePicker, showTips, volumeDials } from './fittings';
import type { Difficulty } from '../sim/ai';
import { BUILDINGS, UNITS } from '../sim/data';
import { SaveDesk } from './saves';
import { Face, faceOf } from './talk';
import { esc } from './text';

const GROUND: Record<Biome, string> = {
  vale: 'Open vale. Room to move.', forest: 'Deep forest. Slow going, good cover.',
  highland: 'High ground. Hills, passes and long sight.', marsh: 'Marsh. Open water and few dry ways.',
};
/** Ctrl, or the key that does the same on a Mac. The letter alone moves the map in a battle, so it must not save here. */
const SAVE_KEY = /Mac|iP/.test(globalThis.navigator?.platform ?? '') ? '⌘S' : 'Ctrl S';
const HOLDER: Record<PlayerId, string> = { 0: 'Yours', 1: 'Crimson', 2: 'Contested' };
const TOWN: Record<MapSize, string> = { small: 'village', medium: 'town', large: 'city' };

export interface WorldMapHooks {
  /** The campaign changed here, because a story beat was shown. Keep it. */
  changed(c: Campaign): void;
  march(id: string): void;
  menu(): void;
  save(): string;
  load(s: Saved, from: Slot | 'file'): void;
}

/** Coasts and borders never change, so each realm's are worked out once. */
const lands = new WeakMap<Realm, Geography>();

/** The screen between battles: look over the realm, hear the story, choose where to fight next. */
export class WorldMap {
  private geo: Geography;
  private chosen: string | null = null;
  private menuOpen = false;
  private designer: Designer | null = null;
  private story: { beat: Beat; page: number; done: () => void } | null = null;
  private note = '';
  private readonly desk: SaveDesk;
  private abort = new AbortController();
  private canvas: HTMLCanvasElement;
  private painted = '';

  constructor(private root: HTMLElement, private realm: Realm, private c: Campaign, private hooks: WorldMapHooks) {
    this.geo = lands.get(realm) ?? geography(realm);
    lands.set(realm, this.geo);
    this.desk = new SaveDesk({ snapshot: () => hooks.save(), load: (s, from) => hooks.load(s, from), say: (t) => this.say(t), changed: () => this.draw() });
    root.innerHTML = `${METALWORK}<div class="world-map"><div class="wm-sheet"><canvas aria-hidden="true"></canvas><div class="wm-towns"></div></div>
      <div class="wm-side panel"></div><nav class="wm-bar panel"></nav><div class="wm-modal"></div></div>`;
    this.canvas = root.querySelector('canvas')!;
    const opt = { signal: this.abort.signal };
    root.addEventListener('click', (e) => this.click(e), opt);
    showTips(root, this.abort.signal);
    addEventListener('keydown', (e) => this.key(e), opt);
    addEventListener('resize', () => this.paint(), opt);
    this.panel.observe(root.querySelector('.wm-side')!);
    // Offer somewhere to go at once: the weakest region in reach.
    this.chosen = realm.regions.filter((r) => whyNotAttack(realm, c, r.id) === null).sort((a, b) => a.strength - b.strength)[0]?.id ?? realm.regions[0].id;
    this.tell();
    void paintTownIcons().then(() => { if (!this.abort.signal.aborted && !this.story) this.draw(); });
  }
  dispose(): void { sound.quiet(); clearTimeout(this.fading); this.panel.disconnect(); this.designer?.dispose(); this.abort.abort(); this.root.innerHTML = ''; }

  /** Show whatever story is waiting, one beat after another. */
  private tell(): void {
    const { beat, campaign } = nextBeat(this.realm, this.c);
    const keep = () => { if (campaign !== this.c) { this.c = campaign; this.hooks.changed(campaign); } };
    if (beat) this.show(beat, () => { keep(); this.tell(); }); else { keep(); this.draw(); }
  }
  private show(beat: Beat, done: () => void): void { this.story = { beat, page: 0, done }; this.draw(); }
  /** Whoever speaks on this page of the story, moving their mouth until it is said. */
  private speak(): void {
    cancelAnimationFrame(this.talking);
    const canvas = this.root.querySelector<HTMLCanvasElement>('.wm-story .talk-face'), page = this.story?.beat.pages[this.story.page];
    if (!canvas || !page?.speaker) { sound.quiet(); return; }
    const face = new Face(canvas, faceOf(page.speaker));
    let last = performance.now();
    face.say(tr(page.text));
    const next = (now: number) => { if (!canvas.isConnected) return; face.frame(Math.min(0.1, (now - last) / 1000)); last = now; this.talking = requestAnimationFrame(next); };
    this.talking = requestAnimationFrame(next);
  }
  private talking = 0;

  private march(id: string): void {
    if (whyNotAttack(this.realm, this.c, id)) return;
    const { beat, campaign } = beatBefore(this.realm, this.c, id);
    if (beat) this.show(beat, () => { this.c = campaign; this.hooks.changed(campaign); this.march(id); }); else this.hooks.march(id);
  }

  private say(text: string): void {
    this.note = text; this.draw();
    clearTimeout(this.fading);
    this.fading = window.setTimeout(() => { if (this.note === text && !this.menuOpen) { this.note = ''; this.drawModal(); } }, 4000);
  }
  private fading = 0;
  private quickSave(): void { if (!this.story && !this.designer) this.desk.saveTo('quick'); }

  private draw(): void {
    const { realm, c } = this;
    const key = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.act : null;
    const sight = inSight(realm, c);
    this.root.querySelector('.wm-towns')!.innerHTML = realm.regions.filter((r) => sight.has(r.id)).map((r) => {
      const no = whyNotAttack(realm, c, r.id), who = c.owners[r.id];
      return `<button class="wm-town owner-${who}${no ? '' : ' open'}${r.id === this.chosen ? ' chosen' : ''}" style="left:${(r.x / WIDE) * 100}%; top:${(r.y / HIGH) * 100}%" data-act="region:${r.id}"
        aria-pressed="${r.id === this.chosen}" aria-label="${tr`${esc(tr(r.name))}. ${tr(HOLDER[who])}.`}${no ? '' : tr(' Can be attacked.')}">${townPicture(TOWN[r.size], who)}<span>${esc(tr(r.name))}</span></button>`;
    }).join('');
    this.root.querySelector('.wm-side')!.innerHTML = this.sideHtml();
    const bar = this.root.querySelector('.wm-bar')!;
    bar.ariaLabel = tr('Menu'); bar.innerHTML = WorldMap.bar();
    this.drawModal();
    this.paint();
    const focus = this.story ? 'page' : key;
    if (focus) this.root.querySelector<HTMLElement>(`[data-act="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }

  private drawModal(): void {
    const field = document.activeElement instanceof HTMLInputElement && document.activeElement.dataset.field ? document.activeElement : null, caret = field?.selectionStart ?? null;
    this.root.querySelector('.wm-modal')!.innerHTML = this.modalHtml();
    this.speak();
    if (!field) return;
    const again = this.root.querySelector<HTMLInputElement>(`.wm-modal [data-field="${field.dataset.field}"]`);
    again?.focus({ preventScroll: true });
    again?.setSelectionRange(caret, caret);
  }

  private toggleDesigner(): void {
    if (this.story || this.menuOpen) return;
    if (this.designer) { this.designer.dispose(); this.designer = null; }
    else this.designer = new Designer(new DesignBook(), null, this.root, () => this.drawModal(), (t) => this.say(t),
      (t) => locks(this.realm, this.c).units.includes(t));
    this.note = '';
    this.draw();
  }

  /** Hand-made battlefields by region, read once: the world map cannot change them. */
  private made = new Map<string, Level | null>();
  private levelOf(id: string): Level | null {
    if (!this.made.has(id)) this.made.set(id, levelFor(id));
    return this.made.get(id)!;
  }

  private sideHtml(): string {
    const { realm, c } = this, level = this.levelOf(this.chosen!), r = realm.regions.find((q) => q.id === this.chosen)!, who = c.owners[r.id], no = whyNotAttack(realm, c, r.id), mine = who === 0;
    // Before the land is won: what it would open. Afterwards: what it gave.
    const gain = mine ? { units: r.unlocks?.units ?? [], buildings: r.unlocks?.buildings ?? [] } : spoils(realm, c, r.id);
    const card = (t: string, label: string, blurb: string) => `<li data-tip="${esc(blurb)}">${icon(t)}<span>${esc(label)}</span></li>`;
    const cards = [...gain.units.map((t) => card(t, tr(UNITS[t].label), tr(UNITS[t].blurb))), ...gain.buildings.map((t) => card(t, tr(BUILDINGS[t].label), tr(BUILDINGS[t].blurb)))].join('');
    const about = tr((mine ? r.won : level?.about || r.about) ?? ''), all = tribute(realm, c);
    const next = realm.regions.filter((q) => whyNotAttack(realm, c, q.id) === null);
    const onward = next.length ? `<p class="wm-next">${tr('March on next:')} ${next.map((q) => `<button data-act="region:${q.id}">${esc(tr(q.name))}</button>`).join(tr(', '))}</p>` : '';
    return `<div class="wm-head"><h2 class="panel-title">${esc(tr(r.name))}</h2><span class="wm-holder owner-${who}">${tr(HOLDER[who])}</span></div>
      <section class="wm-region">${finished(realm, c) ? `<p><b>${tr('Crimson holds nothing. The realm is yours.')}</b></p>` : ''}
        ${about ? about.split('\n').map((t) => `<p class="wm-tale">${esc(t)}</p>`).join('') : ''}
        ${mine ? '' : `<div class="wm-ground"><h3>${tr('Ground')}</h3><p>${tr(GROUND[r.biome])}</p></div>`}
        ${cards ? `<h3>${mine ? tr('Unlocked') : tr('Unlocks')}</h3><ul class="wm-gain">${cards}</ul>` : ''}
        ${mine && all ? `<p class="wm-gold" data-tip="${tr('Added to your gold at the start of each battle')}">${icon('gold')}<span>${tr`<b>+${r.tribute || all}</b> battle gold`}${r.tribute === 0 ? tr(' from your other lands') : all > r.tribute ? tr`, +${all} from all your lands` : ''}</span></p>` : ''}
        ${no === null ? `<button class="btn primary wm-march" data-act="march" aria-label="${tr`March on ${esc(tr(r.name))}`}">${icon('march')}${tr('March')}</button>` : mine ? onward : `<p class="wm-no">${tr`${esc(no)}.`}</p>`}</section>`;
  }

  /** The menu along the bottom of the map. */
  private static readonly bar = (): string => ([['design', 'company', 'Design companies', 'B', 'Design the companies you muster in battle'], ['quicksave', 'save', 'Save', SAVE_KEY, 'Save the campaign at once'], ['gamemenu', 'menu', 'Menu', 'M', 'Saves, difficulty and the title screen']] as const)
    .map(([act, ic, label, key, t]) => `<button class="cmd" data-act="${act}" data-tip="${tr(t)}">${icon(ic)}<span class="cmd-label">${tr(label)}</span><span class="key">${key}</span></button>`).join('');

  private modalHtml(): string {
    if (this.story) {
      const { beat, page } = this.story, p = beat.pages[page];
      return `<div class="modal-back"><div class="designer wm-story panel" role="dialog" aria-label="${tr('Story')}">${p.title ? `<div class="panel-title">${esc(tr(p.title))}</div>` : ''}
        <div class="${p.speaker ? 'wm-said' : ''}">${p.speaker ? '<canvas class="talk-face" aria-hidden="true"></canvas>' : ''}<div>${p.speaker ? `<h3>${esc(tr(p.speaker))}</h3>` : ''}${tr(p.text).split('\n').map((t) => `<p>${esc(t)}</p>`).join('')}</div></div>
        <div class="designer-row"><button class="btn primary" data-act="page">${tr('Continue')}</button></div></div></div>`;
    }
    if (this.designer) return this.designer.html() + (this.note ? `<p class="wm-toast panel" role="status">${esc(this.note)}</p>` : '');
    if (this.menuOpen) return `<div class="modal-back"><div class="designer game-menu panel" role="dialog" aria-label="${tr('Game menu')}"><div class="panel-title">${icon('seal')}${tr('Game menu')}</div>
      <div class="menu-body">${this.desk.html()}<div class="prefs">${difficultyPicker(this.c.difficulty)}${volumeDials()}${languagePicker()}</div></div><p class="wm-note" role="status">${esc(this.note)}</p>
      <div class="designer-row"><button class="btn primary" data-act="close">${tr('Back to the map')} <span class="key">Esc</span></button><button class="btn" data-act="menu">${tr('Save and leave to the title screen')}</button></div></div></div>`;
    return this.note ? `<p class="wm-toast panel" role="status">${esc(this.note)}</p>` : '';
  }

  /** On a narrow window the panel lies along the bottom, and its height decides how much room the land has. */
  private readonly panel = new ResizeObserver(() => this.paint());
  /** The world's corner and size in the window, in pixels: the land in sight fills what the panel leaves free. */
  private view = { x: 0, y: 0, scale: 1 };
  private frame(): { w: number; h: number } {
    const all = this.canvas.getBoundingClientRect(), side = this.root.querySelector('.wm-side')!.getBoundingClientRect(), below = side.width > all.width * 0.7;
    const w = below ? all.width : side.left - all.left, h = below ? Math.max(all.height * 0.3, side.top - all.top) : all.height;
    const sight = inSight(this.realm, this.c), { geo } = this, box = { l: WIDE, t: HIGH, r: 0, b: 0 };
    const seen = this.realm.regions.map((r) => sight.has(r.id));
    for (let j = 0, i = 0; j < geo.h; j++) for (let k = 0; k < geo.w; k++, i++) if (seen[geo.cell[i]]) {
      const x = (k / geo.w) * WIDE, y = (j / geo.h) * HIGH;
      box.l = Math.min(box.l, x); box.r = Math.max(box.r, x); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y);
    }
    const scale = Math.min(w / (box.r - box.l + 5), h / (box.b - box.t + 5), Math.max(w / WIDE, h / HIGH) * 1.5);
    this.view = { x: w / 2 - ((box.l + box.r) / 2) * scale, y: h / 2 - ((box.t + box.b) / 2) * scale, scale };
    return { w, h };
  }

  /** Repaints only when something in the picture changed. */
  private paint(): void {
    const r = this.canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio), w = Math.round(r.width * k), h = Math.round(r.height * k);
    if (!w) return;
    const free = this.frame(), { x, y, scale } = this.view;
    const now = [w, h, x, y, scale, this.chosen, JSON.stringify(this.c.owners)].join();
    if (now === this.painted) return;
    this.painted = now;
    this.canvas.width = w; this.canvas.height = h;
    paintRealm(this.canvas, this.realm, this.geo, this.c.owners, inSight(this.realm, this.c), this.chosen, { x: x * k, y: y * k, scale: scale * k }, { w: free.w * k, h: free.h * k });
    const { style } = this.root.querySelector<HTMLElement>('.wm-towns')!;
    style.left = `${x}px`; style.top = `${y}px`; style.width = `${WIDE * scale}px`; style.height = `${HIGH * scale}px`;
  }

  private click(e: MouseEvent): void {
    const el = e.target as HTMLElement, act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (!act) {
      // Anywhere inside a region's borders selects it.
      if (!el.closest('.wm-sheet')) return;
      const r = this.canvas.getBoundingClientRect(), { x, y, scale } = this.view, i = this.geo.at((e.clientX - r.left - x) / scale, (e.clientY - r.top - y) / scale);
      if (i >= 0 && inSight(this.realm, this.c).has(this.realm.regions[i].id)) { sound.play('page'); this.chosen = this.realm.regions[i].id; this.draw(); }
      return;
    }
    const [verb, arg, more] = act.split(':');
    if (this.desk.act(verb, arg)) return;
    switch (verb) {
      case 'region': this.chosen = arg; this.draw(); break;
      case 'march': sound.play('rally'); this.march(this.chosen!); break;
      case 'gamemenu': this.toggleMenu(); break;
      case 'design': this.toggleDesigner(); break;
      case 'quicksave': this.quickSave(); break;
      case 'language': choose(arg); this.desk.reopen(); this.draw(); break;
      case 'difficulty': this.c = { ...this.c, difficulty: arg as Difficulty }; this.hooks.changed(this.c); this.draw(); break;
      case 'muster': this.note = ''; this.designer?.act(arg, more ?? ''); this.draw(); break;
      case 'close': if (this.designer) this.toggleDesigner(); else this.toggleMenu(); break;
      case 'menu': this.hooks.menu(); break;
      case 'page': this.turn(); break;
    }
  }
  private turn(): void {
    const s = this.story;
    if (!s) return;
    if (++s.page < s.beat.pages.length) { this.draw(); return; }
    this.story = null;
    s.done();
  }
  private toggleMenu(): void {
    if (this.story) return;
    this.menuOpen = !this.menuOpen;
    this.note = '';
    this.desk.reopen();
    this.draw();
  }
  private key(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.code === 'KeyS') { e.preventDefault(); this.quickSave(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (this.designer) {
      const typing = (e.target as HTMLElement).tagName === 'INPUT';
      if (e.code === 'Escape' ? !this.designer.escape() : e.code === 'KeyB' && !typing) this.toggleDesigner();
      return;
    }
    if (e.code === 'KeyB') this.toggleDesigner();
    else if (e.code === 'KeyM' || (e.code === 'Escape' && this.menuOpen)) this.toggleMenu();
  }
}
