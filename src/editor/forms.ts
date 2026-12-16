// The markup of the level editor's forms. Every input names what it changes with data-set, and how to read it with data-type.
import { icon } from '../render/icons';
import { BUILDINGS, LEVELS, COMPANY_TYPES, UNITS } from '../sim/data';
import { ALL, KINDS } from '../sim/locks';
import { ACTIONS, CONDITIONS, type Field, type Level, type Rule, type RuleType, TOUGH, TROOPS, type Trigger, isBand } from '../sim/level';
import { type Problem, SIDES, namesIn } from '../sim/leveltools';
import type { BuildingType, PlayerId } from '../sim/types';
import { REALM } from '../world/realm';
import { esc } from '../ui/text';
import type { Pick } from './board';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
type Choices = [string, string][];
const options = (list: Choices, value: string) => list.map(([v, t]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(t)}</option>`).join('');
const select = (path: string, value: string | number, list: Choices, type = 'text', label = '') =>
  `<select data-set="${path}" data-type="${type}"${label ? ` aria-label="${esc(label)}"` : ''}>${options(list, String(value))}</select>`;
const input = (path: string, value: string | number, more = '') =>
  typeof value === 'number' ? `<input type="number" data-set="${path}" data-type="number" value="${value}" ${more}>` : `<input type="text" data-set="${path}" data-type="text" value="${esc(value)}" maxlength="80" ${more}>`;
const tick = (path: string, value: boolean, label: string) => `<label class="ed-tick"><input type="checkbox" data-set="${path}" data-type="yes"${value ? ' checked' : ''}><span>${esc(label)}</span></label>`;
const row = (label: string, body: string) => `<label class="ed-row"><span>${label}</span>${body}</label>`;
const sides: Choices = ([0, 1, 2] as PlayerId[]).map((p) => [String(p), SIDES[p]]);
const troops: Choices = TROOPS.map((t) => [t, UNITS[t].label]);
const support: Choices = [['', 'Nobody'], ...COMPANY_TYPES.map((t): [string, string] => [t, UNITS[t].label])];
export const siteName = (s: { kind: string; x: number; y: number }) => `${cap(s.kind)} site (${s.x}, ${s.y})`;

// ---------------------------------------------------------------- the thing selected

export function detailsHtml(l: Level, sel: Pick | null): string {
  const q = sel && l[sel.list].find((o) => o.id === sel.id);
  if (!sel || !q) return `<p class="ed-empty">Nothing is selected. Click something on the map to change it, or choose what to add on the left.</p>
    <ul class="ed-keys"><li><b>Drag</b> open ground, or scroll, to move the map</li><li><b>Wheel or pinch</b> to zoom</li><li><b>V</b> select, <b>[</b> and <b>]</b> brush size</li><li><b>Arrows</b> nudge what is selected</li><li><b>Ctrl+D</b> or <b>⌘D</b> copy it</li><li><b>Delete</b> remove it</li><li><b>Ctrl+Z</b> or <b>⌘Z</b> undo</li></ul>`;
  const at = `${sel.list}.${q.id}`, place = `<div class="ed-pair">${row('Across', input(`${at}.x`, q.x, `min="0" max="${l.w - 1}"`))}${row('Down', input(`${at}.y`, q.y, `min="0" max="${l.h - 1}"`))}</div>`;
  const end = `<div class="ed-buttons"><button data-act="copy">Copy</button><button data-act="remove">Delete</button></div>`;
  const used = usedBy(l, sel);
  const uses = used.length ? `<p class="ed-hint">Used by ${used.map((t) => `<button class="ed-link" data-act="trigger:${t.id}">${esc(t.name || 'Unnamed')}</button>`).join(', ')}</p>` : '';
  if (sel.list === 'towns') {
    const t = l.towns.find((o) => o.id === q.id)!, slots = LEVELS[t.level].slots;
    return `<h2>Settlement</h2>${row('Name', input(`${at}.name`, t.name))}${row('Held by', select(`${at}.owner`, t.owner, sides, 'number'))}
      ${row('Size', select(`${at}.level`, t.level, ([0, 1, 2, 3] as const).map((n) => [String(n), LEVELS[n].label]), 'number'))}${place}
      <h3>Buildings <small>${t.buildings.length} of ${slots}</small></h3><div class="ed-builds">${(Object.keys(BUILDINGS) as BuildingType[]).map((b) => {
        const n = t.buildings.filter((x) => x === b).length;
        return `<button data-act="building:${b}" class="${n ? 'active' : ''}" aria-pressed="${n > 0}"${!n && t.buildings.length >= slots ? ' disabled' : ''}>${icon(b)}${BUILDINGS[b].label}</button>`;
      }).join('')}</div>${uses}${end}`;
  }
  if (sel.list === 'sites') {
    const s = l.sites.find((o) => o.id === q.id)!;
    return `<h2>Site</h2>${row('Kind', select(`${at}.kind`, s.kind, ['gold', 'stone', 'wood', 'iron', 'mana'].map((k) => [k, cap(k)])))}${row('Held by', select(`${at}.owner`, s.owner, sides, 'number'))}${place}${uses}${end}`;
  }
  if (sel.list === 'companies') {
    const c = l.companies.find((o) => o.id === q.id)!, band = isBand(c.front);
    return `<h2>Company</h2>${row('Name', input(`${at}.name`, c.name, 'placeholder="Picked at random"'))}${row('Side', select(`${at}.owner`, c.owner, sides, 'number'))}${row('Troops', select(`${at}.front`, c.front, troops))}
      ${band ? row('How many', input(`${at}.size`, c.size, 'min="1" max="12"')) : `${row('With', select(`${at}.support.0`, c.support[0] ?? '', support, 'null'))}${row('And', select(`${at}.support.1`, c.support[1] ?? '', support, 'null'))}`}${row('Health ×', input(`${at}.tough`, c.tough ?? 1, `min="${TOUGH.min}" max="${TOUGH.max}" step="0.25"`))}
      ${row('Group', input(`${at}.group`, c.group, 'list="ed-groups" placeholder="None"'))}<p class="ed-hint">Triggers speak of companies by group. Several companies can share one.</p>
      ${c.owner === 1 ? tick(`${at}.free`, c.free, "Crimson's general may command it") + '<p class="ed-hint">Otherwise it stands here until a trigger orders it.</p>' : ''}${place}${uses}${end}${names(l, 'group')}`;
  }
  const a = l.areas.find((o) => o.id === q.id)!;
  return `<h2>Area</h2>${row('Name', input(`${at}.name`, a.name))}${place}<div class="ed-pair">${row('Wide', input(`${at}.w`, a.w, `min="1" max="${l.w - a.x}"`))}${row('High', input(`${at}.h`, a.h, `min="1" max="${l.h - a.y}"`))}</div>
    <p class="ed-hint">Areas are for triggers. The player never sees them. Drag a corner to change the size.</p>${uses}${end}`;
}

const FIELD_OF: Partial<Record<Pick['list'], Field['kind']>> = { towns: 'town', sites: 'site', areas: 'area', companies: 'group' };
/** Triggers that speak of something on the map. */
function usedBy(l: Level, p: Pick): Trigger[] {
  const kind = FIELD_OF[p.list], key = p.list === 'companies' ? l.companies.find((c) => c.id === p.id)?.group : p.id;
  return key ? l.triggers.filter((t) => rules(t).some(([r, type]) => type.fields.some((f) => f.kind === kind && r[f.key] === key))) : [];
}
const rules = (t: Trigger): [Rule, RuleType][] => [...t.when.map((r): [Rule, RuleType] => [r, CONDITIONS[r.type]]), ...t.then.map((r): [Rule, RuleType] => [r, ACTIONS[r.type]])];
/** Everything on the map that a trigger speaks of, so that the map can light it up. Groups are marked `group:name`. */
export function spokenOf(t: Trigger | undefined): Set<string> {
  const out = new Set<string>();
  if (t) for (const [r, type] of rules(t)) for (const f of type.fields) {
    const v = r[f.key];
    if (v && (f.kind === 'area' || f.kind === 'town' || f.kind === 'site')) out.add(String(v));
    if (v && f.kind === 'group') out.add(`group:${v}`);
  }
  return out;
}

const names = (l: Level, kind: 'group' | 'flag' | 'counter') => `<datalist id="ed-${kind}s">${namesIn(l, kind).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`;

// ---------------------------------------------------------------- triggers

/** What a condition or action says, in one line. */
export function sentence(l: Level, r: Rule, table: Record<string, RuleType>): string {
  const type = table[r.type];
  if (r.type === 'say') return `${r.speaker ? `${r.speaker}: ` : ''}“${String(r.text).slice(0, 60)}${String(r.text).length > 60 ? '…' : ''}”`;
  return type.says.replace(/\{(\w+)\}/g, (_, key: string) => { const f = type.fields.find((q) => q.key === key)!; return r[key] === '' ? '…' : shown(l, f, r[key]); });
}
function shown(l: Level, f: Field, v: string | number | boolean): string {
  const find = (list: { id: string }[], name: (q: never) => string) => { const q = list.find((o) => o.id === v); return q ? name(q as never) : 'something gone'; };
  switch (f.kind) {
    case 'side': return SIDES[v as PlayerId];
    case 'area': return find(l.areas, (q: { name: string }) => q.name || 'Area');
    case 'town': return find(l.towns, (q: { name: string }) => q.name || 'Unnamed');
    case 'site': return find(l.sites, siteName as never);
    case 'goal': return find(l.goals, (q: { text: string }) => `“${q.text}”`);
    case 'trigger': return find(l.triggers, (q: { name: string }) => `“${q.name || 'Unnamed'}”`);
    case 'troops': case 'support': case 'soldier': return UNITS[v as 'footman'].label;
    case 'building': return BUILDINGS[v as BuildingType].label;
    case 'choice': return f.options!.find((o) => o[0] === v)?.[1] ?? '';
    default: return String(v);
  }
}

export function triggersHtml(l: Level, open: string | null): string {
  const t = l.triggers.find((q) => q.id === open);
  if (t) return triggerHtml(l, t);
  return `<h2>Triggers</h2><p class="ed-hint">A trigger waits until its conditions hold, then carries out its actions in order.</p>
    <ol class="ed-triggers">${l.triggers.map((q, i) => `<li class="${q.on ? '' : 'off'}"><button class="ed-trigger" data-act="trigger:${q.id}"><b>${esc(q.name || 'Unnamed')}</b>
      <small>${q.on ? '' : 'Starts off. '}When ${q.when.length ? esc(q.when.map((r) => sentence(l, r, CONDITIONS)).join(q.any ? ', or ' : ', and ')) : 'the battle starts'}</small><small>${q.then.length ? `Then ${esc(q.then.map((r) => sentence(l, r, ACTIONS)).join('; '))}` : 'Does nothing yet'}</small></button>
      <span class="ed-order"><button data-act="movetrigger:${q.id}:-1" aria-label="Move up"${i ? '' : ' disabled'}>↑</button><button data-act="movetrigger:${q.id}:1" aria-label="Move down"${i < l.triggers.length - 1 ? '' : ' disabled'}>↓</button></span></li>`).join('')}</ol>
    <button class="btn primary" data-act="addtrigger">New trigger</button>`;
}

function triggerHtml(l: Level, t: Trigger): string {
  const at = `triggers.${t.id}`;
  return `<button class="ed-link" data-act="trigger:">← All triggers</button>
    ${row('Name', input(`${at}.name`, t.name))}
    ${tick(`${at}.on`, t.on, 'On from the start')}
    <div class="ed-line">${tick(`${at}.repeat`, t.repeat !== null, 'Repeats')}${t.repeat === null ? '' : `<label class="ed-inline">at most every ${input(`${at}.repeat`, t.repeat, 'min="0" max="36000"')} seconds</label>`}</div>
    <h3>When ${t.when.length > 1 ? select(`${at}.any`, String(t.any), [['false', 'all of these hold'], ['true', 'any of these holds']], 'bool', 'How many conditions are needed') : ''}</h3>
    ${t.when.length ? '' : '<p class="ed-hint">No conditions, so it fires as the battle starts.</p>'}
    ${t.when.map((r, i) => ruleHtml(l, r, CONDITIONS, `${at}.when`, i, t.when.length)).join('')}${adder('when', CONDITIONS, 'Add a condition…')}
    <h3>Then, in order</h3>${t.then.map((r, i) => ruleHtml(l, r, ACTIONS, `${at}.then`, i, t.then.length)).join('')}${adder('then', ACTIONS, 'Add an action…')}
    <div class="ed-buttons"><button data-act="copytrigger">Copy trigger</button><button data-act="droptrigger">Delete trigger</button></div>
    ${names(l, 'group')}${names(l, 'flag')}${names(l, 'counter')}`;
}
const adder = (list: string, table: Record<string, RuleType>, text: string) => `<select class="ed-add" data-add="${list}" aria-label="${text}"><option value="">${text}</option>${options(Object.entries(table).map(([k, t]) => [k, t.label]), '')}</select>`;

function ruleHtml(l: Level, r: Rule, table: Record<string, RuleType>, list: string, i: number, n: number): string {
  const type = table[r.type], at = `${list}.${i}`, short = list.endsWith('when') ? 'when' : 'then';
  return `<div class="ed-rule"><div class="ed-rule-head"><select data-set="${at}" data-type="${short}" aria-label="Kind">${options(Object.entries(table).map(([k, t]) => [k, t.label]), r.type)}</select>
    <span class="ed-order"><button data-act="moverule:${short}:${i}:-1" aria-label="Move up"${i ? '' : ' disabled'}>↑</button><button data-act="moverule:${short}:${i}:1" aria-label="Move down"${i < n - 1 ? '' : ' disabled'}>↓</button><button data-act="droprule:${short}:${i}" aria-label="Remove">✕</button></span></div>
    ${type.fields.length ? `<div class="ed-fields">${type.fields.filter((f) => !f.when || f.when(r)).map((f) => fieldHtml(l, f, r[f.key], `${at}.${f.key}`)).join('')}</div>` : ''}${type.hint ? `<p class="ed-hint">${esc(type.hint)}</p>` : ''}</div>`;
}

function fieldHtml(l: Level, f: Field, v: string | number | boolean, at: string): string {
  const wrap = (body: string, wide = false) => `<label class="ed-field${wide ? ' wide' : ''}">${f.label ? `<span>${esc(f.label)}</span>` : ''}${body}</label>`;
  const ids = (list: { id: string }[], name: (q: never) => string, what: string) => {
    const all: Choices = [['', `Choose ${what}…`], ...list.map((q): [string, string] => [q.id, name(q as never)])];
    if (!all.some(([id]) => id === v)) all.push([String(v), '(gone)']);
    return wrap(select(at, String(v), all, 'text', f.label || what));
  };
  switch (f.kind) {
    case 'number': return wrap(input(at, +v, `min="${f.min}" max="${f.max}"${f.label ? '' : ' aria-label="Number"'}`));
    case 'yes': return tick(at, !!v, f.label);
    case 'long': return wrap(`<textarea data-set="${at}" data-type="text" maxlength="600" rows="3" aria-label="${esc(f.label || 'Words')}">${esc(String(v))}</textarea>`, true);
    case 'choice': return wrap(select(at, String(v), f.options!, 'text', f.label || 'Choice'));
    case 'side': return wrap(select(at, +v, sides, 'number', f.label || 'Side'));
    case 'troops': return wrap(select(at, String(v), troops));
    case 'support': return wrap(select(at, String(v), support));
    case 'soldier': return wrap(select(at, String(v), ALL.units.map((t) => [t, UNITS[t].label]), 'text', 'Soldier'));
    case 'building': return wrap(select(at, String(v), ALL.buildings.map((t) => [t, BUILDINGS[t].label]), 'text', 'Building'));
    case 'area': return ids(l.areas, (q: { name: string }) => q.name || 'Area', 'an area');
    case 'town': return ids(l.towns, (q: { name: string }) => q.name || 'Unnamed', 'a settlement');
    case 'site': return ids(l.sites, siteName as never, 'a site');
    case 'goal': return ids(l.goals, (q: { text: string }) => q.text || 'No words yet', 'an objective');
    case 'trigger': return ids(l.triggers, (q: { name: string }) => q.name || 'Unnamed', 'a trigger');
    case 'group': case 'flag': case 'counter': return wrap(input(at, String(v), `list="ed-${f.kind}s" placeholder="${cap(f.kind)}${f.blank ? ', if any' : ' name'}" aria-label="${esc(f.label || cap(f.kind))}"`));
    default: return wrap(input(at, String(v), f.blank ? 'placeholder="Optional"' : ''));
  }
}

// ---------------------------------------------------------------- objectives, the level itself, mistakes

export function goalsHtml(l: Level): string {
  return `<h2>Objectives</h2><p class="ed-hint">Shown to the player in a corner of the screen. They change nothing by themselves: use triggers to open them, mark them done and end the battle.</p>
    ${l.goals.map((q) => `<div class="ed-rule">${input(`goals.${q.id}.text`, q.text, 'placeholder="What the player should do" aria-label="Objective"')}<div class="ed-line">${tick(`goals.${q.id}.hidden`, q.hidden, 'Hidden at first')}${tick(`goals.${q.id}.optional`, q.optional, 'Optional')}<button data-act="dropgoal:${q.id}">Delete</button></div></div>`).join('')}
    <button class="btn primary" data-act="addgoal">New objective</button>`;
}

export function levelHtml(l: Level, others: string[]): string {
  return `<h2>Level</h2>${row('Name', input('level.name', l.name))}
    <label class="ed-field wide"><span>What the player reads before marching</span><textarea data-set="level.about" data-type="text" maxlength="600" rows="3">${esc(l.about)}</textarea></label>
    ${row('In the campaign', select('level.region', l.region ?? '', [['', 'Not used'], ...REALM.regions.map((r): [string, string] => [r.id, `The battle for ${r.name}`])], 'null'))}
    ${others.length ? `<p class="ed-hint ed-warn">${esc(others.join(', '))} ${others.length === 1 ? 'is' : 'are'} for the same region. Only one will be used.</p>` : ''}
    <h3>Ending</h3>${tick('level.conquest', l.conquest, 'Losing the last settlement loses the battle')}<p class="ed-hint">This holds for both sides. Without it, only triggers end the battle.</p>
    <h3>Crimson</h3>${tick('level.rival', l.rival, 'Its general plays from the start')}<p class="ed-hint">The general builds, recruits and attacks. Turn it off for a battle run by triggers alone.</p>
    <h3>Starting gold</h3><div class="ed-pair">${row('Azure', input('level.gold.0', l.gold[0], 'min="0" max="99999"'))}${row('Crimson', input('level.gold.1', l.gold[1], 'min="0" max="99999"'))}</div>
    <h3>What each side may use</h3>${locksHtml(l)}
    <h3>Field</h3><form data-form="resize" class="ed-pair">${row('Wide', `<input type="number" name="w" value="${l.w}" min="32" max="128">`)}${row('High', `<input type="number" name="h" value="${l.h}" min="24" max="96">`)}<button>Change size</button></form>
    <p class="ed-hint">The field grows or shrinks on the right and at the bottom.</p>`;
}

/** One row for each soldier and building, with a switch for each side. The two lists never affect each other. */
function locksHtml(l: Level): string {
  const name = (kind: keyof Level['locked'][0], t: string) => (kind === 'units' ? UNITS[t as 'footman'] : BUILDINGS[t as BuildingType]).label;
  return `<p class="ed-hint">Soldiers and buildings are locked separately. A soldier still needs the building that allows it. In the campaign, what the player has yet to unlock is locked here as well. Triggers can change all this during the battle.</p>
    ${KINDS.map((kind) => `<table class="ed-locks"><thead><tr><th>${kind === 'units' ? 'Soldiers' : 'Buildings'}</th><th>Azure</th><th>Crimson</th></tr></thead><tbody>${ALL[kind].map((t) => `<tr><th>${icon(t)}${name(kind, t)}</th>${[0, 1].map((side) => {
      const open = !(l.locked[side][kind] as string[]).includes(t);
      return `<td><button data-act="lock:${side}:${kind}:${t}" aria-pressed="${open}" aria-label="${name(kind, t)} for ${SIDES[side as PlayerId]}" class="${open ? 'open' : 'shut'}">${open ? 'Open' : 'Locked'}</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`).join('')}`;
}

export function checkHtml(list: Problem[]): string {
  if (!list.length) return '<h2>Check</h2><p>No mistakes found.</p><p class="ed-hint">This checks that the level fits together. Whether it is fun and fair, only a test can tell.</p>';
  return `<h2>Check</h2><ul class="ed-problems">${list.map((p, i) => `<li class="${p.bad ? 'bad' : ''}">${p.at ? `<button class="ed-link" data-act="problem:${i}">${esc(p.text)}.</button>` : `${esc(p.text)}.`}</li>`).join('')}</ul>`;
}
