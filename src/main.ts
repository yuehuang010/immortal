import './render/theme.css';
import { choose, tr } from './i18n';
import { Editor } from './editor/editor';
import { Game } from './game/game';
import { attachInput } from './game/input';
import { type Match, type Saved, type Slot, encode, erase, setAsideAutosave, setAsideForLink, slots, write } from './game/save';
import { levelFor } from './game/levels';
import { FULL, QUIET, attention, pacer } from './game/pace';
import { type ScrollMode, loadScrollMode, saveScrollMode } from './game/wheel';
import { dress } from './render/art';
import type { GameRenderer } from './render/contract';
import { icon } from './render/icons';
import { createRenderer } from './render/renderer';
import type { Difficulty } from './sim/ai';
import { BUILDINGS, UNITS } from './sim/data';
import { type Kit, TICKS_PER_SECOND } from './sim/types';
import type { Setup } from './sim/world';
import { sound } from './sound';
import { Ears } from './sound/ears';
import { difficultyPicker, guide, languagePicker, scrollPicker, volumeDials } from './ui/fittings';
import { Hud } from './ui/hud';
import { SaveDesk } from './ui/saves';
import { esc } from './ui/text';
import { WorldMap } from './ui/worldmap';
import { type Campaign, atOpening, conclude, march, newCampaign, nextBeat, region, spoils, whereEarned } from './world/campaign';
import { REALM } from './world/realm';

const viewport = document.getElementById('viewport')!;
const hudRoot = document.getElementById('hud')!;
let game: Game | null = null;
let hud: Hud | null = null;
let renderer: GameRenderer | null = null;
let ears: Ears | null = null;

const input = attachInput(() => game, viewport, {
  toggleDesigner: () => hud?.toggleDesigner(),
  closeModal: () => hud?.closeModal() ?? false,
  toggleHelp: () => hud?.toggleHelp(),
  toggleMenu: () => hud?.toggleMenu(),
  quickSave: () => hud?.quickSave(),
  heard: () => hud?.heard() ?? false,
  modalOpen: () => hud?.modalOpen() ?? false,
});

function stop(): void {
  hud?.dispose(); map?.dispose(); renderer?.destroy(); editor?.close();
  game = null; hud = null; map = null; renderer = null; ears = null;
  sound.fight(0); sound.hush(false); sound.around({});
  viewport.replaceChildren();
}

/** The campaign being played, if any. Between battles `map` is on screen; during one, `game` is. */
let campaign: Campaign | null = null;
let map: WorldMap | null = null;
/** The level editor, once it has been opened. It waits off screen while a level is tried out, and `testing` is set. */
let editor: Editor | null = null, editing = false, testing = false;
function edit(): void {
  stop();
  testing = false; editing = true;
  editor ??= new Editor({ leave: menu, test: (level, d) => { editing = false; testing = true; void start(level.seed, d, { level }); } });
  editor.open(hudRoot);
}

/** What a save made right now should hold. After a battle ends only the campaign is worth keeping. */
function snapshot(): string | null {
  if (game && !settled) return game.save(campaign);
  return campaign && encode({ difficulty: campaign.difficulty, campaign, match: null }, Date.now());
}
// Progress saves itself once a minute of play, on the world map after every change, and whenever the page is hidden or left.
let savedTick = -1, settled = false, warned = false;
/** A battle is being prepared. What is stored already is the truth until it is ready, so leaving now must not write over it. */
let preparing = false;
function autosave(): void {
  // Trying out a level must never replace a real game.
  if (testing || preparing) return;
  const json = game && !settled && game.world.tick === savedTick ? null : snapshot();
  if (!json) return;
  if (game) savedTick = game.world.tick;
  const problem = write('auto', json);
  if (problem && !warned) { warned = true; hud?.alert(problem, 'bad'); }
}
addEventListener('pagehide', autosave);
document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });

/** The match has a winner: a battle changes the campaign at once, so closing the page now loses nothing. */
function settle(won: boolean): void {
  settled = true;
  if (testing) return;
  if (campaign) { campaign = conclude(campaign, won, game?.world.script); autosave(); } else erase('auto');
}

async function start(seed: number, difficulty: Difficulty, setup: Setup = {}, match: Match | null = null): Promise<void> {
  stop();
  preparing = true;
  hudRoot.innerHTML = `<div class="start-screen"><div class="panel"><div class="panel-title">${tr('Preparing the field…')}</div></div></div>`;
  try {
    const r = createRenderer(), g = new Game(r, seed, difficulty, setup, match);
    await r.init(viewport, g.world);
    renderer = r; game = g; ears = new Ears(g);
    g.world.spared = invincible ? g.me : undefined;
    // The window may have changed size in the meantime.
    fit();
    preparing = false;
    settled = false; savedTick = -1;
    hud = new Hud(g, hudRoot, {
      restart: () => void start(seed, g.difficulty, setup), another: () => single(anyMap(), g.difficulty), difficulty: (d) => { if (campaign) campaign = { ...campaign, difficulty: d }; }, menu, load: (s, from) => void load(s, from), save: () => snapshot()!,
      battle: campaign?.battle ? { place: region(REALM, campaign.battle)!.name, unlocks: won(spoils(REALM, campaign, campaign.battle)), leave: () => { if (!settled) settle(false); showMap(); } } : null,
      earned: (kind, item) => (campaign ? whereEarned(REALM, campaign, kind, item) : tr('Not available yet')),
      test: testing ? { back: edit } : null,
    });
    if (match) hud.alert(tr('Match loaded'), 'good');
    autosave();
  } catch (err) {
    console.error(err);
    stop();
    preparing = false;
    hudRoot.innerHTML = `<div class="start-screen"><div class="panel"><div class="panel-title">${tr('The game could not start')}</div><p>${tr('This needs a browser with WebGL turned on. Details are in the console.')}</p><button class="btn primary" onclick="location.reload()">${tr('Reload')}</button></div></div>`;
  }
}

const won = (kit: Kit): { icon: string; name: string }[] => [...kit.units.map((t) => ({ icon: t, name: tr(UNITS[t].label) })), ...kit.buildings.map((b) => ({ icon: b, name: tr(BUILDINGS[b].label) }))];

function attack(id: string): void {
  const b = march(REALM, campaign!, id, levelFor(id));
  campaign = b.campaign;
  void start(b.seed, campaign.difficulty, b.setup);
}

/** A campaign with an opening battle begins in it, unless there is something to tell on the map first. */
function begin(): void {
  if (atOpening(REALM, campaign!) && !nextBeat(REALM, campaign!).beat) attack(REALM.opening!); else showMap();
}

function showMap(): void {
  stop();
  map = new WorldMap(hudRoot, REALM, campaign!, {
    changed: (c) => { campaign = c; autosave(); },
    march: attack,
    menu, save: () => snapshot()!, load: (s, from) => void load(s, from),
  });
  autosave();
}

/** Carry on from a save. What it takes over from stays available as "Match before". */
async function load(s: Saved, from: Slot | 'file'): Promise<void> {
  const leaving = !!game || !!map;
  autosave();
  if (leaving || from !== 'auto') setAsideAutosave();
  campaign = s.campaign;
  if (s.match) await start(s.match.world.seed, s.difficulty, {}, s.match); else showMap();
}

const anyMap = () => 1 + Math.floor(Math.random() * 9999);
function menu(): void {
  autosave();
  stop();
  campaign = null; editing = testing = false;
  front = { seed: anyMap(), opponent: 'normal' };
  title();
}
/** What has been filled in on the title screen and its settings. Both are drawn again often, so it is kept here. */
let front: { seed: number; opponent: Difficulty } = { seed: 1, opponent: 'normal' };
function title(): void {
  const last = slots().find((s) => s.slot === 'auto')!.info, resume = !!last && !last.broken;
  hudRoot.innerHTML = `<div class="start-screen"><div class="panel"><h1 class="panel-title">${tr('Immortal')}</h1>
    <p class="panel-sub">${tr('Command companies.')}<br>${tr('Hold the land that feeds them.')}</p>
    ${difficultyPicker(front.opponent, false)}
    <div class="start-choices">${resume ? `<button type="button" class="btn primary continue" data-act="load:auto">${tr('Continue')}</button>` : ''}
      <button type="button" class="btn${resume ? '' : ' primary'}" data-act="campaign">${tr('New campaign')}</button>
      <button type="button" class="btn" data-act="settings">${tr('Settings')}</button>
      <button type="button" class="btn" data-act="help">${tr('How to play')}</button></div>${last?.broken ? `<p class="load-error" role="alert">${tr('Your last game cannot be continued.')} ${esc(last.detail)}</p>` : ''}</div>
    <div class="dev-spot" data-act="dev" aria-hidden="true"></div></div>`;
}
/** Not for players: three quick clicks in the bottom right corner of the title screen open it. */
function developer(): void {
  hudRoot.innerHTML = page('Developer', `<div class="prefs"><div class="pref"><b>Cheats</b><div class="pref-picks"><label><input type="checkbox" name="invincible"${invincible ? ' checked' : ''} /> Invincible troops</label></div></div></div>`, 'title');
  hudRoot.querySelector('input[name=invincible]')!.addEventListener('change', (e) => { invincible = (e.target as HTMLInputElement).checked; });
}
/** Switched on the developer page, and forgotten when the page is reloaded. */
let invincible = false;
/** A page behind the title screen: all of them are as wide, and their way back is in the same place. */
const page = (name: string, body: string, back: string, also = ''): string => `<div class="start-screen"><form class="panel wide"><h2 class="panel-title">${tr(name)}</h2>
  ${body}<div class="page-foot"><button type="button" class="btn back" data-act="${back}">${icon('withdraw')}${tr('Back')} <span class="key">Esc</span></button>${also}</div></form></div>`;

/** Everything on the title screen that is not for starting to play at once. */
function settings(): void {
  hudRoot.innerHTML = page('Settings', `<div class="prefs">${languagePicker()}${volumeDials()}${scrollPicker(loadScrollMode())}
    <div class="pref"><b>${tr('Saves and levels')}</b><div class="pref-picks"><button type="button" class="btn" data-act="saves">${tr('Load a save')}</button><button type="button" class="btn" data-act="editor">${tr('Level editor')}</button></div></div>
    <div class="pref"><b>${tr('Single match')}</b><div class="pref-picks"><label>${tr('Map number')} <input name="seed" type="number" min="1" max="999999" value="${front.seed}" /></label><button class="btn" type="submit">${tr('Play')}</button></div>
      <small>${tr('The same number always gives the same map.')}</small></div></div>`, 'title');
  const seed = hudRoot.querySelector<HTMLInputElement>('input[name=seed]')!;
  seed.addEventListener('input', () => { front.seed = Number(seed.value) || front.seed; });
  hudRoot.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); single(front.seed, front.opponent); });
}
/** One match on a map of its own, with no campaign around it. */
function single(seed: number, difficulty: Difficulty): void {
  setAsideAutosave();
  void start(seed, difficulty);
}

/** Saves, reached from the settings. */
let desk: SaveDesk | null = null;
function saves(problem = ''): void {
  hudRoot.innerHTML = page('Load a save', `${desk!.html()}<p class="load-error" role="alert">${esc(problem)}</p>`, 'settings');
}
// Buttons on the title screens. The HUD and the world map handle their own.
hudRoot.addEventListener('click', (e) => {
  const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
  if (game || map || editing || !act) return;
  const [verb, arg] = act.split(':');
  desk ??= new SaveDesk({ snapshot: null, load: (s, from) => void load(s, from), say: saves, changed: () => saves() });
  if (desk.act(verb, arg)) return;
  if (verb === 'title') title();
  else if (verb === 'settings') settings();
  else if (verb === 'dev') { if (e.detail === 3) developer(); }
  else if (verb === 'language') { choose(arg); settings(); }
  else if (verb === 'scroll') { saveScrollMode(arg as ScrollMode); settings(); }
  else if (verb === 'difficulty') { front.opponent = arg as Difficulty; title(); }
  else if (verb === 'help') hudRoot.innerHTML = page('How to play', guide(), 'title');
  else if (verb === 'saves') { desk.reopen(); saves(); }
  else if (verb === 'editor') edit();
  else if (verb === 'campaign') { setAsideAutosave(); campaign = newCampaign(REALM, front.opponent); begin(); }
});

addEventListener('keydown', (e) => { if (e.code === 'Escape') hudRoot.querySelector<HTMLElement>('.start-screen .back')?.click(); });
/** Make the battlefield fill the window. */
function fit(): void {
  if (!game || !renderer) return;
  game.view.width = innerWidth; game.view.height = innerHeight;
  game.clampCamera();
  renderer.resize(innerWidth, innerHeight);
}
addEventListener('resize', fit);

/** Full pace in play. Slower while nothing moves that the player steers: on the title screen, paused, after the end, or with another window in front. */
const pace = { full: FULL }, busy = attention(window), wanted = pacer();
const still = () => !game || !game.speed || game.world.winner !== null || !document.hasFocus();
let last = performance.now();
function loop(now: number): void {
  requestAnimationFrame(loop);
  if (!wanted(now, still() && !busy() ? Math.min(QUIET, pace.full) : pace.full)) return;
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (game) {
    input.update(dt); game.frame(dt); hud?.update(dt); ears?.listen(dt);
    if (game.world.winner !== null && !settled) settle(game.world.winner === 0);
    else if (!settled && game.world.tick - savedTick >= 60 * TICKS_PER_SECOND) autosave();
  }
  // The level editor is a workshop, and quiet.
  else if (!preparing) sound.scene(editing ? null : 'realm', !!map);
  sound.update(dt);
}
// Browsers stay silent until the player does something.
for (const type of ['pointerdown', 'keydown'] as const) addEventListener(type, () => sound.wake(), { capture: true, passive: true });
addEventListener('click', (e) => { if ((e.target as HTMLElement).closest?.('button, summary, input[type=radio]')) sound.play('click'); }, true);
requestAnimationFrame(loop);

// ?seed=7&difficulty=hard starts straight away, which makes a map shareable.
const q = new URLSearchParams(location.search);
if (q.has('seed')) {
  const seed = Number(q.get('seed')) || 1, [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  setAsideForLink(seed, visit?.type === 'reload');
  void start(seed, (['easy', 'normal', 'hard'].includes(q.get('difficulty') ?? '') ? q.get('difficulty') : 'normal') as Difficulty);
} else { menu(); setTimeout(() => void dress().catch(() => {}), 400); }
if (import.meta.env.DEV) { Object.defineProperty(window, '__game', { get: () => game }); Object.assign(window, { __sound: sound, __pace: pace }); }
