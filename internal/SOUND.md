# Sound and music

Everything heard is made by the code in `src/sound` when the game starts. There are no recordings, so there is nothing to license and the
page stays one offline file. Speakers babble: a voice with no real words, in time with the painted mouth. Every speaker has one, and so have the soldiers.

| File | What it does |
|---|---|
| `synth.ts` | The raw material: ringing metal, struck bodies, drums, noise, plucked strings, held notes |
| `effects.ts` | One recipe for each effect, with its loudness and how many versions to make |
| `combat.ts` | The blows, arrows and falls of a battle, made by Astra: steel, wood, bodies and the ground, each built from scrapes and knocks |
| `heal.ts` | The priest's heal, made by Astra: a fingertip slides off a crystal rim, which rings on two close pitches with flecks of friction, and echoes |
| `score.ts` | The music, written as notes and chords |
| `instruments.ts` | Electric keys, pad, bass, pulse and percussion, and where each sits |
| `band.ts` | Plays a piece. The same code writes it to a file |
| `index.ts` | The three dials, the limiter, what plays now |
| `speech.ts` | When a spoken line opens and closes the mouth. The face and the voice both follow it |
| `mouth.ts` | The mouth every human voice is made with. A voice says what the mouth does over time, and whose throat it is |
| `voice-harl.ts` | Harl's voice, made by Astra: a low, worn man's voice heard as if through a doorway, with breath for the consonants |
| `speakers.ts` | Maud, the prince, the townswoman and the soldier, made by Astra, and what each does when their face is clicked too often |
| `men.ts` | Seven kinds of soldier who answer, war cries, cries when hit, and the jokes, made by Astra |
| `wild.ts` | Trolls, ogres, wolves and horses, and the loops for water, fire and a town, made by Astra |
| `answers.ts` | Which soldier answers the player, and when a company has been clicked too often |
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

## Voices
A voice is made when its line appears, in a few milliseconds, and the same line always sounds the same. It has its own dial, Voices, and the music dips a little while it plays. It pauses
with the game, as the mouth does, and stops when the line is skipped or the page is left. English and Chinese both work: a voice follows the
mouth, not the words. A new speaker goes in `SPEAKERS` in `speakers.ts`, keyed by the painted face's name in `src/ui/talk.ts`.

`npx vite-node shots/voice-job/listen.ts -- <file> <name>` renders all of Harl's lines and checks timing and loudness (`shots` is not in git; the brief
and the other two tries are there). Keep consonant noise inside the mouth: added after it, it was heard as static at the start and end of phrases.

## Soldiers
- **Replies.** Picking out a company or giving it an order gets a short reply, after the drum. One of its soldiers speaks, chosen at random, so a mixed company
  has several voices. One reply at a time: fast clicks are ignored while one plays, an order cuts short the reply to a click, and nobody talks over the
  speaker in the corner. All human voices obey the Voices dial.
- **War cry.** An order to attack is answered by one man and then by all of them, at most every 8 seconds. There are three sizes: under 5 men, under 15, and more.
- **Hurt.** A grunt on about one hit in seven and a cry on four deaths in ten, with a rest between two. Men only.
- **Beasts** roar or howl when the player first sees them, and grunt on some of their own blows.
- **Clicked too often.** After three replies and two weary ones, each kind of soldier in the company tells its joke in turn. One time in twenty they all hum
  instead. Five seconds' rest or an order makes them forget. A painted face raises a brow first, then makes a sound of its own once it has finished speaking.
- **Places.** Water, the player's own towns, and fire in a raided town fade in as far as they are in the window, and sink under a fight.

`npx vite-node shots/reply-job/meter.ts -- src/sound/men.ts MEN <folder>` measures any table of sounds and draws them. `node shots/reply-job/ingame.mjs
clicks|fight|places|faces` plays that part of the game and checks what is heard. `npx vite-node shots/reply-job/samples.ts` writes it all to files to hear.

## Effects
Only what the player can see makes a noise, quieter towards the edge of the window and panned left or right. News about the player's own side is
heard wherever they are looking. The bell for a town under attack rings at most every 30 seconds.

## Checking by ear or by number
- `node scripts/sound.mjs` writes each piece and all the effects to `shots/sound` as `.m4a`, with a picture, and prints how loud each is.
- `node scripts/listen.mjs` plays the game and measures what reaches the speakers.

Both need the dev server; the first also needs ffmpeg.
