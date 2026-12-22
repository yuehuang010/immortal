// Small pieces every screen on the HUD layer shares.
import { LANGUAGES, language, tr } from '../i18n';
import { type Dial, sound } from '../sound';
import { DIFFICULTY, type Difficulty } from '../sim/ai';
import type { ScrollMode } from '../game/wheel';

/** Metal gradients the icons and the muster table refer to by name. One copy has to be on the page. */
export const METALWORK = `<svg class="metalwork" width="0" height="0" aria-hidden="true">
        <defs>
          <linearGradient id="gilt" x2="28%" y2="100%">
            <stop stop-color="#fff2b3"/><stop offset=".36" stop-color="#ffde86"/>
            <stop offset=".49" stop-color="#fff6be"/><stop offset=".54" stop-color="#dfa24d"/>
            <stop offset="1" stop-color="#ffdc7e"/>
          </linearGradient>
          <linearGradient id="intaglio" x2="0%" y2="100%">
            <stop stop-color="#190900"/><stop offset="1" stop-color="#803b0c"/>
          </linearGradient>
        </defs>
      </svg>`;

/** Shows the `data-tip` text of whatever is under the pointer or focused. */
export function showTips(root: HTMLElement, signal: AbortSignal): void {
  const box = document.createElement('div');
  box.className = 'tooltip';
  box.hidden = true;
  root.append(box);
  const show = (e: Event) => {
    const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-tip]');
    box.hidden = !el;
    if (!el) return;
    box.textContent = el.dataset.tip!;
    const r = el.getBoundingClientRect(), t = box.getBoundingClientRect();
    // Over the whole set of orders, so that it hides none of them.
    const top = (el.closest('.commands') ?? el).getBoundingClientRect().top;
    box.style.left = `${Math.min(innerWidth - t.width - 8, Math.max(8, r.left + r.width / 2 - t.width / 2))}px`;
    box.style.top = `${top > t.height + 14 ? top - t.height - 8 : r.bottom + 8}px`;
  };
  root.addEventListener('pointerover', show, { signal });
  root.addEventListener('focusin', show, { signal });
  root.addEventListener('pointerleave', () => (box.hidden = true), { signal });
  signal.addEventListener('abort', () => box.remove());
}

/** One line of settings: its name on the left, what can be chosen on the right. Lines under each other share their columns. */
const pref = (name: string, body: string, says = ''): string => `<div class="pref" role="group" aria-label="${name}"><b>${name}</b><div class="pref-picks">${body}</div>${says ? `<small>${says}</small>` : ''}</div>`;
const pick = (act: string, label: string, on: boolean, more = ''): string => `<button type="button" class="pick${on ? ' active' : ''}" aria-pressed="${on}" data-act="${act}"${more}><span>${label}</span></button>`;

/** Choosing how strong Crimson is. Its buttons act as `difficulty:easy` and so on. `says` adds a line on what the choice does. */
export const difficultyPicker = (now: Difficulty, says = true): string => pref(tr('Difficulty'), (Object.keys(DIFFICULTY) as Difficulty[]).map((d) => pick(`difficulty:${d}`, tr(DIFFICULTY[d].label), d === now)).join(''), says ? tr(DIFFICULTY[now].says) : '');

const SCROLLING = [['auto', 'Automatic', 'Touchpads pan, mouse wheels zoom.'], ['pan', 'Always pan', 'Scrolling moves the map. Pinch to zoom.'], ['zoom', 'Always zoom', 'Scrolling zooms the map.']] as const;
/** What scrolling does on the battlefield. Its buttons act as `scroll:auto` and so on. */
export const scrollPicker = (now: ScrollMode): string => pref(tr('Scrolling'), SCROLLING.map(([m, label]) => pick(`scroll:${m}`, tr(label), m === now)).join(''), tr(SCROLLING.find(([m]) => m === now)![2]));

/**
 * How loud the music, the effects and the voices are. It is an element of its own, because the screens around it are drawn again and again from text,
 * and a dial must not be swapped for a new one while it is being turned.
 */
export const volumeDials = (): string => `<volume-dials lang="${language()}"></volume-dials>`;
if (typeof customElements !== 'undefined' && !customElements.get('volume-dials')) customElements.define('volume-dials', class extends HTMLElement {
  connectedCallback(): void {
    const percent = (d: Dial) => Math.round(sound.volume(d) * 100);
    this.innerHTML = ([['music', tr('Music')], ['effects', tr('Sound effects')], ['voices', tr('Voices')]] as const).map(([d, label]) => `<label class="pref"><b>${label}</b><input type="range" min="0" max="100" step="5" name="${d}" value="${percent(d)}" style="--at: ${percent(d)}%" /><output>${percent(d)}</output></label>`).join('');
    this.oninput = (e) => {
      const el = e.target as HTMLInputElement, d = el.name as Dial;
      sound.setVolume(d, +el.value / 100);
      el.style.setProperty('--at', `${el.value}%`);
      (el.nextElementSibling as HTMLOutputElement).value = el.value;
    };
    // Let go of it, and hear how loud that is.
    this.onchange = (e) => { const d = (e.target as HTMLInputElement).name; if (d === 'effects') sound.play('clash'); else if (d === 'voices') sound.speak('harl', tr('Now we have an army, not a crowd.')); };
  }
});

/** Choosing the language, each by its own name. Its buttons act as `language:en` and so on. */
export const languagePicker = (): string => pref(tr('Language'), Object.entries(LANGUAGES).map(([l, { name }]) => pick(`language:${l}`, name, l === language(), ` lang="${l}"`)).join(''));

/** How to play, in groups, each line a thing to do or to know. */
const GUIDE: [string, string[]][] = [
  ['Orders', [
    '<b>Select</b> with click or drag; Shift adds. Units stay selected until you pick others, press <b>Esc</b>, or double-click open ground.',
    '<b>Right-click</b> (two-finger click) to march or attack a settlement.',
    '<b>Hold Shift</b> as you right-click to give orders in turn. A company that stops on a site waits there until it is claimed, then goes on.',
    '<b>In combat</b> a company takes no orders except two. <b>Withdraw</b> leaves in order but is hurt more on the way. <b>Rout</b> breaks ranks and runs home faster, and nobody listens until they rally.',
    '<b>Move the map</b> with two fingers and pinch to zoom, or use WASD and the mouse wheel.',
  ]],
  ['Combat', [
    '<b>Win</b> by completing the objectives at the top right. In a single match, take every Crimson settlement.',
    '<b>Towns and armies fight on sight.</b> A company that comes close to an enemy or free settlement attacks it, then carries on. Withdraw to call it off.',
    '<b>Watch morale.</b> A company at zero runs for home. Pull it out before then, and strike enemies from behind.',
    '<b>Militia</b> stay inside your settlements and come out only when an enemy attacks.',
  ]],
  ['Towns and supply', [
    '<b>Grow.</b> Click your settlement to build, muster companies and expand it.',
    '<b>Upgrade buildings.</b> Click a finished building to choose one of three paths: sell what is spare for gold, make more, or train better soldiers. Elites need the last one, which opens later in the campaign.',
    '<b>Muster.</b> The captain appears as soon as you pay. Soldiers then join one by one while the company stays in supply.',
    '<b>Mind supply.</b> Inside your border, companies show a green <b>+</b>: recruits join, wounds heal and losses are replaced there. Hold <b>V</b> to see the border.',
    '<b>Raids cut supply.</b> A settlement that is struck supplies nobody until the attack ends and it is repaired to 80%. A captured one must be repaired too.',
    '<b>Claim sites.</b> Clear the guards, then stand a company on the site for five seconds. A site gives goods, not supply.',
    '<b>Outposts.</b> Engineers build them in open country, to supply companies and hold ground with a few militia. Each costs stone as upkeep. An enemy destroys them and cannot take them over.',
  ]],
  ['Saving', ['The match saves itself every minute and when you leave. Open the menu for more saves, or to keep one as a file.']],
];
const KEYS: [string, string][] = [
  ['Space', 'Pause'], ['+ −', 'Speed'], ['E', 'March'], ['R', 'Withdraw'], ['T', 'Rout'], ['X', 'Hold'], ['F', 'Found or build'],
  ['G', 'All armies'], ['Ctrl 1–9', 'Keep as a group'], ['Shift 1–9', 'Add to a group'], ['1–9', 'Select a group, twice to go there'], ['Tab', 'Next company'], ['H', 'Home'], ['V', 'Show supply'], ['B', 'Design companies'], ['M', 'Menu'], ['Ctrl S / ⌘S', 'Save'], ['?', 'Help'],
];
/** The whole guide. It is long, so whoever shows it scrolls it between a title and a way out that stay put. */
export const guide = (): string => `<nav class="guide-nav" aria-label="${tr('How to play')}">${[...GUIDE.map(([head]) => head), 'Keys'].map((head) => `<button type="button" data-jump="${head}">${tr(head)}</button>`).join('')}</nav><div class="guide" tabindex="0">${GUIDE.map(([head, lines]) => `<section data-part="${head}"><h3>${tr(head)}</h3><ul>${lines.map((l) => `<li>${tr(l)}</li>`).join('')}</ul></section>`).join('')}
  <section data-part="Keys"><h3>${tr('Keys')}</h3><dl>${KEYS.map(([k, does]) => `<div><dt>${tr(k)}</dt><dd>${tr(does)}</dd></div>`).join('')}</dl></section></div>`;

// The headings above the guide lead to its parts.
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  const to = (e.target as HTMLElement).closest?.<HTMLElement>('[data-jump]')?.dataset.jump, box = document.querySelector('.guide'), part = to && box?.querySelector(`[data-part="${to}"]`);
  if (box && part) box.scrollTop += part.getBoundingClientRect().top - box.getBoundingClientRect().top - 4;
});
