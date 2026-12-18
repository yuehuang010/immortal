import { Band } from './band';
import { EFFECTS, type Effect, type Recipe, kindsOf, version } from './effects';
import { PIECES, type PieceName } from './score';
import { LOOP_RATE, RATE, dice, loop } from './synth';
import { SPEAKERS } from './speakers';
import { speak as harl } from './voice-harl';
import { PLACES } from './wild';

export type { Effect } from './effects';
/** The three things a player can turn up and down. */
export type Dial = 'music' | 'effects' | 'voices';
const KEY = 'immortal.volume', START: Record<Dial, number> = { music: 0.6, effects: 0.8, voices: 0.8 };
/** How loud each is with its dial all the way up, set so that neither drowns the other. */
const TOP: Record<Dial, number> = { music: 1.1, effects: 0.95, voices: 0.95 };
/** At most this many effects at once, and this many seconds between two of a kind. */
const CROWD = 26, GAP = 0.04;
/** The battle pieces, one per battle, always in this order. Where the turn has got to is kept, so the next visit carries on. */
export const BATTLES = ['field', 'field2', 'field3', 'field4'] as const satisfies readonly PieceName[];
const TURN = 'immortal.battleMusic';
/** Who has a voice, by the name of their painted face. Anyone else speaks in silence. */
const VOICES: Record<string, (text: string, seed: number) => Float32Array> = { harl, ...SPEAKERS };
/** Places that can be heard, such as a river. */
export type Place = keyof typeof PLACES;
/** A sound under way: how long it lasts from now, and a way to cut it short. */
export interface Playing { seconds: number; stop(): void }
/** The same line always sounds the same. */
export const lineSeed = (text: string): number => [...text].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 99991, 7);
const isBattle = (p: PieceName | null): boolean => (BATTLES as readonly (PieceName | null)[]).includes(p);

function stored(): Record<Dial, number> {
  const out = { ...START };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<Dial, unknown>>;
    for (const d of ['music', 'effects', 'voices'] as const) { const v = kept[d]; if (typeof v === 'number' && v >= 0 && v <= 1) out[d] = v; }
  } catch { /* storage unavailable */ }
  return out;
}

/**
 * Everything that is heard goes through here. Browsers allow no sound until the player has clicked or pressed a key, so until `wake` it only
 * remembers what should be playing. Where there is no sound at all, every call does nothing.
 */
class Sound {
  private ctx: AudioContext | null = null;
  private band: Band | null = null;
  private buses: Record<Dial, GainNode> | null = null;
  private duck: GainNode | null = null;
  private wind: GainNode | null = null;
  private readonly places = new Map<Place, { gain: GainNode; pan: StereoPannerNode }>();
  private nearby: Partial<Record<Place, { gain: number; pan: number }>> = {};
  private readonly made = new Map<Effect, AudioBuffer[]>();
  private readonly last = new Map<Effect, number>();
  private playing = 0;
  private levels: Record<Dial, number> | null = null;
  private piece: PieceName | null = null;
  private outdoors = false;
  private still = false;
  private hot = 0;
  private bird = 4;
  private turn: number | null = null;
  private voice: { who: string; text: string; buffer: AudioBuffer; source: AudioBufferSourceNode | null; offset: number; began: number } | null = null;

  volume(d: Dial): number { return (this.levels ??= stored())[d]; }
  setVolume(d: Dial, v: number): void {
    this.volume(d); this.levels![d] = v;
    try { localStorage.setItem(KEY, JSON.stringify(this.levels)); } catch { /* storage unavailable */ }
    if (this.ctx) this.buses![d].gain.setTargetAtTime(this.gain(d), this.ctx.currentTime, 0.03);
  }
  /** The ear hears loudness in steps, not by amounts, so half way on the dial is a quarter of the strength. */
  private gain = (d: Dial) => this.volume(d) ** 2 * TOP[d];

  /** Call this from a click or a key press. */
  wake(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    if (typeof AudioContext === 'undefined') return;
    const ctx = this.ctx = new AudioContext({ latencyHint: 'interactive' }), node = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // Thirty swords at once must not crackle.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 10; limit.attack.value = 0.002; limit.release.value = 0.16;
    limit.connect(ctx.destination);
    this.buses = { music: node(this.gain('music'), limit), effects: node(this.gain('effects'), limit), voices: node(this.gain('voices'), limit) };
    this.duck = node(this.under(), this.buses.music);
    this.band = new Band(ctx, this.duck);
    this.band.fight(this.hot, 0.01);
    document.addEventListener('visibilitychange', () => void (document.hidden ? ctx.suspend() : ctx.resume()));
    setInterval(() => { if (ctx.state === 'running') this.band!.write(); }, 120);
    this.wind = node(0, this.buses.effects);
    void this.prepare();
    void this.tune();
  }
  private readonly breathe = () => new Promise<void>((r) => setTimeout(r, 4));
  /** Make the effects ahead of time, a few at a go, so that the first blow of a battle does not stall it. */
  private async prepare(): Promise<void> {
    for (const name of Object.keys(EFFECTS) as Effect[]) for (let n = 1; n <= kindsOf(name); n++) { this.buffers(name, n); await this.breathe(); }
    // Wind over open ground: low, soft and slowly coming and going.
    const { ctx } = this, r = dice(5), s = ctx!.createBufferSource(), b = ctx!.createBuffer(1, 65536, LOOP_RATE), gust = ctx!.createGain(), slow = ctx!.createOscillator(), deep = ctx!.createGain();
    b.getChannelData(0).set(loop((f) => Math.exp(-(Math.log(f / 420) ** 2) / 1.1) / Math.sqrt(f), r));
    s.buffer = b; s.loop = true; s.playbackRate.value = 0.8; gust.gain.value = 0.6; slow.frequency.value = 0.07; deep.gain.value = 0.35;
    slow.connect(deep); deep.connect(gust.gain); s.connect(gust); gust.connect(this.wind!); s.start(); slow.start();
    for (const name of Object.keys(PLACES) as Place[]) {
      await this.breathe();
      const data = PLACES[name].make(dice(11)), q = ctx!.createBufferSource(), k = ctx!.createBuffer(1, data.length, LOOP_RATE), gain = ctx!.createGain(), pan = ctx!.createStereoPanner();
      k.getChannelData(0).set(data);
      q.buffer = k; q.loop = true; gain.gain.value = 0; q.connect(gain); gain.connect(pan); pan.connect(this.buses!.effects); q.start();
      this.places.set(name, { gain, pan });
    }
  }
  /** The versions of a sound made so far, and at least `least` of them. */
  private buffers(name: Effect, least = 1): AudioBuffer[] {
    let out = this.made.get(name);
    if (!out) this.made.set(name, out = []);
    while (out.length < least) { const d = version(name, out.length), b = this.ctx!.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); out.push(b); }
    return out;
  }

  play(name: Effect, { gain = 1, pan = 0, delay = 0, gap = GAP }: { gain?: number; pan?: number; delay?: number; gap?: number } = {}): Playing | null {
    const { ctx } = this, dial = (EFFECTS[name] as Recipe).dial ?? 'effects';
    if (!ctx || ctx.state !== 'running' || gain < 0.02 || !this.volume(dial) || this.playing >= CROWD) return null;
    const at = ctx.currentTime + delay, before = this.last.get(name) ?? -9;
    if (Math.abs(at - before) < gap) return null;
    this.last.set(name, at);
    const all = this.buffers(name), s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = all[Math.floor(Math.random() * all.length)];
    // Voices differ already, and a man at another speed is another man.
    if (kindsOf(name) > 1 && dial === 'effects') s.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.value = gain; p.pan.value = Math.max(-1, Math.min(1, pan));
    s.connect(g); g.connect(p); p.connect(this.buses![dial]);
    this.playing++;
    s.onended = () => { this.playing--; p.disconnect(); };
    s.start(at);
    return { seconds: delay + s.buffer.duration, stop: () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.015); s.stop(ctx.currentTime + 0.08); } };
  }

  /** `who` says `text`, in place of whatever was being said. Asking again for the line being said changes nothing. */
  speak(who: string, text: string): void {
    const { ctx } = this, make = VOICES[who];
    if (this.voice?.who === who && this.voice.text === text) return;
    this.quiet();
    if (!ctx || !make) return;
    const data = make(text, lineSeed(text)), buffer = ctx.createBuffer(1, data.length, RATE);
    buffer.getChannelData(0).set(data);
    this.voice = { who, text, buffer, source: null, offset: 0, began: 0 };
    this.hold(false);
  }
  get speaking(): boolean { return !!this.voice?.source; }
  /** Stop speaking. */
  quiet(): void { const v = this.voice; this.voice = null; if (v?.source) { v.source.stop(); this.lower(); } }
  /** Keep the voice where it is while the game waits, as the mouth does, and go on from there. */
  hold(held: boolean): void {
    const { voice: v, ctx } = this;
    if (!v || !ctx) return;
    if (held && v.source) { v.offset += ctx.currentTime - v.began; const s = v.source; v.source = null; s.stop(); this.lower(); return; }
    if (held || v.source) return;
    if (v.offset >= v.buffer.duration) { this.voice = null; return; }
    const s = ctx.createBufferSource();
    s.buffer = v.buffer; s.connect(this.buses!.voices);
    s.onended = () => { s.disconnect(); if (this.voice === v && v.source === s) { this.voice = null; this.lower(); } };
    v.source = s; v.began = ctx.currentTime;
    this.lower();
    s.start(ctx.currentTime, v.offset);
  }

  /** What to play from now on, and whether wind and birds belong to it. Asking for what is playing already changes nothing. */
  scene(piece: PieceName | null, outdoors = false): void {
    this.outdoors = outdoors;
    // A battle asks for 'field' all the way through; only a new one moves on to the next piece.
    if (piece === 'field') { if (isBattle(this.piece)) return; piece = this.nextBattle(); }
    if (piece === this.piece) return;
    this.piece = piece;
    if (this.ctx) void this.tune();
  }
  private nextBattle(): PieceName {
    if (this.turn === null) { this.turn = 0; try { this.turn = Math.max(0, Math.floor(Number(localStorage.getItem(TURN)))) || 0; } catch { /* storage unavailable */ } }
    const piece = BATTLES[this.turn % BATTLES.length];
    this.turn = (this.turn + 1) % BATTLES.length;
    try { localStorage.setItem(TURN, String(this.turn)); } catch { /* storage unavailable */ }
    return piece;
  }
  /** What is meant to be playing. */
  get current(): PieceName | null { return this.piece; }
  private async tune(): Promise<void> {
    const { band, piece } = this;
    if (!piece) { band!.stop(1.5); return; }
    // A victory or a defeat is made ready while the old piece plays on.
    if (await band!.ready(piece, this.breathe) && piece === this.piece) band!.start(piece);
  }
  /** How much of a fight is in sight, from 0 to 1. */
  fight(hot: number): void { if (hot !== this.hot) { this.hot = hot; this.band?.fight(hot, hot ? 1.5 : 5); } }
  /** Soft while the game waits. */
  hush(still: boolean): void { if (still !== this.still) { this.still = still; this.lower(); } }
  /** How far the music is turned down: a lot while the game waits, a little while someone speaks. */
  private under = (): number => (this.still ? 0.45 : 1) * (this.voice?.source ? 0.7 : 1);
  private lower(): void { if (this.ctx) this.duck!.gain.setTargetAtTime(this.under(), this.ctx.currentTime, 0.3); }

  /** What can be heard from where the player is looking: how near, 0 to 1, and on which side. */
  around(nearby: Partial<Record<Place, { gain: number; pan: number }>>): void { this.nearby = nearby; }

  /** Once a frame: the land is heard unless there is a fight, or the game waits. */
  update(dt: number): void {
    if (!this.wind || this.ctx!.state !== 'running') return;
    const open = this.outdoors && !this.still;
    this.wind.gain.setTargetAtTime(open ? (this.hot ? 0.06 : 0.16) : 0, this.ctx!.currentTime, 0.8);
    for (const [name, { gain, pan }] of this.places) {
      const near = this.nearby[name];
      gain.gain.setTargetAtTime(open && near ? near.gain * PLACES[name].level * (this.hot ? 0.45 : 1) : 0, this.ctx!.currentTime, 0.8);
      if (near) pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, near.pan)), this.ctx!.currentTime, 0.5);
    }
    if (!open || this.hot) return;
    this.bird -= dt;
    if (this.bird <= 0) { this.bird = 5 + Math.random() * 14; this.play('bird', { gain: 0.4 + Math.random() * 0.6, pan: Math.random() * 1.6 - 0.8 }); }
  }
}
export const sound = new Sound();
/** For the workbench scripts: every piece there is. */
export const pieceNames = Object.keys(PIECES) as PieceName[];
