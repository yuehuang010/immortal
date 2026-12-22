import './talk.css';
import places from '../render/assets/heads.json';
import { type Sheet, load } from '../render/assets';
import { tr } from '../i18n';
import { icon } from '../render/icons';
import { esc } from './text';
import { speech } from '../sound/speech';
import { type Effect, type Playing, sound } from '../sound';

/** Which painted face speaks for a name in a level or a story page. Anyone else is a soldier. */
const FACES: [RegExp, Who][] = [[/\bharl\b/i, 'harl'], [/\bmaud\b/i, 'maud'], [/^you$|\bprince\b/i, 'prince'], [/town|folk|villager|\bwoman\b/i, 'townsfolk'], [/\brodric\b|^(the )?king$/i, 'rodric']];
type Who = keyof typeof places;
export const faceOf = (speaker: string): Who => FACES.find(([name]) => name.test(speaker))?.[1] ?? 'soldier';

/** What each does when the player keeps clicking on their face: raise a brow first, then something of their own. */
const POKED: Record<Who, (Effect | null)[]> = {
  harl: [null, 'harlGrunt', 'harlSigh'], maud: [null, 'maudCough'], prince: [null, 'princeLaugh'], townsfolk: [null, 'townsfolkTut'], soldier: [null, 'soldierSir'], rodric: [null],
};

let picture: Sheet | null = null, asked = false;
/** A painted face that speaks: one picture, with the mouth and the eyes painted over it as they change. */
export class Face {
  private said: ReturnType<typeof speech> = [];
  private raised: [number, number][] = [];
  private t = 0;
  private blink = 1.5;
  private shown = '';
  private pokes = 0;
  private poked = -99;
  private answer: Playing | null = null;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private canvas: HTMLCanvasElement, private who: Who) {
    if (!asked) { asked = true; load('heads').then((sheet) => (picture = sheet), () => (asked = false)); }
    [canvas.width, canvas.height] = [places[who].base[2], places[who].base[3]];
    // The face is for clicking on. Anywhere else in the box goes on to the next line.
    canvas.addEventListener('click', (e) => { e.stopPropagation(); this.poke(); });
    this.draw();
  }
  private poke(): void {
    const now = performance.now() / 1000;
    if (this.answer && now < this.poked + this.answer.seconds) return;
    this.raised.push([this.t, this.t + 0.7]);
    // While they speak, a look is all there is time for.
    if (this.t < (this.said.at(-1)?.until ?? 0)) return;
    if (now > this.poked + (this.answer?.seconds ?? 0) + 5) this.pokes = 0;
    const name = POKED[this.who][this.pokes++ % POKED[this.who].length];
    this.poked = now;
    this.answer = name && sound.play(name);
  }
  /** Start speaking. Returns how many seconds it takes. */
  say(text: string): number {
    this.said = speech(text); this.t = 0;
    sound.speak(this.who, text);
    // Brows go up at the start, and for a question or a cry.
    const end = this.said.at(-1)?.until ?? 0;
    this.raised = [[0.1, 0.8], ...(/[?!？！]["')”]*$/.test(text) ? [[Math.max(0.8, end - 1.4), end] as [number, number]] : [])];
    return end;
  }
  frame(dt: number): void { this.t += dt; this.blink -= dt; if (this.blink < -0.13) this.blink = 2 + Math.random() * 3.5; this.draw(); }
  private draw(): void {
    if (!picture) return;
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
          <button data-act="heard" >${tr('Next')}<span class="key">Enter</span></button>`;
        el.classList.toggle('faceless', !who);
        if (!who) sound.quiet();
        this.face = who ? new Face(el.querySelector('canvas')!, who) : null;
        // Long enough to read at an easy pace, however short the line.
        this.left = Math.max(2.4, (this.face?.say(words) ?? speech(words).at(-1)?.until ?? 0) + 1.1);
        el.hidden = false;
      }
      this.gone = 0;
    }
    // The next line often follows in a moment, so the window does not close at once.
    if (!line) { sound.quiet(); if (!el.hidden && (this.gone += dt) > 0.5) el.hidden = true; else this.face?.frame(dt); return false; }
    sound.hold(hold);
    if (hold) return false;
    this.face?.frame(dt);
    if (this.kept) return false;
    return (this.left -= dt) <= 0;
  }
}
