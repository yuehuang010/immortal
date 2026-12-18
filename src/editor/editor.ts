import './editor.css';
import { type Entry, dropLevel, keepLevel, levels } from '../game/levels';
import { icon } from '../render/icons';
import type { Difficulty } from '../sim/ai';
import { LEVELS } from '../sim/data';
import { ACTIONS, CONDITIONS, LEVEL_SIZE, type Level, type LevelCompany, type Rule, type RuleType, type Trigger, isBand, newRule, packLevel, readLevel } from '../sim/level';
import { type Listed, type Problem, SIDES, blankLevel, freshId, generatedLevel, problemsIn, resize, slug } from '../sim/leveltools';
import { BIOMES, SIZES, type Biome, type MapSize } from '../sim/mapgen';
import { allBut, noLocks, withItem } from '../sim/locks';
import type { BuildingType, Kit, PlayerId, SiteKind, SoldierType } from '../sim/types';
import { METALWORK, showTips } from '../ui/fittings';
import { esc } from '../ui/text';
import { GOLD, RIVAL_GOLD } from '../world/campaign';
import { REALM } from '../world/realm';
import { Board, GROUND_COLOURS, type Pick, covers } from './board';
import { checkHtml, detailsHtml, goalsHtml, levelHtml, spokenOf, triggersHtml } from './forms';

export interface EditorHooks { leave(): void; test(l: Level, difficulty: Difficulty): void }

type Tool = { kind: 'select' } | { kind: 'ground'; t: number } | { kind: 'fill'; t: number } | { kind: 'town' } | { kind: 'site'; site: SiteKind } | { kind: 'company'; front: SoldierType } | { kind: 'area' };
type Tab = 'details' | 'triggers' | 'goals' | 'level' | 'check';
const GROUND = ['Grass', 'Forest', 'Hills', 'Water', 'Mountain', 'Road', 'Ford'];
/** Brush radius in tiles for each size offered. */
const BRUSHES = [0, 1, 2, 4, 7];
const PLACED: SoldierType[] = ['footman', 'wolf', 'brigand', 'ogre', 'troll', 'settler', 'engineer'];
const HISTORY = 200;

/** The level editor: a list of levels, and a workbench for one of them. Everything is kept in this browser as it is changed. */
export class Editor {
  private level: Level | null = null;
  private past: Level[] = [];
  private future: Level[] = [];
  /** Changes of the same kind made in quick succession are undone together. */
  private streak = { key: '', t: 0 };
  private tool: Tool = { kind: 'select' };
  private side: PlayerId = 0;
  private brush = 1;
  private mirror = false;
  private selected: Pick | null = null;
  private tab: Tab = 'details';
  private openTrigger: string | null = null;
  private difficulty: Difficulty = 'normal';
  private list: Entry[] = [];
  private problems: Problem[] = [];
  private note = '';
  private kept = '';
  private armed: { key: string; t: number } | null = null;

  private root: HTMLElement | null = null;
  private abort = new AbortController();
  private zones = new Map<string, { el: HTMLElement; html: string }>();
  private board: Board | null = null;
  private view: Board['view'] | null = null;
  private timers = { keep: 0, check: 0, note: 0 };
  private pressed = false;

  constructor(private hooks: EditorHooks) {}

  /** Put the editor on screen, where it was when it was last closed. */
  open(root: HTMLElement): void {
    this.root = root;
    this.abort = new AbortController();
    const opt = { signal: this.abort.signal };
    root.innerHTML = `${METALWORK}<div class="editor"></div>`;
    showTips(root, this.abort.signal);
    root.addEventListener('click', (e) => this.click(e), opt);
    root.addEventListener('input', (e) => this.typed(e, false), opt);
    root.addEventListener('change', (e) => this.typed(e, true), opt);
    root.addEventListener('submit', (e) => { e.preventDefault(); this.submit(e.target as HTMLFormElement); }, opt);
    addEventListener('keydown', (e) => this.key(e), opt);
    addEventListener('pointerdown', () => { this.pressed = true; }, { ...opt, capture: true });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { this.pressed = false; }, { ...opt, capture: true });
    addEventListener('pagehide', () => this.flush(), opt);
    if (this.level) this.workbench(); else this.library();
  }
  close(): void {
    this.flush();
    if (this.board) this.view = { ...this.board.view };
    this.board = null;
    this.abort.abort();
    clearTimeout(this.timers.check); clearTimeout(this.timers.note);
    this.zones.clear();
    if (this.root) this.root.innerHTML = '';
    this.root = null;
  }

  // ---------------------------------------------------------------- the list of levels

  private library(): void {
    this.list = levels();
    this.board = null;
    this.zones.clear();
    const used = (l: Level) => (l.region ? `The battle for ${REALM.regions.find((r) => r.id === l.region)?.name ?? l.region}` : 'Not used in the campaign');
    const rows = this.list.map(({ id, level: l, problem, mine, builtIn }) => `<li class="save-row${l ? '' : ' broken'}"><span class="save-info"><b>${esc(l?.name ?? id)}</b>
      <small>${l ? `${used(l)}. ${l.w} by ${l.h}. ${l.triggers.length} ${l.triggers.length === 1 ? 'trigger' : 'triggers'}. ${builtIn ? (mine ? 'Built in, changed by you' : 'Built in') : 'Yours'}.` : esc(problem!)}</small></span>
      <span class="save-acts">${l ? `<button class="btn" data-act="edit:${id}">Edit</button><button class="btn" data-act="double:${id}">Copy</button><button class="btn" data-act="export:${id}">Save to a file</button>` : ''}${mine ? `<button class="btn" data-act="drop:${id}">${builtIn ? 'Undo my changes' : 'Delete'}</button>` : ''}</span></li>`).join('');
    const from: [string, string][] = [['blank', 'An empty field'], ['made', 'A generated battlefield'], ...REALM.regions.map((r): [string, string] => [`region:${r.id}`, `The campaign's battlefield for ${r.name}`])];
    this.root!.querySelector('.editor')!.innerHTML = `<div class="ed-library"><div class="panel"><div class="panel-title">Level editor</div>
      ${rows ? `<ul class="save-list">${rows}</ul>` : '<p>There are no levels yet. Make the first one below.</p>'}<p class="ed-note" role="status">${esc(this.note)}</p>
      <form data-form="new"><h2>New level</h2><label class="ed-row"><span>Name</span><input type="text" name="name" maxlength="60" placeholder="New level"></label>
        <label class="ed-row"><span>Start from</span><select name="from">${from.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>
        <div class="ed-pair" data-for="blank made"><label class="ed-row"><span>Size</span><select name="size">${Object.entries(SIZES).map(([k, s]) => `<option value="${k}"${k === 'medium' ? ' selected' : ''}>${k[0].toUpperCase() + k.slice(1)}, ${s.w} by ${s.h}</option>`).join('')}</select></label></div>
        <div class="ed-pair" data-for="made"><label class="ed-row"><span>Ground</span><select name="biome">${Object.keys(BIOMES).map((b) => `<option value="${b}">${b[0].toUpperCase() + b.slice(1)}</option>`).join('')}</select></label>
          <label class="ed-row"><span>Map number</span><input type="number" name="seed" min="1" max="999999" value="${1 + Math.floor(Math.random() * 9999)}"></label></div>
        <p class="ed-hint" data-for="region">Your version takes the place of the generated battlefield in the campaign, as soon as it exists.</p>
        <div class="ed-buttons"><button class="btn primary">Make it</button></div></form>
      <div class="ed-buttons"><button class="btn" data-act="import">Open a level file</button><button class="btn" data-act="leave">Back to the title screen</button></div></div></div>`;
    this.fits(this.root!.querySelector('form')!);
  }
  /** Only ask what matters for the chosen start. */
  private fits(form: HTMLFormElement): void {
    const from = String(new FormData(form).get('from')).split(':')[0];
    for (const el of form.querySelectorAll<HTMLElement>('[data-for]')) el.hidden = !el.dataset.for!.split(' ').includes(from);
  }

  private submit(form: HTMLFormElement): void {
    const d = new FormData(form), n = (k: string) => Number(d.get(k));
    if (form.dataset.form === 'resize') {
      const hold = (v: number, lo: number, hi: number, old: number) => (Number.isFinite(v) && v ? Math.round(Math.max(lo, Math.min(hi, v))) : old), l = this.level!;
      const w = hold(n('w'), LEVEL_SIZE.minW, LEVEL_SIZE.maxW, l.w), h = hold(n('h'), LEVEL_SIZE.minH, LEVEL_SIZE.maxH, l.h);
      if (w !== l.w || h !== l.h) { this.edit('', () => { this.level = resize(l, w, h); }); this.board!.fit(); }
      return;
    }
    const [from, id] = String(d.get('from')).split(':'), r = REALM.regions.find((q) => q.id === id), name = String(d.get('name')).trim() || (r ? r.name : 'New level'), size = String(d.get('size')) as MapSize;
    const fresh = this.freeId(name);
    const l = r ? { ...generatedLevel(fresh, name, r.seed, r.biome, r.size, [GOLD, RIVAL_GOLD[r.strength - 1]]), region: r.id, about: r.about ?? '', locked: [noLocks(), allBut(r.enemy)] as Level['locked'] }
      : from === 'made' ? generatedLevel(fresh, name, Math.max(1, Math.min(999999, Math.round(n('seed')) || 1)), String(d.get('biome')) as Biome, size) : blankLevel(fresh, name, SIZES[size].w, SIZES[size].h);
    this.begin(l, true);
  }
  private freeId(name: string): string {
    const base = slug(name), used = new Set(levels().map((e) => e.id));
    for (let n = 1; ; n++) { const id = n === 1 ? base : `${base}-${n}`; if (!used.has(id)) return id; }
  }
  private begin(l: Level, keep: boolean): void {
    this.level = l;
    this.past = []; this.future = []; this.streak.key = '';
    this.selected = null; this.openTrigger = null; this.tab = 'details'; this.tool = { kind: 'select' };
    this.view = null; this.note = ''; this.kept = '';
    if (keep) this.keep();
    this.workbench();
  }

  // ---------------------------------------------------------------- the workbench

  private workbench(): void {
    this.root!.querySelector('.editor')!.innerHTML = `<div class="ed-bench"><div class="ed-top panel" data-zone="top"></div><div class="ed-tools panel" data-zone="tools"></div>
      <canvas class="ed-board" aria-label="Map of the level"></canvas><div class="ed-side panel"><div class="ed-tabs" data-zone="tabs" role="tablist"></div><div class="ed-body" data-zone="body"></div></div>
      <div class="ed-status" data-zone="status" role="status"></div></div>`;
    this.zones.clear();
    for (const el of this.root!.querySelectorAll<HTMLElement>('[data-zone]')) this.zones.set(el.dataset.zone!, { el, html: '' });
    const stroke = { n: 0 };
    this.board = new Board(this.root!.querySelector('canvas')!, {
      level: () => this.level!, selected: () => this.selected,
      marks: () => ({ lit: this.tab === 'triggers' ? spokenOf(this.level!.triggers.find((t) => t.id === this.openTrigger)) : new Set(), bad: new Set(this.problems.filter((p) => p.bad && p.at).map((p) => p.at!.id)) }),
      mode: () => (this.tool.kind === 'select' ? 'pick' : this.tool.kind === 'ground' || this.tool.kind === 'fill' ? 'paint' : this.tool.kind === 'area' ? 'area' : 'place'),
      brush: () => (this.tool.kind === 'ground' ? BRUSHES[this.brush] : 0),
      choose: (p) => { this.selected = p; if (p) this.tab = 'details'; this.render(); },
      paint: (x, y, first) => { if (first) stroke.n++; this.paint(x, y, first, `paint${stroke.n}`); },
      place: (x, y, keep) => this.place(x, y, keep),
      addArea: (a, keep) => this.add('areas', { id: '', name: `Area ${this.level!.areas.length + 1}`, ...a }, keep),
      move: (p, to) => this.edit(`move${p.id}`, (l) => Object.assign(l[p.list].find((q) => q.id === p.id)!, to)),
      stretch: (id, a) => this.edit(`stretch${id}`, (l) => Object.assign(l.areas.find((q) => q.id === id)!, a)),
      pointer: (x, y) => { this.at = { x, y }; this.status(); },
    }, this.abort.signal);
    if (this.view) this.board.view = { ...this.view }; else this.board.fit();
    this.board.repaint();
    this.problems = problemsIn(this.level!, REALM.regions.map((r) => r.id));
    this.render();
  }
  private at: { x: number; y: number } | null = null;

  private set(zone: string, html: string): void {
    const z = this.zones.get(zone);
    if (!z || z.html === html) return;
    const had = document.activeElement as HTMLElement | null, inside = had && z.el.contains(had) ? had : null;
    const find = inside?.dataset.set ? `[data-set="${CSS.escape(inside.dataset.set)}"][type="${(inside as HTMLInputElement).type}"], [data-set="${CSS.escape(inside.dataset.set)}"]` : inside?.dataset.act ? `[data-act="${CSS.escape(inside.dataset.act)}"]` : null;
    const caret = (inside instanceof HTMLInputElement && inside.type === 'text') || inside instanceof HTMLTextAreaElement ? inside.selectionStart : null, top = z.el.scrollTop;
    z.html = html;
    z.el.innerHTML = html;
    z.el.scrollTop = top;
    const again = find ? z.el.querySelector<HTMLElement>(find) : null;
    again?.focus({ preventScroll: true });
    if (caret !== null && (again instanceof HTMLInputElement || again instanceof HTMLTextAreaElement)) again.setSelectionRange(caret, caret);
  }

  private render(): void {
    const l = this.level;
    if (!l || !this.board) return;
    const bad = this.problems.filter((p) => p.bad).length, tip = (t: string) => ` data-tip="${esc(t)}"`;
    this.set('top', `<button data-act="levels">← Levels</button><b class="ed-name">${esc(l.name || 'Unnamed')}</b><button data-act="undo"${this.past.length ? '' : ' disabled'}${tip('Undo (Ctrl+Z or ⌘Z)')}>Undo</button><button data-act="redo"${this.future.length ? '' : ' disabled'}${tip('Redo (Shift+Ctrl+Z or ⇧⌘Z)')}>Redo</button>
      <span class="ed-gap"></span><span class="ed-kept">${esc(this.kept)}</span><button data-act="export"${tip('Keep a copy as a file, or give it to someone')}>Save to a file</button>${import.meta.env.DEV ? `<button data-act="ship"${tip('Write it to src/world/levels, so that it is part of the next build')}>Add to the game</button>` : ''}
      <label class="ed-inline">Opponent <select data-set="!difficulty" data-type="text">${(['easy', 'normal', 'hard'] as const).map((d) => `<option value="${d}"${d === this.difficulty ? ' selected' : ''}>${d[0].toUpperCase() + d.slice(1)}</option>`).join('')}</select></label>
      <button class="btn primary" data-act="test"${tip('Play it now. The editor waits where it is.')}>Test</button>`);

    const t = this.tool, on = (v: boolean) => `class="${v ? 'active' : ''}" aria-pressed="${v}"`;
    this.set('tools', `<button data-act="tool:select" ${on(t.kind === 'select')}${tip('Take hold of things and move them (V)')}>${icon('march')}Select</button>
      <h3>Ground</h3><div class="ed-ground">${GROUND.map((name, i) => `<button data-act="ground:${i}" ${on((t.kind === 'ground' || t.kind === 'fill') && t.t === i)}><i style="background:${GROUND_COLOURS[i]}"></i>${name}</button>`).join('')}</div>
      <div class="ed-brush" role="group" aria-label="Brush size">${BRUSHES.map((r, i) => `<button data-act="brush:${i}" ${on(t.kind !== 'fill' && this.brush === i)} aria-label="Brush ${r * 2 + 1} tiles wide"${tip(`Brush ${r * 2 + 1} ${r ? 'tiles' : 'tile'} wide ([ and ])`)}><i style="width:${4 + i * 4}px;height:${4 + i * 4}px"></i></button>`).join('')}
        <button data-act="fillmode" ${on(t.kind === 'fill')}${tip('Fill all joined ground of one kind')}>Fill</button></div>
      <label class="ed-tick"${tip('Every stroke is repeated on the opposite side, turned half way round, for a fair field')}><input type="checkbox" data-set="!mirror" data-type="yes"${this.mirror ? ' checked' : ''}><span>Paint both sides</span></label>
      <h3>Add for</h3><div class="ed-sides">${([0, 1, 2] as PlayerId[]).map((p) => `<button data-act="side:${p}" class="owner-${p}${this.side === p ? ' chosen' : ''}" aria-pressed="${this.side === p}">${SIDES[p]}</button>`).join('')}</div>
      <div class="ed-things"><button data-act="tool:town" ${on(t.kind === 'town')}>${icon('village')}Settlement</button>${PLACED.map((f) => `<button data-act="company:${f}" ${on(t.kind === 'company' && t.front === f)}>${icon(f)}${f === 'footman' ? 'Company' : { wolf: 'Wolves', brigand: 'Brigands', ogre: 'Ogres', settler: 'Settlers' }[f as 'wolf']}</button>`).join('')}
        ${(['gold', 'stone', 'wood', 'iron', 'mana'] as const).map((k) => `<button data-act="site:${k}" ${on(t.kind === 'site' && t.site === k)}>${icon(k)}${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
      <h3>For triggers</h3><button data-act="tool:area" ${on(t.kind === 'area')}${tip('Drag out a rectangle that triggers can refer to')}>Area</button>`);

    const tab = (id: Tab, label: string, extra = '') => `<button role="tab" data-act="tab:${id}" class="${this.tab === id ? 'active' : ''}${extra}" aria-selected="${this.tab === id}">${label}</button>`;
    this.set('tabs', tab('details', 'Details') + tab('triggers', `Triggers${l.triggers.length ? ` ${l.triggers.length}` : ''}`) + tab('goals', 'Objectives') + tab('level', 'Level') + tab('check', `Check${this.problems.length ? ` ${this.problems.length}` : ''}`, bad ? ' alarm' : ''));
    this.set('body', this.tab === 'details' ? detailsHtml(l, this.selected) : this.tab === 'triggers' ? triggersHtml(l, this.openTrigger) : this.tab === 'goals' ? goalsHtml(l)
      : this.tab === 'level' ? levelHtml(l, l.region ? this.rivals() : []) : checkHtml(this.problems));
    this.status();
    this.board.redraw();
  }
  /** Other levels made for the same region. Read once, as it opens every stored level. */
  private rivals(): string[] {
    const key = `${this.level!.id}/${this.level!.region}`;
    if (this.known?.key !== key) this.known = { key, names: levels().filter((e) => e.level && e.id !== this.level!.id && e.level.region === this.level!.region).map((e) => e.level!.name) };
    return this.known.names;
  }
  private known: { key: string; names: string[] } | null = null;

  private status(): void {
    const l = this.level!, p = this.at, t = this.tool;
    const tile = p && p.x >= 0 && p.y >= 0 && p.x < l.w && p.y < l.h ? `${p.x}, ${p.y}: ${GROUND[l.terrain[p.y * l.w + p.x]]}` : '';
    const hint = this.note || (t.kind === 'select' ? '' : t.kind === 'ground' ? `Drag to paint ${GROUND[t.t].toLowerCase()}` : t.kind === 'fill' ? `Click to fill with ${GROUND[t.t].toLowerCase()}` : t.kind === 'area' ? 'Drag out an area' : 'Click the map to place it. Hold Shift to place several') + (t.kind === 'select' ? '' : '. Esc when done.');
    this.set('status', `<span>${esc(hint)}</span><span>${tile}</span>`);
  }
  private say(text: string): void {
    this.note = text;
    clearTimeout(this.timers.note);
    if (!this.level) { this.library(); return; }
    this.status();
    this.timers.note = window.setTimeout(() => { this.note = ''; if (this.level && this.board) this.status(); }, 5000);
  }
  private sure(key: string, ask: string): boolean {
    const now = performance.now();
    if (this.armed?.key === key && now - this.armed.t < 3000) { this.armed = null; return true; }
    this.armed = { key, t: now };
    this.say(ask);
    return false;
  }

  // ---------------------------------------------------------------- changing the level

  /** Every change goes through here, so that it can be undone, checked and kept. `key` joins a run of small changes into one. */
  private edit(key: string, change: (l: Level) => void, draw = true): void {
    const now = performance.now();
    if (!key || key !== this.streak.key || now - this.streak.t > 1500) {
      this.past.push(structuredClone(this.level!));
      if (this.past.length > HISTORY) this.past.shift();
    }
    this.streak = { key, t: now };
    this.future = [];
    change(this.level!);
    this.changed();
    if (draw) this.render();
  }
  private changed(): void {
    this.kept = '';
    clearTimeout(this.timers.keep); clearTimeout(this.timers.check);
    this.timers.keep = window.setTimeout(() => { this.keep(); this.render(); }, 600);
    this.timers.check = window.setTimeout(() => { if (!this.level) return; this.problems = problemsIn(this.level, REALM.regions.map((r) => r.id)); this.render(); }, 300);
  }
  private keep(): void {
    clearTimeout(this.timers.keep);
    this.timers.keep = 0;
    const problem = this.level && keepLevel(this.level);
    this.kept = problem ?? 'Kept in this browser';
  }
  /** Keep a change that is still waiting to be written. */
  private flush(): void { if (this.timers.keep && this.level) this.keep(); }

  private step(from: Level[], to: Level[]): void {
    const l = from.pop();
    if (!l) return;
    to.push(this.level!);
    const ground = l.w !== this.level!.w || l.h !== this.level!.h || l.terrain.some((t, i) => t !== this.level!.terrain[i]);
    this.level = l;
    this.streak.key = '';
    if (this.selected && !l[this.selected.list].some((q) => q.id === this.selected!.id)) this.selected = null;
    if (!l.triggers.some((t) => t.id === this.openTrigger)) this.openTrigger = null;
    if (ground) this.board!.repaint();
    this.changed();
    this.render();
  }

  private paint(x: number, y: number, first: boolean, key: string): void {
    const t = this.tool, l = this.level!;
    if (t.kind === 'fill') { if (first) this.fill(x, y, t.t); return; }
    if (t.kind !== 'ground') return;
    const r = BRUSHES[this.brush], tiles: number[] = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (covers(r, dx, dy)) for (const [tx, ty] of this.mirror ? [[x + dx, y + dy], [l.w - 1 - x - dx, l.h - 1 - y - dy]] : [[x + dx, y + dy]])
      if (tx >= 0 && ty >= 0 && tx < l.w && ty < l.h && l.terrain[ty * l.w + tx] !== t.t) tiles.push(ty * l.w + tx);
    if (!tiles.length) return;
    this.edit(key, () => { for (const i of tiles) l.terrain[i] = t.t; }, first);
    this.board!.repaint(x - r, y - r, x + r, y + r);
    if (this.mirror) this.board!.repaint(l.w - 1 - x - r, l.h - 1 - y - r, l.w - 1 - x + r, l.h - 1 - y + r);
  }
  private fill(x: number, y: number, t: number): void {
    const l = this.level!;
    if (x < 0 || y < 0 || x >= l.w || y >= l.h) return;
    this.edit('', () => {
      for (const start of this.mirror ? [y * l.w + x, (l.h - 1 - y) * l.w + l.w - 1 - x] : [y * l.w + x]) {
        const old = l.terrain[start], stack = [start];
        if (old === t) continue;
        while (stack.length) {
          const i = stack.pop()!;
          if (l.terrain[i] !== old) continue;
          l.terrain[i] = t;
          const cx = i % l.w;
          if (cx > 0) stack.push(i - 1);
          if (cx < l.w - 1) stack.push(i + 1);
          if (i >= l.w) stack.push(i - l.w);
          if (i < l.w * (l.h - 1)) stack.push(i + l.w);
        }
      }
    });
    this.board!.repaint();
  }

  private add<K extends Pick['list']>(list: K, thing: Level[K][number], keep: boolean): void {
    this.edit('', (l) => {
      thing.id = freshId(l, list);
      (l[list] as Level[K][number][]).push(thing);
      this.selected = { list, id: thing.id };
      this.tab = 'details';
      if (!keep) this.tool = { kind: 'select' };
    });
  }
  private place(x: number, y: number, keep: boolean): void {
    const t = this.tool, owner = this.side, l = this.level!;
    if (t.kind === 'town') {
      const names = ['Aldermoor', 'Vesk', 'Tarn Hollow', 'Karsgate', 'Ilmarsh', 'Dunrath', 'Highfell', 'Brenn', 'Saltmere', 'Corvane', 'Wyndle', 'Thornby', 'Emberlyn', 'Grauhaven', 'Merrowick'];
      this.add('towns', { id: '', owner, name: names.find((n) => !l.towns.some((q) => q.name === n)) ?? 'New town', x, y, level: owner === 2 ? 1 : 2, buildings: owner === 2 ? [] : ['barracks'] }, keep);
    } else if (t.kind === 'site') this.add('sites', { id: '', owner, kind: t.site, x, y }, keep);
    else if (t.kind === 'company') this.add('companies', { id: '', owner, name: '', front: t.front, support: [null, null], size: { wolf: 4, brigand: 6, ogre: 3, troll: 1 }[t.front as string] ?? 4, tough: 1, x, y, group: '', free: true }, keep);
  }

  /** The list, and place in it, that a data-set path such as `towns.town1.name` or `triggers.trigger2.when.0.seconds` points into. */
  private reach(l: Level, path: string): { on: Record<string, unknown>; key: string } {
    const [head, ...rest] = path.split('.');
    let on: unknown = head === 'level' ? l : l[head as Listed].find((q) => q.id === rest[0]);
    for (const k of head === 'level' ? rest.slice(0, -1) : rest.slice(1, -1)) on = (on as Record<string, unknown>)[k];
    return { on: on as Record<string, unknown>, key: rest.at(-1)! };
  }

  private typed(e: Event, done: boolean): void {
    const el = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, path = el.dataset.set;
    if (el.form?.dataset.form === 'new') { this.fits(el.form); return; }
    if (el.dataset.add && done && el.value) { this.addRule(el.dataset.add as 'when', el.value); return; }
    if (!path || !this.level) return;
    const check = el instanceof HTMLInputElement && el.type === 'checkbox', pick = el instanceof HTMLSelectElement;
    if (path === '!difficulty') { this.difficulty = el.value as Difficulty; return; }
    if (path === '!mirror') { this.mirror = (el as HTMLInputElement).checked; return; }
    const { on, key } = this.reach(this.level, path), old = on?.[key];
    if (!on) return;
    let v: unknown = el.value;
    switch (el.dataset.type) {
      case 'yes': v = (el as HTMLInputElement).checked; if (path.endsWith('.repeat')) v = v ? 30 : null; break;
      case 'bool': v = el.value === 'true'; break;
      case 'null': v = el.value || null; break;
      case 'number': {
        const { min, max } = el as HTMLInputElement, n = Number(el.value);
        // Half-typed numbers wait; a number left empty or out of range falls back.
        if (el.value === '' || !Number.isFinite(n)) { if (done) this.later(); return; }
        v = pick ? n : Math.max(min === '' ? -Infinity : +min, Math.min(max === '' ? Infinity : +max, /\.(x|y|w|h|size|n|\d)$/.test(path) ? Math.round(n) : n));
        break;
      }
      case 'when': v = this.retype(CONDITIONS, el.value, old as Rule); break;
      case 'then': v = this.retype(ACTIONS, el.value, old as Rule); break;
    }
    if (v !== old) this.edit(path, (l) => {
      on[key] = v;
      if (path.startsWith('companies.') && key === 'front') this.dress(on as unknown as LevelCompany);
      if (path.startsWith('towns.') && key === 'level') on.buildings = (on.buildings as BuildingType[]).slice(0, LEVELS[v as 1].slots);
      if (path.startsWith('areas.') && (key === 'x' || key === 'y')) { on.w = Math.min(on.w as number, l.w - (on.x as number)); on.h = Math.min(on.h as number, l.h - (on.y as number)); }
    }, false);
    // While words are being typed leave the form alone, and draw everything else.
    if (check || pick) { this.streak.key = ''; this.render(); } else if (done) this.later(); else this.board!.redraw();
  }
  /** Draw the forms again, but never between the press and the release of a click, or the button under it would be replaced and the click lost. */
  private later(): void {
    if (!this.pressed) { this.refreshBody(); return; }
    addEventListener('pointerup', () => setTimeout(() => this.refreshBody(), 0), { once: true, signal: this.abort.signal });
  }
  private refreshBody(): void {
    // An input may hold text the model refused, which the markup alone does not show.
    const z = this.zones.get('body');
    if (z) z.html = '';
    this.render();
  }
  private dress(c: LevelCompany): void { if (isBand(c.front)) c.support = [null, null]; }
  /** Another kind of rule, keeping whatever both kinds have in common. */
  private retype(table: Record<string, RuleType>, type: string, old: Rule): Rule {
    const r = newRule(table, type);
    for (const f of table[type].fields) { const was = table[old.type].fields.find((q) => q.key === f.key && q.kind === f.kind); if (was && f.kind !== 'choice') r[f.key] = old[f.key]; }
    return r;
  }

  private trigger = (l = this.level!): Trigger | undefined => l.triggers.find((t) => t.id === this.openTrigger);
  private addRule(list: 'when' | 'then', type: string): void {
    this.edit('', (l) => { this.trigger(l)?.[list].push(newRule(list === 'when' ? CONDITIONS : ACTIONS, type)); });
    const rows = this.root!.querySelectorAll<HTMLElement>('.ed-rule'), t = this.trigger()!, at = list === 'when' ? t.when.length - 1 : t.when.length + t.then.length - 1;
    rows[at]?.scrollIntoView({ block: 'nearest' });
    rows[at]?.querySelector<HTMLElement>('.ed-fields select, .ed-fields input, .ed-fields textarea')?.focus({ preventScroll: true });
  }

  private copySelected(): void {
    const s = this.selected, l = this.level!, q = s && l[s.list].find((o) => o.id === s.id);
    if (!s || !q) return;
    const off = s.list === 'towns' ? 8 : 2, a = structuredClone(q) as Level['areas'][number];
    a.x = Math.min(l.w - (a.w ?? 1), a.x + off); a.y = Math.min(l.h - (a.h ?? 1), a.y + off);
    this.add(s.list, a as never, true);
  }
  private removeSelected(): void {
    const s = this.selected;
    if (s) this.edit('', (l) => { (l as unknown as Record<string, { id: string }[]>)[s.list] = l[s.list].filter((q) => q.id !== s.id); this.selected = null; });
  }

  // ---------------------------------------------------------------- buttons and keys

  private click(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    const [verb, a = '', b = '', c = ''] = el.dataset.act!.split(':');
    if (!this.level) { this.choose(verb, a); return; }
    const l = this.level;
    switch (verb) {
      case 'levels': this.flush(); this.level = null; this.note = ''; this.library(); return;
      case 'undo': this.step(this.past, this.future); return;
      case 'redo': this.step(this.future, this.past); return;
      case 'export': save(l); return;
      case 'ship': void this.ship(); return;
      case 'test': this.flush(); this.hooks.test(structuredClone(l), this.difficulty); return;
      case 'tool': this.tool = { kind: a } as Tool; break;
      case 'ground': this.tool = { kind: this.tool.kind === 'fill' ? 'fill' : 'ground', t: +a }; break;
      case 'brush': this.brush = +a; this.tool = { kind: 'ground', t: 't' in this.tool ? this.tool.t : 0 }; break;
      case 'fillmode': this.tool = { kind: this.tool.kind === 'fill' ? 'ground' : 'fill', t: 't' in this.tool ? this.tool.t : 0 }; break;
      case 'side': this.side = +a as PlayerId; break;
      case 'company': this.tool = { kind: 'company', front: a as SoldierType }; break;
      case 'site': this.tool = { kind: 'site', site: a as SiteKind }; break;
      case 'tab': this.tab = a as Tab; break;
      case 'copy': this.copySelected(); return;
      case 'remove': this.removeSelected(); return;
      case 'building': {
        const id = this.selected?.id;
        this.edit('', (q) => { const t = q.towns.find((o) => o.id === id)!; t.buildings = t.buildings.includes(a as BuildingType) ? t.buildings.filter((x) => x !== a) : [...t.buildings, a as BuildingType]; });
        return;
      }
      case 'trigger': this.openTrigger = a || null; this.tab = 'triggers'; this.set('body', ''); break;
      case 'lock': { const side = +a as 0 | 1, kind = b as keyof Kit, open = (l.locked[side][kind] as string[]).includes(c); this.edit('', (q) => { q.locked[side] = withItem(q.locked[side], kind, c, !open); }); return; }
      case 'addtrigger': this.edit('', (q) => { const id = freshId(q, 'triggers'); q.triggers.push({ id, name: `Trigger ${q.triggers.length + 1}`, on: true, repeat: null, any: false, when: [], then: [] }); this.openTrigger = id; }); return;
      case 'copytrigger': this.edit('', (q) => { const t = structuredClone(this.trigger(q)!); t.id = freshId(q, 'triggers'); t.name = `${t.name} copy`.slice(0, 80); q.triggers.splice(q.triggers.findIndex((o) => o.id === this.openTrigger) + 1, 0, t); this.openTrigger = t.id; }); return;
      case 'droptrigger': this.edit('', (q) => { q.triggers = q.triggers.filter((t) => t.id !== this.openTrigger); this.openTrigger = null; }); return;
      case 'movetrigger': this.edit('', (q) => swap(q.triggers, q.triggers.findIndex((t) => t.id === a), +b)); return;
      case 'moverule': this.edit('', (q) => swap(this.trigger(q)![a as 'when'], +b, +c)); return;
      case 'droprule': this.edit('', (q) => { this.trigger(q)![a as 'when'].splice(+b, 1); }); return;
      case 'addgoal': this.edit('', (q) => { q.goals.push({ id: freshId(q, 'goals'), text: '', optional: false, hidden: false }); }); this.root!.querySelector<HTMLElement>('.ed-rule:last-of-type input')?.focus(); return;
      case 'dropgoal': this.edit('', (q) => { q.goals = q.goals.filter((g) => g.id !== a); }); return;
      case 'problem': this.show(this.problems[+a]); return;
      default: return;
    }
    this.render();
  }
  private show(p: Problem | undefined): void {
    if (!p?.at) return;
    const { list, id } = p.at;
    if (list === 'triggers') { this.tab = 'triggers'; this.openTrigger = id; } else if (list === 'goals') this.tab = 'goals';
    else {
      const q = this.level![list].find((o) => o.id === id);
      if (q) { this.selected = { list, id }; this.tab = 'details'; this.tool = { kind: 'select' }; this.board!.goTo(q.x, q.y); }
    }
    this.render();
  }
  /** Buttons on the list of levels. */
  private choose(verb: string, id: string): void {
    const entry = this.list.find((e) => e.id === id), l = entry?.level;
    switch (verb) {
      case 'leave': this.hooks.leave(); break;
      case 'edit': if (l) this.begin(l, false); break;
      case 'double': if (l) this.begin({ ...l, name: `${l.name} copy`.slice(0, 80), id: this.freeId(`${l.name} copy`), region: null }, true); break;
      case 'export': if (l) save(l); break;
      case 'drop': if (this.sure(`drop${id}`, `Click again to ${entry?.builtIn ? 'bring back the built-in version of' : 'delete'} ${l?.name ?? id}`)) { dropLevel(id); this.note = ''; this.library(); } break;
      case 'import': void pickFile().then((text) => {
        const q = readLevel(text);
        // A file never quietly replaces a level that is already here.
        this.begin(levels().some((e) => e.id === q.id) ? { ...q, id: this.freeId(q.name) } : q, true);
      }).catch((err: Error) => this.say(err.message)); break;
    }
  }
  private async ship(): Promise<void> {
    this.flush();
    try {
      const r = await fetch('/__level', { method: 'POST', headers: { 'content-type': 'application/json' }, body: packLevel(this.level!) });
      this.say(r.ok ? `Written to src/world/levels/${this.level!.id}.json. Run npm run build to ship it` : `It could not be written: ${await r.text()}`);
    } catch { this.say('It could not be written: the dev server does not answer'); }
  }

  private key(e: KeyboardEvent): void {
    if (!this.level || !this.board) return;
    const typing = (e.target as HTMLElement).matches?.('input:not([type=checkbox]), textarea, select'), mod = e.metaKey || e.ctrlKey;
    if (mod && e.code === 'KeyS') { e.preventDefault(); this.keep(); this.render(); return; }
    if (typing) { if (e.code === 'Escape') (e.target as HTMLElement).blur(); return; }
    if (mod) {
      const act = e.code === 'KeyZ' ? (e.shiftKey ? 'redo' : 'undo') : e.code === 'KeyY' ? 'redo' : e.code === 'KeyD' ? 'copy' : null;
      if (!act) return;
      e.preventDefault();
      if (act === 'undo') this.step(this.past, this.future); else if (act === 'redo') this.step(this.future, this.past); else this.copySelected();
      return;
    }
    if (e.altKey) return;
    const arrow = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.code];
    if (arrow) {
      e.preventDefault();
      const s = this.selected;
      if (!s) { this.board.pan(arrow[0] * 3, arrow[1] * 3); return; }
      this.edit(`move${s.id}`, (l) => { const q = l[s.list].find((o) => o.id === s.id)! as Level['areas'][number]; q.x = Math.max(0, Math.min(l.w - (q.w ?? 1), q.x + arrow[0])); q.y = Math.max(0, Math.min(l.h - (q.h ?? 1), q.y + arrow[1])); });
      return;
    }
    switch (e.code) {
      case 'Escape': if (this.tool.kind !== 'select') this.tool = { kind: 'select' }; else this.selected = null; break;
      case 'KeyV': this.tool = { kind: 'select' }; break;
      case 'Delete': case 'Backspace': this.removeSelected(); return;
      case 'BracketLeft': this.brush = Math.max(0, this.brush - 1); break;
      case 'BracketRight': this.brush = Math.min(BRUSHES.length - 1, this.brush + 1); break;
      default: return;
    }
    this.render();
  }
}

function swap(list: unknown[], i: number, by: number): void { const j = i + by; if (i >= 0 && j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]]; }

function save(l: Level): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([packLevel(l)], { type: 'application/json' }));
  a.download = `${l.id}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function pickFile(): Promise<string> {
  return new Promise((done, failed) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => { const f = input.files?.[0]; if (f) f.text().then(done, failed); };
    input.click();
  });
}
