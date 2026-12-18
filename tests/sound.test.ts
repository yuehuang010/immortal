import { describe, expect, it } from 'vitest';
import { EFFECTS, type Effect, render } from '../src/sound/effects';
import { INSTRUMENTS, build, keyFor } from '../src/sound/instruments';
import { PIECES, hertz } from '../src/sound/score';
import { RATE, fft } from '../src/sound/synth';

/** The strongest pitch near the one hoped for, in cents away from it. */
function outOfTune(data: Float32Array, rate: number, hz: number): number {
  const n = 65536, re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < Math.min(n, data.length); i++) re[i] = data[i];
  fft(re, im);
  const mag = (i: number) => Math.hypot(re[i], im[i]), bin = rate / n;
  // The middle of the hill, not its highest point: a section of strings has a ragged top.
  let sum = 0, all = 0;
  for (let i = Math.floor(hz * 0.96 / bin); i <= hz * 1.04 / bin; i++) { const m = mag(i) ** 2; sum += m * i * bin; all += m; }
  return 1200 * Math.log2(sum / all / hz);
}

describe('sound effects', () => {
  it('each makes a sound of its set loudness that starts at once and ends in silence', () => {
    for (const name of Object.keys(EFFECTS) as Effect[]) for (const s of render(name)) {
      let top = 0, first = -1;
      s.forEach((v, i) => { if (!Number.isFinite(v)) throw new Error(`${name} is broken`); top = Math.max(top, Math.abs(v)); });
      first = s.findIndex((v) => Math.abs(v) > top * 0.1);
      expect(top, name).toBeCloseTo(EFFECTS[name].level, 2);
      expect(first / RATE, `${name} answers late`).toBeLessThan(0.06);
      expect(Math.abs(s.at(-1)!), name).toBeLessThan(0.001);
    }
  });
  it('is the same every time, but each version differs', () => {
    const [a, b] = render('clash');
    expect(render('clash')[0]).toEqual(a);
    expect(b).not.toEqual(a);
  });
});

describe('music', () => {
  const battles = ['field', 'field2', 'field3', 'field4'] as const;
  it('loops the map and battle and plays each ending once', () => {
    expect(PIECES.realm.rest).toBeGreaterThanOrEqual(0);
    for (const name of battles) expect(PIECES[name].rest).toBe(0);
    expect(PIECES.won.rest).toBeNull();
    expect(PIECES.lost.rest).toBeNull();
  });

  it('keeps notes in playing order, inside the piece and near a prepared key', () => {
    for (const piece of Object.values(PIECES)) for (const { voice, layer, notes } of piece.parts) {
      const battle = battles.some((name) => PIECES[name] === piece);
      expect(layer).toBe(battle && ['kick', 'dust', 'pulse'].includes(voice) ? 'fight' : 'calm');
      let last = 0;
      for (const n of notes) {
        expect(n.at).toBeGreaterThanOrEqual(last);
        expect(n.length).toBeGreaterThan(0);
        expect(n.at + n.length).toBeLessThanOrEqual(piece.length);
        expect(n.loud).toBeGreaterThan(0);
        expect(Math.abs(keyFor(voice, n.pitch) - n.pitch), voice).toBeLessThanOrEqual(3);
        last = n.at;
      }
    }
  });

  it.each(battles)('%s has a kick on each downbeat and a backbeat in the fight layer', (name) => {
    const { bpm, length, parts } = PIECES[name];
    expect(bpm).toBeGreaterThanOrEqual(170);
    expect(bpm).toBeLessThanOrEqual(190);
    const hits = (voice: 'kick' | 'dust') => parts.find((p) => p.voice === voice && p.layer === 'fight')!.notes.map((n) => n.at);
    const kick = hits('kick'), dust = hits('dust');
    for (let bar = 0; bar < length; bar += 4) {
      expect(kick).toContain(bar);
      expect(dust).toContain(bar + 1);
      expect(dust).toContain(bar + 3);
    }
  });

  it.each(battles)('%s fits the fight pulse to the bass through every chord change', (name) => {
    const { parts } = PIECES[name];
    const bass = parts.find((p) => p.voice === 'bass' && p.layer === 'calm')!.notes;
    const pulse = parts.find((p) => p.voice === 'pulse' && p.layer === 'fight')!.notes;
    for (const root of bass) {
      const notes = pulse.filter((n) => n.at >= root.at && n.at < root.at + 8);
      expect(notes[0].at).toBe(root.at);
      for (const n of notes) expect([12, 19]).toContain(n.pitch - root.pitch);
    }
  });

  it('is in tune', () => {
    for (const v of ['keys', 'pad', 'bass', 'pulse'] as const) for (const k of INSTRUMENTS[v].keys)
      expect(Math.abs(outOfTune(build(v, k), INSTRUMENTS[v].rate, hertz(k))), `${v} ${k}`).toBeLessThan(6);
  });
});

describe('battle music', () => {
  it('plays the battle pieces in turn, one per battle, in a fixed order', async () => {
    const { sound, BATTLES } = await import('../src/sound/index');
    const heard: string[] = [];
    for (let battle = 0; battle < 6; battle++) {
      sound.scene('realm');
      for (let frame = 0; frame < 3; frame++) sound.scene('field', true);
      heard.push(sound.current!);
      sound.scene(battle % 2 ? 'won' : 'lost', true);
    }
    const first = BATTLES.indexOf(heard[0] as typeof BATTLES[number]);
    expect(heard).toEqual(Array.from({ length: 6 }, (_, i) => BATTLES[(first + i) % BATTLES.length]));
  });
});
