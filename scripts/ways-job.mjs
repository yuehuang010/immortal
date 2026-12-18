// Has Sol paint a figure fighting seen from the other sides: one fresh Codex session per figure, four at a time.
// node scripts/ways-job.mjs footman lancer [--again "what was wrong"]
// Writes prototype/art/poses/ways/<name>-front.png and -back.png, and shots/ways-<name>.png to look at. Then run scripts/poses.mjs.
import sharp from 'sharp';
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2), at = args.indexOf('--again'), names = at < 0 ? args : args.slice(0, at), again = at < 0 ? '' : args[at + 1];
const home = 'prototype/art/poses/ways/', read = (f) => readFileSync(home + f, 'utf8'), notes = read('FIGURES.md').split('\n');
const cells = 'captain footman spearman shieldbearer lancer archer mage priest militia settler wolf brigand ogre'.split(' ');
// Read once, so that packing the sheet again meanwhile changes nothing here.
const places = JSON.parse(readFileSync('src/render/assets/poses.json', 'utf8')), painted = readFileSync('src/render/assets/poses.webp');
async function paint(n) {
  const dir = mkdtempSync('/tmp/ways-'), i = cells.indexOf(n), elite = `prototype/art/poses/units/${n}.png`;
  const note = notes.find((l) => l.startsWith(`- **${n}**`));
  if (!note) throw new Error(`No line for ${n} in FIGURES.md`);
  let guard;
  if (i >= 0) guard = sharp('src/render/assets/host.webp').extract({ left: Math.floor((i % 4) * 313.5) + 2, top: Math.floor(Math.floor(i / 4) * 313.5) + 1, width: 309, height: 310 });
  else {
    const m = await sharp(elite).metadata(), width = m.width >> 1, height = m.height >> 1;
    guard = sharp(elite).extract({ left: n === 'sentinel' ? width : 0, top: 0, width, height });
  }
  await guard.resize(618).png().toFile(`${dir}/ref.png`);
  // Guard, wind-up and strike as the game has them. The older soldiers' guard, and the archer's full draw, are in the first paintings.
  const first = i >= 0 && await sharp('src/render/assets/host.webp').extract({ left: Math.floor((i % 4) * 313.5) + 2, top: Math.floor(Math.floor(i / 4) * 313.5) + 1, width: 309, height: 310 }).resize({ height: 340 }).png().toBuffer();
  const frame = async (key) => {
    const p = places[key];
    return p ? sharp(painted).extract({ left: p[0], top: p[1], width: p[2], height: p[3] }).resize({ width: Math.round(p[2] * 3.4), kernel: 'lanczos3' }).png().toBuffer() : first;
  };
  const three = await Promise.all([await frame(places[n + 'Guard'] ? n + 'Guard' : n + 'Rest'), await frame(n + 'Up'), await frame(n + 'Out')]);
  const size = await Promise.all(three.map((b) => sharp(b).metadata())), high = Math.max(...size.map((m) => m.height)) + 40;
  let left = 20;
  const tiles = three.map((input, k) => { const t = { input, left, top: high - 20 - size[k].height }; left += size[k].width + 40; return t; });
  await sharp({ create: { width: left, height: high, channels: 4, background: '#0000' } }).composite(tiles).png().toFile(`${dir}/ref-fight.png`);
  writeFileSync(`${dir}/BRIEF.md`, `${read('BRIEF.md')}${note}\n${again ? `\n## This is a second try\n${again}\n` : ''}\n${read('RULES.md')}`);
  const log = openSync(`${dir}/log.txt`, 'w');
  await new Promise((done) => spawn('codex', ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-m', 'gpt-6.2-sol', '-c', 'model_reasoning_effort=medium', '-C', dir, 'Read BRIEF.md in this folder and do the job it describes.'], { cwd: dir, stdio: ['ignore', log, log] }).on('close', done));
  // Codex exits 0 even when the usage limit stops it, so what counts is the pictures.
  const made = ['front', 'back'].filter((v) => existsSync(`${dir}/${v}.png`));
  for (const v of made) copyFileSync(`${dir}/${v}.png`, `${home}${n}-${v}.png`);
  if (made.length) await sharp({ create: { width: 560 * made.length, height: 840, channels: 3, background: '#7d8a5c' } })
    .composite(await Promise.all(made.map(async (v, k) => ({ input: await sharp(`${home}${n}-${v}.png`).resize(560, 840, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: k * 560, top: 0 })))).jpeg({ quality: 82 }).toFile(`shots/ways-${n}.jpg`);
  console.log(n, made.join(' ') || 'nothing painted', dir, '\n ', readFileSync(`${dir}/log.txt`, 'utf8').trim().split('\n').slice(-3).join(' ').slice(-500));
}
const queue = [...names];
await Promise.all([1, 2, 3, 4].map(async () => { for (let n; (n = queue.shift());) await paint(n).catch((e) => console.log(n, String(e))); }));
