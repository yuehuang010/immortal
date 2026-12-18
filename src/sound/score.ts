export type Voice = 'keys' | 'pad' | 'bass' | 'pulse' | 'kick' | 'dust';
export type Layer = 'calm' | 'fight';
export interface Note { at: number; pitch: number; length: number; loud: number }
export interface Part { voice: Voice; layer: Layer; notes: Note[] }
export interface Piece { bpm: number; length: number; rest: number | null; parts: Part[] }

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function pitch(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`No such note: ${name}`);
  return STEPS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1);
}
export const hertz = (p: number): number => 440 * 2 ** ((p - 69) / 12);

// Bass first, then three voices. Keep common tones in place as the ground moves under them.
const chords = {
  Eminor: 'E2 G3 B3 E4', Cmaj7: 'C2 G3 B3 E4', Bsus: 'B1 F#3 B3 E4',
  Aopen: 'A1 A3 B3 E4', Dsix: 'D2 F#3 B3 D4', Gsix: 'G2 G3 B3 E4',
  Eb: 'Eb2 G3 Bb3 D4', Fsus: 'F2 G3 C4 F4', Gminor: 'G2 G3 Bb3 D4', Cm: 'C2 G3 Bb3 Eb4',
  D: 'D2 A3 D4 F#4', sky: 'D2 A3 D4 E4', G: 'G2 B3 D4 F#4', open: 'G2 A3 D4 E4',
  Bm: 'B1 A3 D4 F#4', A: 'A1 A3 C#4 E4', sus: 'A1 A3 D4 E4', Em: 'E2 G3 B3 D4',
  rise: 'F#2 A3 D4 E4', home: 'D2 F#3 A3 D4',
  Dm: 'D2 A3 D4 F4', deep: 'D2 F3 A3 E4', Bb: 'Bb1 F3 A3 D4', C: 'C2 G3 C4 D4',
  Gm: 'G2 Bb3 D4 F4', F: 'F2 A3 C4 E4', Am: 'A1 G3 C4 E4', shadow: 'D2 G3 Bb3 D4',
};

// Each row holds a chord, the keys (beat from zero, note, strength), and the swell of the pad.
// Leave whole rows unanswered. The same rising fourth and step keep coming back in different light.
type Row = [keyof typeof chords, string, number?];
const realm: Row[] = [
  ['sky', '0:A3 1.5:D4 3:E4', 0.65], ['G', '0.5:B3 5:A3:0.6'],
  ['Bm', '2:F#4 3.5:E4:0.7 5:D4'], ['sus', '', 0.85],
  ['home', '0:F#3 0.15:A3 4:E4:0.65'], ['open', '1:D4 4.5:B3'],
  ['Em', '0:G3 2:B3:0.7 3:D4'], ['A', '1:C#4 6:A3:0.55', 0.8],

  ['Bm', '0:D4 1.5:A4 3:F#4'], ['rise', '2:E4 5:A3:0.6'],
  ['G', '0:B3 0.18:D4 3:F#4:0.7'], ['sky', '', 0.75],
  ['Em', '1:G3 2:D4 3.5:E4'], ['G', '0:B4:0.65 2:A4:0.7 4:F#4'],
  ['D', '0:D4 4:A3:0.65', 1.1], ['A', '2:E4 3.5:C#4', 0.85],

  ['open', '0:A3 1.5:D4 3:E4', 0.8], ['rise', '1:F#4 4.5:D4:0.6'],
  ['sus', '2:A3 4:E4:0.65'], ['home', '0:D4 0.2:A3:0.6', 0.65],
];

const field: Row[] = [
  ['deep', '0:A3 1.5:D4 3:E4', 0.85], ['Bb', '2:F3 5:A3:0.65'],
  ['C', '0.5:G3 3:D4 6:C4:0.6'], ['Dm', '', 0.8],
  ['shadow', '0:D3 3:Bb3 4.5:A3:0.7', 0.9], ['Gm', '2:G3'],
  ['Bb', '0:F4 3:D4'], ['sus', '1:E4 6:A3:0.55', 0.8],

  ['Dm', '0:F3 1.5:A3 3:D4'], ['F', '2:C4 5:A3:0.6', 0.9],
  ['C', '', 0.8], ['Gm', '0:G3 3:D4 5.5:F4:0.65'],
  ['Bb', '1:D4 3:A3'], ['deep', '0:E4 3:F4:0.6 4.5:E4:0.7', 1.1],
  ['Am', '2:C4', 0.9], ['sus', '', 0.7],

  ['shadow', '0:G3 1.5:D4 3:E4'], ['Dm', '1:F4 4:A4:0.6', 1.1],
  ['Bb', '0:D4 5:A3:0.6'], ['C', '2:G3 3.5:C4', 0.85],
  ['F', '0:A3 3:E4 4.5:F4:0.7'], ['Am', '2:C4'],
  ['Gm', '0:Bb3 1.5:D4 3:G4:0.75', 1.1], ['sus', '2:E4', 0.8],

  ['Bb', '0:F3 1.5:A3 3:D4'], ['C', '0:G3 5:C4:0.7'],
  ['shadow', '1:Bb3 3:A3 5.5:G3:0.6', 0.9], ['Dm', '0:D3 0.2:A3:0.6', 0.75],
];

// E minor. Walk down from the fifth, then answer an octave lower.
const field2: Row[] = [
  ['Eminor', '0:B4:0.8 2:G4 3:F#4'], ['Cmaj7', '0:E4 5:B3:0.6', 0.9],
  ['G', '0:D4 2:B3 3:A3'], ['home', '', 0.8],
  ['Em', '0:B3 2:G3 3:F#3'], ['Am', '0:E3 4:C4:0.7'],
  ['Cmaj7', '1:G3 3:B3'], ['Bsus', '2:F#3', 0.8],

  ['G', '0:D4 2:B3 3:A3'], ['Bm', '0:F#3 4:D4:0.65'],
  ['Cmaj7', '2:E4 4:G4:0.7', 1.1], ['Em', '', 0.85],
  ['Am', '0:C4 2:E4 3:G4:0.75'], ['C', '0:D4 5:C4:0.6'],
  ['home', '0:A3 3:F#3'], ['Bsus', '2:B3:0.7', 0.75],

  ['Eminor', '0:B4:0.8 2:G4 3:F#4'], ['G', '0:D4 4:B3:0.65'],
  ['Cmaj7', '0:G4 2:E4 3:D4'], ['Am', '0:C4', 0.9],
  ['Em', '1:B3 3:G3 6:E3:0.6'], ['home', '0:F#3 4:A3'],
  ['Cmaj7', '2:B3 3:E4', 1.1], ['Bsus', '', 0.8],

  ['Am', '0:E4 2:C4 3:B3'], ['home', '0:A3 4:F#3:0.7'],
  ['Em', '0:B3 2:G3 3:F#3'], ['Eminor', '0:E3 4:B3:0.55', 0.8],
];

// A Dorian. A short pickup leaps a sixth. Let the bright F# ring over D.
const field3: Row[] = [
  ['Am', '0.5:A3 1:E4 3.5:C4'], ['D', '0.5:A3 1:F#4', 0.95],
  ['Gsix', '2:E4 4:B3:0.7'], ['Aopen', '', 0.8],
  ['C', '0.5:G3 1:E4 3.5:D4'], ['Em', '2:B3'],
  ['Dsix', '0.5:F#3 1:D4 5:B3:0.6'], ['Am', '2:A3', 0.85],

  ['Gsix', '0.5:B3 1:G4 3.5:E4'], ['D', '2:F#4 4:D4:0.7'],
  ['Am', '0.5:A3 1:E4'], ['Cmaj7', '', 0.85],
  ['Em', '0.5:G3 1:E4 3.5:B3'], ['Bm', '2:D4 5:A3:0.6'],
  ['D', '0.5:A3 1:F#4'], ['Aopen', '2:E4', 0.75],

  ['Am', '0.5:A3 1:E4 3.5:C4'], ['Dsix', '0.5:B3 1:F#4'],
  ['Cmaj7', '2:G4 4:E4:0.65', 1.1], ['G', '1:D4', 0.9],
  ['Am', '0.5:C4 1:A4:0.8 3.5:G4'], ['D', '2:F#4 5:D4:0.6'],
  ['Em', '0.5:G3 1:E4'], ['Aopen', '', 0.8],

  ['C', '0.5:G3 1:E4 3.5:C4'], ['D', '0.5:A3 1:F#4'],
  ['Gsix', '2:E4 4:B3:0.7'], ['Am', '1:A3 5:E3:0.6', 0.8],
];

// G minor. A low, rolled fifth opens each call. The high reply comes a bar later.
const field4: Row[] = [
  ['Gminor', '0:G3 0.18:D4:0.75 4:Bb3'], ['Fsus', '4:F4 5.625:C4:0.7'],
  ['Eb', '0:G3 0.18:Bb3:0.7 4:D4'], ['Dm', '', 0.8],
  ['Cm', '0:C3 0.18:G3:0.75 4:Eb4'], ['Gm', '4:D4 5.625:Bb3:0.7'],
  ['Eb', '0:G3 2.625:Bb3'], ['Dm', '4:A3', 0.8],

  ['Bb', '0:F3 0.18:D4:0.75 4:Bb3'], ['F', '4:A3 5.625:C4:0.7'],
  ['Gm', '0:G3 0.18:D4:0.75'], ['Eb', '', 0.85],
  ['Cm', '0:G3 2.625:Bb3 4:Eb4'], ['Fsus', '4:F4 5.625:G4:0.65'],
  ['Bb', '0:D4 4:Bb3'], ['Dm', '2:A3', 0.8],

  ['Gm', '0:G3 0.18:D4:0.75 4:G4:0.8'], ['Eb', '4:Eb4 5.625:D4:0.7'],
  ['Cm', '0:C3 0.18:G3:0.75 4:Bb3'], ['Fsus', '4:C4', 0.9],
  ['Bb', '0:Bb3 0.18:F4:0.75 4:D4'], ['Gminor', '4:Bb3 5.625:G3:0.7'],
  ['Eb', '0:G3 2.625:D4', 1.1], ['Dm', '', 0.8],

  ['Cm', '0:C3 0.18:G3:0.75 4:Eb4'], ['Fsus', '4:C4 5.625:A3:0.7'],
  ['Dm', '0:D3 0.18:A3:0.75 4:F4'], ['Gminor', '0:G3 0.18:D4:0.6', 0.75],
];

// Accents repeat each bar. Fifths and alternating kick patterns count eighths across two bars.
const grooves = {
  field: {
    accents: [1, 0.36, 0.48, 0.84, 0.4, 0.5, 0.78, 0.38],
    fifths: [6, 11, 14], kicks: [[0, 3, 6, 8, 11, 13], [0, 4, 7, 8, 12]], offbeat: 0.5,
  },
  march: {
    accents: [1, 0.36, 0.66, 0.42, 0.91, 0.38, 0.68, 0.45],
    fifths: [2, 6, 10, 15], kicks: [[0, 4, 8, 12, 15], [0, 4, 6, 8, 11, 12]], offbeat: 0.5,
  },
  skip: {
    accents: [0.89, 0.81, 0.35, 0.48, 0.62, 0.94, 0.4, 0.54],
    fifths: [1, 5, 9, 13], kicks: [[0, 4, 5, 8, 13], [0, 3, 5, 8, 12, 13]], offbeat: 0.5,
  },
  swing: {
    accents: [1, 0.55, 0.43, 0.74, 0.87, 0.36, 0.47, 0.63],
    fifths: [3, 7, 12], kicks: [[0, 3, 4, 8, 12, 15], [0, 4, 7, 8, 11]], offbeat: 0.625,
  },
};

function arrange(bpm: number, beats: number, rest: number | null, rows: Row[], battle?: keyof typeof grooves): Piece {
  const parts = new Map<Voice, Part>();
  function add(voice: Voice, at: number, pitch: number, length: number, loud: number) {
    const layer = voice === 'pulse' || voice === 'kick' || voice === 'dust' ? 'fight' : 'calm';
    if (!parts.has(voice)) parts.set(voice, { voice, layer, notes: [] });
    parts.get(voice)!.notes.push({ at, pitch, length, loud });
  }
  rows.forEach(([name, line, swell = 1], row) => {
    const start = row * beats, [root, ...upper] = chords[name].split(' ').map(pitch);
    add('bass', start, root, beats - (battle ? 0.75 : 0.55), 0.85 * swell);
    upper.forEach((p, i) => add('pad', start + i * 0.08, p, beats - (battle ? 0.65 : 0.35), swell * (1 - i * 0.1)));
    for (const token of line.split(' ').filter(Boolean)) {
      const [offset, note, strength] = token.split(':');
      add('keys', start + Number(offset), pitch(note), Math.min(battle ? 3.5 : 3, beats - Number(offset)), Number(strength ?? 1));
    }
    if (!battle) return;
    const cadence = row % 4 === 3;
    const { accents, fifths, kicks, offbeat } = grooves[battle];
    const beat = (step: number) => Math.floor(step / 2) + (step % 2) * offbeat;
    for (let step = 0; step < (cadence ? 13 : 16); step++) {
      const loud = accents[step % 8];
      const up = fifths.includes(step) ? 19 : 12;
      add('pulse', start + beat(step), root + up, loud > 0.7 ? 0.38 : 0.22, loud);
    }
    for (const step of kicks[row % 2]) {
      const b = beat(step);
      add('kick', start + b, 60, Math.min(0.85, beats - b), step % 8 === 0 ? 1 : step % 8 === 7 ? 0.55 : 0.78);
    }
    for (const b of [1, 3, 5, 7]) add('dust', start + b, row % 2 ? 58 : 60, 0.75, b % 4 === 1 ? 0.62 : 0.85);
    if (cadence) {
      add('dust', start + 7.5, 62, 0.22, 0.32);
      add('dust', start + 7.75, 63, 0.25, 0.5);
    }
  });
  return { bpm, length: rows.length * beats, rest, parts: [...parts.values()] };
}

export const PIECES = {
  realm: arrange(68, 8, 8, realm),
  field: arrange(180, 8, 0, field, 'field'),
  field2: arrange(176, 8, 0, field2, 'march'),
  field3: arrange(186, 8, 0, field3, 'skip'),
  field4: arrange(180, 8, 0, field4, 'swing'),
  won: arrange(80, 4, null, [
    ['G', '0:A3 1:D4 2:E4'], ['A', '0:E4 1.5:A4'], ['D', '0:D4 0.12:F#4 0.25:A4', 1.15],
  ]),
  lost: arrange(60, 4, null, [
    ['Bb', '0:A3 1.5:F3'], ['sus', '0:E3 2:A3:0.6'], ['Dm', '0:D3 0.2:A3:0.55', 0.75],
  ]),
} satisfies Record<string, Piece>;
export type PieceName = keyof typeof PIECES;
