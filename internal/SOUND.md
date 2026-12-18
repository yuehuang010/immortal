# Sound and music

Everything heard is made by the code in `src/sound` when the game starts. There are no recordings, so there is nothing to license and the
page stays one offline file. No voices: speakers are still silent, only their mouths move.

| File | What it does |
|---|---|
| `synth.ts` | The raw material: ringing metal, struck bodies, drums, noise, plucked strings, held notes |
| `effects.ts` | One recipe for each effect, with its loudness and how many versions to make |
| `combat.ts` | The blows, arrows and falls of a battle, made by Astra: steel, wood, bodies and the ground, each built from scrapes and knocks |
| `heal.ts` | The priest's heal, made by Astra: a fingertip slides off a crystal rim, which rings on two close pitches with flecks of friction, and echoes |
| `score.ts` | The music, written as notes and chords |
| `instruments.ts` | Electric keys, pad, bass, pulse and percussion, and where each sits |
| `band.ts` | Plays a piece. The same code writes it to a file |
| `index.ts` | The two dials, the limiter, what plays now |
| `ears.ts` | Turns what happens in a battle into sounds, heard from where the player is looking |

## Music
- **The realm** plays on the title screen and the map. Soft electric keys pick out A, D, E over slow chords in D major. The tune leaves
  room for the chords to swell and fade. After about two minutes and twenty seconds it rests for eight seconds and starts again.
- **The field** takes the same three notes into D minor at 180 beats a minute. It loops every minute and fifteen seconds without a break.
  The keys leave space for the pad to swell between phrases. When one of the player's companies fights, a low pulse stresses groups of
  three, three and two eighth notes. The kick shifts underneath it, and a brush of noise marks beats two and four. These parts fade in
  over a second and a half and out over five seconds.
- **Victory** takes the phrase up to a bright D major chord. **Defeat** steps down to a low D. Both play once. The level editor is silent.

The three alternate battle scores use the same calm and fight layers. The game still plays only the original field.

- **field2** marches at 176 beats a minute in E minor. The keys descend from B and repeat an octave lower over a steady two-beat kick.
- **field3** skips at 186 in A Dorian. The keys leap up to F sharp and the pulse answers on the offbeats.
- **field4** swings at 180 in G minor. The keys roll a low fifth, then answer higher up while the pulse delays every other eighth.

Each row in `score.ts` lasts eight beats on the map and in battle, four in the endings. The chord gives the bass note first, then the three
notes of the pad. The keys count from zero, so `1.5:D4:0.7` plays D a beat and a half into the row at seven tenths strength. Leave the line
empty for the keys to rest. `npm test` checks the notes are in order and in tune, and the fight pulse follows the bass.

## Effects
Only what the player can see makes a noise, quieter towards the edge of the window and panned left or right. News about the player's own side is
heard wherever they are looking. The bell for a town under attack rings at most every 30 seconds.

## Checking by ear or by number
- `node scripts/sound.mjs` writes each piece and all the effects to `shots/sound` as `.m4a`, with a picture, and prints how loud each is.
- `node scripts/listen.mjs` plays the game and measures what reaches the speakers.

Both need the dev server; the first also needs ffmpeg.
