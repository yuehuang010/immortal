import './talk.css';
import places from '../render/assets/heads.json';
import { asset } from '../render/assets';
import { tr } from '../i18n';
import { icon } from '../render/icons';
import { esc } from './text';

/** Which painted face speaks for a name in a level or a story page. Anyone else is a soldier. */
const FACES: [RegExp, Who][] = [[/\bharl\b/i, 'harl'], [/\bmaud\b/i, 'maud'], [/^you$|\bprince\b/i, 'prince'], [/town|folk|villager|\bwoman\b/i, 'townsfolk']];
type Who = keyof typeof places;
export const faceOf = (speaker: string): Who => FACES.find(([name]) => name.test(speaker))?.[1] ?? 'soldier';

type Mouth = 'shut' | 'eh' | 'ah' | 'oh';
/** What the mouth does while a text is spoken: each shape, and the second at which it ends. */
export function speech(text: string): { shape: Mouth; until: number }[] {
  const out: { shape: Mouth; until: number }[] = [];
  let t = 0;
  const add = (shape: Mouth, seconds: number) => { t += seconds; const last = out.at(-1); if (last?.shape === shape) last.until = t; else out.push({ shape, until: t }); };
  const cry = /[!！]/.test(text);
  for (const word of text.split(/\s+/)) {
    // Chinese: one opening of the mouth for each character, and a rest at each mark.
    if (/\p{Script=Han}/u.test(word)) {
      for (const c of word) {
        if (/\p{Script=Han}/u.test(c)) { add(cry && c.charCodeAt(0) % 3 === 0 ? 'ah' : c.charCodeAt(0) % 3 === 1 ? 'oh' : 'eh', 0.15); add('shut', 0.05); }
        else if (/[。！？…—]/.test(c)) add('shut', 0.3); else if (/[，、；：]/.test(c)) add('shut', 0.18);
      }
      continue;
    }
    // The widest mouth is for long words and cries; used for every a, it looks like shouting. One opening for each run of vowels, with the lips meeting on m, b and p.
    for (const [part] of word.toLowerCase().matchAll(/[aeiouy]+|[mbp]+|[^aeioumbpy\s]+/g)) {
      if (/^[mbp]/.test(part)) add('shut', 0.06);
      else if (/^[aeiouy]/.test(part)) add(/^a/.test(part) && (cry || word.length > 5) ? 'ah' : /^[ou]/.test(part) ? 'oh' : 'eh', 0.13);
      else if (/[a-z0-9]/.test(part)) add('eh', 0.05);
    }
    add('shut', /[.!?…]["')]*$/.test(word) ? 0.38 : /[,;:]$/.test(word) ? 0.2 : 0.06);
  }
  return out;
}

let picture: HTMLImageElement | null = null;
/** A painted face that speaks: one picture, with the mouth and the eyes painted over it as they change. */
export class Face {
  private said: ReturnType<typeof speech> = [];
  private raised: [number, number][] = [];
  private t = 0;
  private blink = 1.5;
  private shown = '';
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private canvas: HTMLCanvasElement, private who: Who) {
    if (!picture) { picture = new Image(); picture.src = asset('heads'); }
    [canvas.width, canvas.height] = [places[who].base[2], places[who].base[3]];
    this.draw();
  }
  /** Start speaking. Returns how many seconds it takes. */
  say(text: string): number {
    this.said = speech(text); this.t = 0;
    // Brows go up at the start, and for a question or a cry.
    const end = this.said.at(-1)?.until ?? 0;
    this.raised = [[0.1, 0.8], ...(/[?!？！]["')”]*$/.test(text) ? [[Math.max(0.8, end - 1.4), end] as [number, number]] : [])];
    return end;
  }
  frame(dt: number): void { this.t += dt; this.blink -= dt; if (this.blink < -0.13) this.blink = 2 + Math.random() * 3.5; this.draw(); }
  private draw(): void {
    if (!picture?.complete) return;
    const quiet = this.still.matches, mouth = quiet ? 'shut' : this.said.find((s) => this.t < s.until)?.shape ?? 'shut';
    const eyes = quiet ? 'open' : this.blink < 0 ? 'blink' : this.raised.some(([a, b]) => this.t >= a && this.t < b) ? 'brows' : 'open';
    if (this.shown === mouth + eyes) return;
    this.shown = mouth + eyes;
    const g = this.canvas.getContext('2d')!, place = places[this.who], [x, y, w, h] = place.base;
    g.clearRect(0, 0, w, h);
    g.drawImage(picture, x, y, w, h, 0, 0, w, h);
    // Patches are cut with soft edges, so they lie on the face without a seam.
    for (const part of [mouth, eyes] as const) if (part !== 'shut' && part !== 'open') { const [u, v, pw, ph, l, t] = place[part]; g.drawImage(picture, u, v, pw, ph, l, t, pw, ph); }
  }
}

type Line = { speaker: string; text: string };
/** The speaker in the corner of a battle. The fight goes on, and each line leaves by itself once there was time to read it. */
export class Talk {
  private line: Line | null = null;
  private face: Face | null = null;
  private left = 0;
  private gone = 0;
  /** The player moved onto this line to keep it. A pointer that merely lay there already does not count. */
  private kept = false;
  constructor(private el: HTMLElement) {
    el.addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) this.kept = true; });
    el.addEventListener('pointerleave', () => { this.kept = false; });
  }
  /** Show `line`. True once it has been said. `hold` stops the clock. */
  update(dt: number, line: Line | null, hold: boolean): boolean {
    const { el } = this;
    if (line !== this.line) {
      this.line = line;
      this.kept = false;
      if (line) {
        const who = line.speaker && faceOf(line.speaker), words = tr(line.text);
        el.innerHTML = `${who ? '<canvas class="talk-face" aria-hidden="true"></canvas>' : ''}<div class="talk-words" role="status">${line.speaker ? `<h3>${esc(tr(line.speaker))}</h3>` : ''}${words.split('\n').map((t) => `<p>${esc(t)}</p>`).join('')}</div>
          <button data-act="heard" aria-label="${tr('Next')}">${icon('fast')}<span class="key">Enter</span></button>`;
        el.classList.toggle('faceless', !who);
        this.face = who ? new Face(el.querySelector('canvas')!, who) : null;
        // Long enough to read at an easy pace, however short the line.
        this.left = Math.max(2.4, (this.face?.say(words) ?? speech(words).at(-1)?.until ?? 0) + 1.1);
        el.hidden = false;
      }
      this.gone = 0;
    }
    // The next line often follows in a moment, so the window does not close at once.
    if (!line) { if (!el.hidden && (this.gone += dt) > 0.5) el.hidden = true; else this.face?.frame(dt); return false; }
    if (hold) return false;
    this.face?.frame(dt);
    if (this.kept) return false;
    return (this.left -= dt) <= 0;
  }
}
