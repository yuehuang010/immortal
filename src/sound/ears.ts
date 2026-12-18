import type { Game } from '../game/game';
import { known } from '../render/vision';
import { inCombat } from '../sim/commands';
import { UNITS } from '../sim/data';
import { TICKS_PER_SECOND, type GameEvent, type Soldier } from '../sim/types';
import { type Effect, sound } from './index';

/** What lands on plate rings, what lands on leather thuds. */
const PLATE = 4;

/** Turns what happens in a battle into sound, as heard from where the player is looking. Nothing out of the player's sight makes a noise. */
export class Ears {
  private wait = 0;
  private steps = 0;
  private cool = 0;
  private chosen: ReadonlySet<number> = new Set();
  private town: number | null = null;
  private alarm = -99;
  private walkers: Soldier[] = [];
  constructor(private readonly g: Game) {
    g.onTick = () => this.hear(g.world.events);
    g.onOrder = (kind) => sound.play(kind === 'attack' ? 'charge' : kind === 'withdraw' ? 'back' : 'march');
  }

  /** How loud a place on the field is, and on which side. Beyond the edge of the window it fades, and from high up everything is softer. */
  private from(x: number, y: number): { gain: number; pan: number } {
    const { camera: c, width, height } = this.g.view, sx = (x - c.x) * c.zoom / (width / 2), sy = (y - c.y) * c.zoom / (height / 2);
    const out = Math.max(0, Math.abs(sx) - 1, Math.abs(sy) - 1);
    return { gain: Math.max(0, 1 - out * 2.2) * Math.min(1.1, Math.max(0.4, Math.sqrt(c.zoom / 38))), pan: sx * 0.7 };
  }
  private at(name: Effect, x: number, y: number, delay = 0, gain = 1): void {
    const { g } = this;
    if (!known(g.world, g.view, x, y, true)) return;
    const f = this.from(x, y);
    sound.play(name, { gain: f.gain * gain, pan: f.pan, delay: delay / TICKS_PER_SECOND / (g.speed || 1) });
  }

  private hear(events: GameEvent[]): void {
    const { g } = this, me = g.me;
    // A hit tells who was struck, which says what it sounds like.
    let who: Map<number, Soldier> | null = null;
    const soldier = (id: number) => (who ??= new Map(g.world.companies.flatMap((c) => c.soldiers.map((s) => [s.id, s])))).get(id);
    let flying: 'arrow' | 'ember' = 'arrow';
    for (const e of events) switch (e.type) {
      // The hit it will make comes right after it in the list.
      case 'projectile': flying = e.kind; this.at(e.kind === 'ember' ? 'ember' : 'bow', e.x, e.y); break;
      case 'hit': {
        const s = soldier(e.soldierId), plate = !!s && UNITS[s.type].armor >= PLATE && UNITS[s.type].cls !== 'beast';
        this.at(e.delay ? (flying === 'ember' ? 'burn' : 'arrow') : e.heavy ? 'smash' : plate ? (e.soldierId + g.world.tick) % 3 ? 'clash' : 'shield' : (e.soldierId + g.world.tick) % 3 ? 'thud' : 'clash', e.x, e.y, e.delay, e.heavy && !e.delay ? 0.6 : 1);
        break;
      }
      case 'heal': this.at('heal', e.x, e.y); break;
      case 'death': this.at('fall', e.x, e.y, e.delay); break;
      case 'settlementHit': {
        this.at('crash', e.x, e.y, e.delay, 0.8);
        // The bell is for the player's own town, wherever they are looking, and not over and over.
        if (g.world.settlements.find((s) => s.id === e.settlementId)?.owner === me && g.world.tick - this.alarm > 30 * TICKS_PER_SECOND) { this.alarm = g.world.tick; sound.play('alarm'); }
        break;
      }
      case 'settlementCaptured': if (e.to === me) sound.play('taken'); else if (e.from === me) sound.play('fallen'); break;
      case 'bounty': if (e.owner === me) sound.play('coins'); break;
      case 'goal': sound.play(e.state === 'failed' ? 'failed' : 'chime'); break;
      case 'unlock': if (e.side === me && e.open) sound.play('chime'); break;
      case 'rout': case 'rally': case 'companyLost': case 'companyMustered': case 'companyReady': case 'siteClaimed': case 'outpostBegun': case 'outpostBuilt': case 'outpostGone':
      case 'buildingDone': case 'settlementUpgraded': case 'settlementFounded': case 'supplyRestored': if (e.owner === me) sound.play(NEWS[e.type]); break;
    }
  }

  /** Once a frame. */
  listen(dt: number): void {
    const { g } = this, { world: w, view: v } = g, over = w.winner !== null;
    sound.scene(over ? (w.winner === g.me ? 'won' : 'lost') : 'field', true);
    sound.hush(!g.speed && !over);
    if ([...g.selected].some((id) => !this.chosen.has(id))) sound.play('select');
    this.chosen = new Set(g.selected);
    if (v.selectedSettlement !== this.town) { this.town = v.selectedSettlement; if (this.town !== null) sound.play('page'); }
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 0.2;
      // The music turns at once when the player's own companies fight, and only slowly back.
      const fighting = !over && w.companies.some((c) => c.owner === g.me && inCombat(c));
      this.cool = fighting ? 7 : this.cool - 0.2;
      sound.fight(this.cool > 0 && !over ? 1 : 0);
      this.walkers = g.speed && !over ? w.companies.flatMap((c) => (c.soldiers.some((s) => s.anim === 'walk') && this.from(c.x, c.y).gain > 0.1 ? c.soldiers.filter((s) => s.anim === 'walk' && known(w, v, s.x, s.y, true)) : [])) : [];
    }
    // Feet, picked at random among those in sight: more of them sound like more, up to a crowd.
    if (!this.walkers.length) return;
    this.steps += dt * Math.min(16, 1.5 + this.walkers.length * 0.7) * Math.sqrt(g.speed);
    for (; this.steps >= 1; this.steps--) { const s = this.walkers[Math.floor(Math.random() * this.walkers.length)], f = this.from(s.x, s.y); sound.play(UNITS[s.type].cls === 'cavalry' ? 'hoof' : 'step', { gain: f.gain * (0.6 + Math.random() * 0.4), pan: f.pan, delay: Math.random() * 0.05, gap: 0.015 }); }
  }
}
const NEWS = {
  rout: 'rout', rally: 'rally', companyLost: 'lost', companyMustered: 'muster', companyReady: 'horn', siteClaimed: 'pick', outpostBegun: 'hammer', outpostBuilt: 'bell', outpostGone: 'crash',
  buildingDone: 'hammer', settlementUpgraded: 'bell', settlementFounded: 'bell', supplyRestored: 'bell',
} satisfies Partial<Record<GameEvent['type'], Effect>>;
