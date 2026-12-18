import './saves.css';
import { type Rows, type Saved, type Slot, type SlotInfo, decode, download, erase, read, slotName, slots, write } from '../game/save';
import { language, tr } from '../i18n';
import { icon } from '../render/icons';
import { saveArt } from './saveart';
import { esc } from './text';

const when = (t: number) => new Date(t).toLocaleString(language() === 'en' ? [] : language(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export interface DeskHooks {
  /** What to save, or null where there is nothing to save, as on the title screen. */
  snapshot: (() => string) | null;
  load(s: Saved, from: Slot | 'file'): void;
  say(text: string, tone: 'good' | 'bad' | ''): void;
  /** The list changed and should be drawn again. */
  changed(): void;
}

/** The list of saves and everything its buttons do. Used during a match, on the world map and on the title screen. */
export class SaveDesk {
  private rows: Rows = slots();
  private armed: { key: string; t: number } | null = null;
  constructor(private o: DeskHooks) {}

  html(): string {
    const saving = !!this.o.snapshot;
    const row = (slot: Slot, info: SlotInfo | null): string => {
      const own = slot === 'auto' || slot === 'last', name = slotName(slot);
      if (!info && (!saving || own)) return '';
      const btn = (act: string, label: string) => `<button type="button" class="btn" data-act="${act}:${slot}" aria-label="${tr(label)} ${name}">${tr(label)}</button>`;
      return `<li class="save-row${info ? '' : ' empty'}${info?.broken ? ' broken' : ''}">${saveArt(!info ? 'empty' : info.broken ? 'broken' : info.battle ? 'battle' : 'map')}<span class="save-slot">${name}</span>
        <span class="save-info">${info ? `<b>${esc(info.title)}</b><small>${esc(info.detail)}${info.savedAt ? tr`. ${when(info.savedAt)}` : ''}</small>` : `<small><i>${tr('Empty')}</i></small>`}</span>
        <span class="save-acts">${info && !info.broken ? btn('load', 'Load') : ''}${saving && !own ? btn('save', info ? 'Replace' : 'Save') : ''}${info ? btn('erase', 'Delete') : ''}</span></li>`;
    };
    const list = this.rows.map((r) => row(r.slot, r.info)).join('');
    return `${list ? `<ul class="save-list">${list}</ul>` : `<p class="panel-sub">${tr('Nothing is saved in this browser yet.')}</p>`}
      <div class="save-files">${saving ? `<button type="button" class="btn" data-act="export">${icon('tofile')}${tr('Save to a file')}</button>` : ''}<button type="button" class="btn" data-act="import">${icon('fromfile')}${tr('Load from a file')}</button></div>`;
  }

  /** Handles a button from the list. False if the button is not one of them. */
  act(verb: string, arg: string | undefined): boolean {
    const slot = arg as Slot, name = slotName(slot).toLowerCase();
    switch (verb) {
      case 'save': if (!this.rows.find((r) => r.slot === slot)?.info || this.sure(`save${slot}`, tr`Click again to replace ${name}`)) this.saveTo(slot); return true;
      case 'load': if (!this.o.snapshot || this.sure(`load${slot}`, tr('Click again to leave this and load the saved one'))) this.open(() => read(slot), slot); return true;
      case 'erase': if (this.sure(`erase${slot}`, tr`Click again to delete ${name}`)) { erase(slot); this.refresh(); } return true;
      case 'export': if (this.o.snapshot) download(this.o.snapshot()); return true;
      case 'import': void pickFile().then((t) => this.open(() => decode(t), 'file')); return true;
      default: return false;
    }
  }

  saveTo(slot: Slot): void {
    const problem = write(slot, this.o.snapshot!());
    this.o.say(problem ?? tr`Saved: ${name(slot)}`, problem ? 'bad' : 'good');
    this.refresh();
  }
  /** Read the saves again, as when the list is opened. */
  reopen(): void { this.rows = slots(); }
  private refresh(): void { this.rows = slots(); this.o.changed(); }
  private open(get: () => Saved | null, from: Slot | 'file'): void {
    try { const s = get(); if (s) this.o.load(s, from); else this.refresh(); } catch (e) { this.o.say((e as Error).message, 'bad'); }
  }
  /** Buttons that lose something need a second click soon after the first. */
  private sure(key: string, ask: string): boolean {
    const now = performance.now();
    if (this.armed?.key === key && now - this.armed.t < 3000) { this.armed = null; return true; }
    this.armed = { key, t: now };
    this.o.say(ask, '');
    return false;
  }
}
const name = (slot: Slot) => slotName(slot).toLowerCase();

/** Ask for a save file. Resolves to its text, or never if the player cancels. */
function pickFile(): Promise<string> {
  return new Promise((done, failed) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => { const f = input.files?.[0]; if (f) f.text().then(done, failed); };
    input.click();
  });
}
