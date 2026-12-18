import { INSTRUMENTS, build, keyFor } from './instruments';
import { PIECES, type Layer, type Note, type PieceName, type Voice, hertz } from './score';
import { dice } from './synth';

/** How far ahead notes are handed to the browser, in seconds. */
const AHEAD = 0.6;
const LEVEL: Record<PieceName, number> = { realm: 0.75, field: 0.75, field2: 0.75, field3: 0.75, field4: 0.75, won: 0.85, lost: 0.86 };
/** The battle pieces have a fight layer, and are held under a ceiling while it plays. */
const battle = (name: PieceName): boolean => name.startsWith('field');

/** A layer's two ways out: straight, and by way of the hall. */
interface Way { dry: GainNode; wet: GainNode }
/** A piece being played, with everything set up for it. */
interface Stage {
  name: PieceName; started: number;
  /** Next note of each part. */
  next: number[];
  out: GainNode; layers: Record<Layer, Way>;
  seats: Map<Voice, GainNode[]>;
}

/** Plays the pieces, one at a time, on instruments it builds the first time each is needed. Works the same into the speakers and into a file. */
export class Band {
  private readonly echo: AudioBuffer;
  private readonly kept = new Map<string, AudioBuffer>();
  private turn = 0;
  private now: Stage | null = null;
  private hot = 0;

  constructor(private readonly ctx: BaseAudioContext, private readonly out: AudioNode) {
    // The hall is noise dying away, duller as it goes. It must run at the speaker's own rate, which is not the same on every computer.
    const rate = ctx.sampleRate;
    this.echo = ctx.createBuffer(2, rate * 2.2, rate);
    for (const side of [0, 1]) {
      const d = this.echo.getChannelData(side), r = dice(77 + side);
      let dull = 0;
      for (let i = 0; i < d.length; i++) { const t = i / rate; dull += (r() * 2 - 1 - dull) * (0.5 * Math.exp(-t * 1.6) + 0.06); d[i] = t < 0.012 ? 0 : dull * Math.exp(-t * 3.1); }
    }
  }
  private gain(value: number, to: AudioNode): GainNode { const g = this.ctx.createGain(); g.gain.value = value; g.connect(to); return g; }

  /** Get the instruments a piece needs, a sound at a time so that nothing stands still. False if another piece was asked for meanwhile. */
  async ready(name: PieceName, breathe: () => Promise<void> = async () => {}): Promise<boolean> {
    const turn = ++this.turn;
    for (const { voice, notes } of PIECES[name].parts) for (const key of new Set(notes.map((n) => keyFor(voice, n.pitch)))) {
      const id = voice + key;
      if (this.kept.has(id)) continue;
      const data = build(voice, key), b = this.ctx.createBuffer(1, data.length, INSTRUMENTS[voice].rate);
      b.getChannelData(0).set(data);
      this.kept.set(id, b);
      await breathe();
      if (turn !== this.turn) return false;
    }
    return true;
  }

  start(name: PieceName, at = this.ctx.currentTime + 0.1): void {
    this.stop(1.2);
    const out = this.gain(1, this.gain(LEVEL[name], battle(name) ? this.ceiling() : this.out));
    const hall = this.ctx.createConvolver();
    const way = (v: number): Way => ({ dry: this.gain(v, out), wet: this.gain(v, hall) });
    hall.buffer = this.echo; hall.connect(out);
    this.now = { name, started: at, next: PIECES[name].parts.map(() => 0), out, layers: { calm: way(battle(name) ? this.calm() : 1), fight: way(this.hot) }, seats: new Map() };
    this.write();
  }

  // Allow peaks up to three times full scale into the curve so even coincident hits round off smoothly.
  private ceiling(): GainNode {
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = 3 * (i / 2048 - 1);
      return Math.abs(x) <= 0.5 ? x : Math.sign(x) * (0.5 + 0.4 * Math.tanh((Math.abs(x) - 0.5) / 0.4));
    });
    shaper.connect(this.out);
    return this.gain(1 / 3, shaper);
  }

  /** Die away over this many seconds. */
  stop(seconds: number): void {
    if (!this.now) return;
    const { out } = this.now, t = this.ctx.currentTime;
    out.gain.setValueAtTime(1, t); out.gain.linearRampToValueAtTime(0, t + seconds);
    setTimeout(() => out.disconnect(), seconds * 1000 + 300);
    this.now = null;
  }

  private calm = () => 1 - 0.14 * this.hot;
  /** How much of a fight there is, from 0 to 1. */
  fight(hot: number, over = 1.2): void {
    if (hot === this.hot) return;
    this.hot = hot;
    if (!this.now || !battle(this.now.name)) return;
    const { calm, fight } = this.now.layers;
    for (const [way, v] of [[calm, this.calm()], [fight, hot]] as const) for (const g of [way.dry, way.wet]) g.gain.setTargetAtTime(v, this.ctx.currentTime, over / 3);
  }

  /** Hand over the notes that are due soon. Call it a few times a second; `until` is for writing a whole piece at once. */
  write(until = this.ctx.currentTime + AHEAD): void {
    const { now } = this;
    if (!now) return;
    const piece = PIECES[now.name], beat = 60 / piece.bpm;
    // Schedule the muted notes too. A fight can begin halfway through a pulse or its release.
    piece.parts.forEach(({ voice, layer, notes }, p) => {
      for (let n = notes[now.next[p]]; n && now.started + n.at * beat < until; n = notes[++now.next[p]]) this.play(now, voice, layer, n, now.started + n.at * beat, beat);
    });
    const end = now.started + piece.length * beat + (piece.rest ?? 4);
    if (until < end) return;
    if (piece.rest === null) {
      if (this.ctx.currentTime >= end) this.stop(0.5);
    } else {
      now.started = end;
      now.next.fill(0);
    }
  }

  // Spread the pad with two independent starts in the same loop. Keep the low end in the middle.
  private seats(on: Stage, voice: Voice, layer: Layer): GainNode[] {
    const kept = on.seats.get(voice);
    if (kept) return kept;
    const { pan, hall, gain } = INSTRUMENTS[voice], { dry, wet } = on.layers[layer];
    const positions = voice === 'pad' ? [-0.7, 0.7] : [pan];
    const seats = positions.map((position) => {
      const p = this.ctx.createStereoPanner();
      p.pan.value = position;
      p.connect(dry);
      p.connect(this.gain(hall, wet));
      return this.gain(gain / Math.sqrt(positions.length), p);
    });
    on.seats.set(voice, seats);
    return seats;
  }

  private play(on: Stage, voice: Voice, layer: Layer, { pitch, length, loud, at }: Note, when: number, beat: number): void {
    const i = INSTRUMENTS[voice], key = keyFor(voice, pitch), buffer = this.kept.get(voice + key);
    if (!buffer) return;
    const r = dice(Math.round(at * 64) * 31 + pitch * 7 + voice.length);
    const t = Math.max(this.ctx.currentTime, when + r() * 0.009), ends = t + length * beat;
    const level = loud * (0.94 + r() * 0.12);
    for (const seat of this.seats(on, voice, layer)) {
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = buffer;
      s.playbackRate.value = hertz(pitch) / hertz(key);
      s.loop = i.holds;
      if (voice === 'pulse') {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.Q.value = -3;
        f.frequency.setValueAtTime(1800 * loud, t);
        f.frequency.exponentialRampToValueAtTime(330, ends);
        s.connect(f);
        f.connect(g);
      } else s.connect(g);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + Math.min(i.attack, length * beat / 2));
      g.gain.setValueAtTime(level, ends);
      g.gain.setTargetAtTime(0, ends, i.release / 3);
      g.connect(seat);
      s.start(t, i.holds ? r() * buffer.duration : 0);
      s.stop(ends + i.release * 2);
    }
  }
}
