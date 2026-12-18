import { describe, expect, it } from 'vitest';
import { EFFECTS, type Effect, render } from '../src/sound/effects';
import { INSTRUMENTS, build, keyFor } from '../src/sound/instruments';
import { PIECES, hertz } from '../src/sound/score';
import { LOOP_RATE, RATE, dice, fft } from '../src/sound/synth';
import { speech } from '../src/sound/speech';
import { speak as harl } from '../src/sound/voice-harl';
import { SPEAKERS } from '../src/sound/speakers';
import { PLACES } from '../src/sound/wild';
import { Patience, kindOf } from '../src/sound/answers';
import { UNITS } from '../src/sim/data';
import type { SoldierType } from '../src/sim/types';
import { lineSeed } from '../src/sound';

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

describe('voices', () => {
  const lines = ['Now we have an army, not a crowd.', "An ogre. Slow to swing, but you don't want to be there when it lands. Go to them!", '一堵会疗伤的墙。这我倒是可以习惯。'];
  it.each(Object.entries({ harl, ...SPEAKERS }))('%s speaks while the mouth is open, is quiet in the pauses, and ends in silence', (_, speak) => {
    for (const text of lines) {
      const s = speak(text, lineSeed(text)), said = speech(text), end = said.at(-1)!.until;
      expect(speak(text, lineSeed(text))).toEqual(s);
      expect(s.length / RATE, text).toBeLessThanOrEqual(end + 0.5);
      expect(Math.abs(s.at(-1)!), text).toBeLessThan(0.001);
      expect(s.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.6), text).toBe(true);
      const loud = (t: number) => { let e = 0; for (let i = Math.round(t * RATE); i < Math.round(t * RATE) + 441; i++) e += (s[i] ?? 0) ** 2; return Math.sqrt(e / 441); };
      const open: number[] = [], rest: number[] = [];
      let from = 0;
      for (const { shape, until } of said) {
        if (shape !== 'shut') for (let t = from + 0.02; t < until; t += 0.01) open.push(loud(t));
        else if (until - from >= 0.15) for (let t = from + 0.08; t < until; t += 0.01) rest.push(loud(t));
        from = until;
      }
      const typical = Math.sqrt(open.reduce((a, v) => a + v * v, 0) / open.length);
      expect(open.filter((v) => v > typical * 0.18).length / open.length, text).toBeGreaterThan(0.8);
      expect(rest.filter((v) => v < typical * 0.056).length / rest.length, text).toBeGreaterThan(0.9);
    }
  });
});

describe('places', () => {
  it('go round without a seam', () => {
    for (const [name, { make }] of Object.entries(PLACES)) {
      const s = make(dice(11)), steps = Array.from(s, (v, i) => Math.abs(v - s[(i + 1) % s.length])), seam = steps.pop()!;
      expect(s.length / LOOP_RATE, name).toBeGreaterThan(5);
      expect(s.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.8), name).toBe(true);
      expect(seam, name).toBeLessThanOrEqual(steps.reduce((a, b) => Math.max(a, b), 0));
    }
  });
});

describe('a company that is clicked too often', () => {
  const run = (kinds: Parameters<Patience['click']>[1], n: number, roll = 0.5) => { const p = new Patience(() => roll); return Array.from({ length: n }, (_, i) => p.click([4], kinds, i)); };
  it('answers three times, wearily twice, and then jokes in turn', () => {
    expect(run(['line'], 8)).toEqual(['Select', 'Select', 'Select', 'Tired', 'Tired', { name: 'jokeLine' }, 'Tired', { name: 'jokeLine' }]);
    expect(run(['assassin'], 8).slice(5)).toEqual([{ name: 'jokeShh' }, null, { name: 'jokeWhisper', pan: 1 }]);
    expect(run(['line', 'priest'], 8).slice(5)).toEqual([{ name: 'jokeLine' }, { name: 'jokePriest' }, { name: 'jokeLine' }]);
    expect(run(['line'], 6, 0.01)[5]).toEqual({ name: 'jokeChord' });
  });
  it('forgets after a rest, an order, or when another company is picked', () => {
    const p = new Patience(() => 0.5), tire = () => { for (let i = 0; i < 4; i++) p.click([4], ['line'], i); return p.click([4], ['line'], 4); };
    expect(tire()).toBe('Tired');
    expect(p.click([4], ['line'], 10)).toBe('Select');
    tire(); p.reset();
    expect(p.click([4], ['line'], 5)).toBe('Select');
    tire();
    expect(p.click([5], ['line'], 5)).toBe('Select');
  });
  it('has someone to speak for every soldier but captains and beasts', () => {
    for (const t of Object.keys(UNITS) as SoldierType[]) expect(!!kindOf(t), t).toBe(t !== 'captain' && UNITS[t].cls !== 'beast');
  });
});
