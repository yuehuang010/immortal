// Writes the music and the effects to files, to hear or measure them outside the game: node scripts/sound.mjs. Needs the dev server and ffmpeg.
// Makes shots/sound/<piece>.m4a, fight.m4a (the field with a fight from 0:30 to 1:30; FIGHT_AT=0 starts it at once;
// fight-<piece> does the same for another battle piece), effects.m4a (one after another), and a picture of each.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
await p.goto('http://localhost:5180/motion.html');
mkdirSync('shots/sound', { recursive: true });
const jobs = process.argv[2] ? process.argv.slice(2) : ['realm', 'field', 'fight', 'won', 'lost', 'effects'], fightAt = +(process.env.FIGHT_AT ?? 30);
for (const job of jobs) {
  const t = Date.now();
  const data = await p.evaluate(async ([job, fightAt]) => {
    const { Band } = await import('/src/sound/band.ts'), { PIECES } = await import('/src/sound/score.ts'), { EFFECTS, render } = await import('/src/sound/effects.ts');
    const fight = job.startsWith('fight'), name = job === 'fight' ? 'field' : fight ? job.slice(6) : job, piece = PIECES[name], seconds = piece ? piece.length * 60 / piece.bpm + 4 : 2 + Object.values(EFFECTS).reduce((s, e) => s + e.seconds * (e.kinds ?? 1) + 0.25, 0);
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * 44100), 44100);
    if (piece) {
      const band = new Band(ctx, ctx.destination);
      await band.ready(name);
      if (fight && !fightAt) band.fight(1, 0.01);
      band.start(name, 0.1);
      // A file is written in one go, so the fight is called in and out by stopping the clock at those moments.
      const at = (s, f) => ctx.suspend(s).then(() => { f(); ctx.resume(); });
      for (let s = 0.25; s < seconds - 4; s += 0.25) at(s, () => { if (fight) { if (s === fightAt) band.fight(1); if (s === fightAt + 60) band.fight(0, 4); } band.write(); });
    } else {
      let t = 0.2;
      for (const n of Object.keys(EFFECTS)) for (const s of render(n)) { const a = ctx.createBuffer(1, s.length, 44100); a.getChannelData(0).set(s); const q = ctx.createBufferSource(); q.buffer = a; q.connect(ctx.destination); q.start(t); t += s.length / 44100 + 0.25; }
    }
    const out = await ctx.startRendering(), l = out.getChannelData(0), r = out.getChannelData(1), bytes = new Uint8Array(l.length * 8), v = new DataView(bytes.buffer);
    for (let i = 0; i < l.length; i++) { v.setFloat32(i * 8, l[i], true); v.setFloat32(i * 8 + 4, r[i], true); }
    let text = ''; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }, [job, fightAt]);
  const raw = `shots/sound/${job}.raw`, from = ['-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', raw];
  writeFileSync(raw, Buffer.from(data, 'base64'));
  const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...a], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8 });
  ff(...from, '-c:a', 'aac', '-b:a', '160k', `shots/sound/${job}.m4a`);
  ff(...from, '-lavfi', 'showspectrumpic=s=1500x420:legend=0:scale=log:fscale=log:start=40:stop=16000:color=magma', `shots/sound/${job}.png`);
  const said = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -f f32le -ar 44100 -ac 2 -i ${raw} -af ebur128=peak=sample,astats=metadata=0:measure_perchannel=none -f null - 2>&1 | tail -40`]).toString();
  const pick = (re) => (said.match(re) ?? [])[1];
  console.log(job.padEnd(8), `${(Buffer.from(data, 'base64').length / 8 / 44100).toFixed(0)} s, loudness ${pick(/I:\s+(-?[\d.]+) LUFS/)} LUFS, range ${pick(/LRA:\s+([\d.]+) LU/)}, loudest sample ${pick(/Peak level dB: (\S+)/)} dB, made in ${((Date.now() - t) / 1000).toFixed(1)} s`);
  rmSync(raw);
}
await b.close();
