import type { Game } from '../game/game';
import type { OrderMarkerKind } from '../render/contract';
import { UNITS } from '../sim/data';
import type { Company, SoldierType } from '../sim/types';
import { type Effect, type Playing, sound } from './index';

type Kind = 'line' | 'rider' | 'archer' | 'mage' | 'priest' | 'assassin' | 'worker';
type Reply = 'Select' | 'March' | 'Attack' | 'Back' | 'Tired';
const KINDS: Partial<Record<SoldierType, Kind>> = {
  footman: 'line', spearman: 'line', shieldbearer: 'line', militia: 'line', brigand: 'line', lancer: 'rider', archer: 'archer', mage: 'mage', priest: 'priest',
  assassin: 'assassin', settler: 'worker', engineer: 'worker',
};
/** Who would answer for a soldier. Captains leave it to their men, and beasts say nothing. */
export const kindOf = (t: SoldierType): Kind | undefined => KINDS[UNITS[t].eliteOf ?? t];

/** What a company does when it is clicked too often. `null` is a silence, and the joke is that nothing comes. */
type Step = { name: Effect; pan?: number } | null;
const JOKES: Record<Kind, Step[]> = {
  line: [{ name: 'jokeLine' }], rider: [{ name: 'horseLaugh' }], archer: [{ name: 'jokeArcher' }], mage: [{ name: 'jokeMage' }], priest: [{ name: 'jokePriest' }],
  assassin: [{ name: 'jokeShh' }, null, { name: 'jokeWhisper', pan: 1 }], worker: [{ name: 'jokeWorker' }],
};
/** Seconds without a click before a company forgets it was pestered; clicks it answers as usual, and then wearily; how often all of them hum instead. */
const REST = 5, PATIENT = 3, WEARY = 2, TOGETHER = 0.05;

/** Counts how often the same company is clicked without being given anything to do, and says what it has to say about that. */
export class Patience {
  private company = -1;
  private clicks = 0;
  private joke = 0;
  private until = -99;
  constructor(private readonly roll: () => number = Math.random) {}
  /** `ids` were clicked at `now`, in seconds. */
  click(ids: readonly number[], kinds: readonly Kind[], now: number): 'Select' | 'Tired' | Step {
    if (!ids.includes(this.company) || now > this.until) { this.company = ids[0]; this.clicks = this.joke = 0; }
    this.clicks++;
    this.until = now + REST;
    if (this.clicks <= PATIENT) return 'Select';
    if (this.clicks <= PATIENT + WEARY || !kinds.length) return 'Tired';
    if (this.roll() < TOGETHER) return { name: 'jokeChord' };
    const turn: ('Tired' | Step)[] = [...new Set(kinds)].flatMap((k) => JOKES[k]);
    // With a single joke to tell, they draw breath between two tellings.
    if (turn.length === 1) turn.push('Tired');
    return turn[this.joke++ % turn.length];
  }
  /** A click while they are still at it changes nothing, and neither does the time it takes. */
  wait(until: number): void { this.until = Math.max(this.until, until + REST); }
  /** They have something to do. */
  reset(): void { this.company = -1; }
}

/** What the player's soldiers say when they are picked out and given orders. One of them speaks at a time. */
export class Answers {
  private readonly patience = new Patience();
  private now: { it: Playing; order: boolean; began: number } | null = null;
  private speaker: Kind | null = null;
  private cried = -99;
  constructor(private readonly g: Game, private readonly pan: (c: Company) => number) {}

  private kinds = (list: Company[]): Kind[] => list.flatMap((c) => c.soldiers.map((s) => kindOf(s.type)).filter((k): k is Kind => !!k));
  private say(name: Effect, order: boolean, { delay = 0, pan = 0 } = {}): void {
    this.now?.it.stop();
    const it = sound.play(name, { delay, pan });
    this.now = it && { it, order, began: performance.now() / 1000 };
  }
  private get talking(): boolean { return !!this.now && performance.now() / 1000 < this.now.began + this.now.it.seconds; }

  selected(ids: readonly number[]): void {
    const list = this.g.selection(), kinds = this.kinds(list), now = performance.now() / 1000;
    // Whoever is speaking in the corner is not talked over. Fast clicks do not pile up.
    if (!kinds.length || sound.speaking || !sound.volume('voices')) return;
    if (this.talking) { this.patience.wait(this.now!.began + this.now!.it.seconds); return; }
    if (this.now && now - this.now.began < 0.8) return;
    const what = this.patience.click(ids, kinds, now), pan = this.pan(list[0]) * 0.5;
    if (what === null) return;
    if (what === 'Select' || what === 'Tired') {
      if (what === 'Select') this.speaker = kinds[Math.floor(Math.random() * kinds.length)];
      const who = this.speaker && kinds.includes(this.speaker) ? this.speaker : kinds[0];
      this.say(`${who}${what}`, false, { delay: 0.06, pan });
      if (who === 'rider' && Math.random() < 0.4) sound.play('horseSnort', { delay: 0.5, pan, gain: 0.7, gap: 4 });
    } else this.say(what.name, false, { pan: what.pan ?? pan });
    if (this.now) this.patience.wait(now + this.now.it.seconds);
  }

  ordered(order: OrderMarkerKind): void {
    this.patience.reset();
    const list = this.g.selection(), kinds = this.kinds(list), now = performance.now() / 1000;
    if (!kinds.length || sound.speaking || !sound.volume('voices')) return;
    // An order cuts short what was said on being picked out, but not the answer to an order just before it.
    if (this.now?.order && (this.talking || now - this.now.began < 1)) return;
    const who = this.speaker && kinds.includes(this.speaker) ? this.speaker : kinds[Math.floor(Math.random() * kinds.length)], pan = this.pan(list[0]) * 0.5;
    const reply: Reply = order === 'attack' ? 'Attack' : order === 'withdraw' ? 'Back' : 'March';
    this.say(`${who}${reply}`, true, { delay: 0.14, pan });
    // One of them calls, and then they all do. Workers and lone assassins are not the sort.
    if (reply !== 'Attack' || now - this.cried < 8 || kinds.every((k) => k === 'worker' || k === 'assassin')) return;
    this.cried = now;
    sound.play(kinds.length < 5 ? 'cryFew' : kinds.length < 15 ? 'cryCompany' : 'cryHost', { delay: 0.6, pan });
  }
}
