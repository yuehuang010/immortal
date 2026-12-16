// Small pieces every screen on the HUD layer shares.
import { LANGUAGES, language, tr } from '../i18n';
import { DIFFICULTY, type Difficulty } from '../sim/ai';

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

/** Choosing how strong Crimson is, in the game menu. Its buttons act as `difficulty:easy` and so on. */
export const difficultyPicker = (now: Difficulty): string => `<div class="difficulty" role="group" aria-label="${tr('Difficulty')}"><b>${tr('Difficulty')}</b>
  <div class="designer-row">${(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => `<button type="button" class="pick${d === now ? ' active' : ''}" aria-pressed="${d === now}" data-act="difficulty:${d}"><span>${tr(DIFFICULTY[d].label)}</span></button>`).join('')}</div>
  <small>${tr(DIFFICULTY[now].says)}</small></div>`;

/** Choosing the language, each by its own name. Its buttons act as `language:en` and so on. */
export const languagePicker = (): string => `<div class="languages" role="group" aria-label="${tr('Language')}">${Object.entries(LANGUAGES).map(([l, { name }]) =>
  `<button type="button" class="pick${l === language() ? ' active' : ''}" aria-pressed="${l === language()}" data-act="language:${l}" lang="${l}"><span>${name}</span></button>`).join('')}</div>`;
