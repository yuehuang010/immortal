// Has Sol paint walking and fallen poses: one fresh Codex session for the figures named, about three at a time.
// node scripts/walk-job.mjs captain spearman archer [--again "what was wrong"]
// Writes prototype/art/poses/walk/<name>.png and a reduced picture of the batch, shots/walk-<first name>.png. Then add the figures to `walks` in scripts/poses.mjs.
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2), at = args.indexOf('--again'), names = at < 0 ? args : args.slice(0, at), again = at < 0 ? '' : args[at + 1];
const home = 'prototype/art/poses/walk/', read = (f) => readFileSync(home + f, 'utf8'), notes = read('FIGURES.md').split('\n');
const cells = 'captain footman spearman shieldbearer lancer archer mage priest militia settler wolf brigand ogre'.split(' ');
const dir = mkdtempSync('/tmp/walk-');
for (const n of names) {
  const i = cells.indexOf(n);
  if (i >= 0) await sharp('src/render/assets/host.webp').extract({ left: Math.floor((i % 4) * 313.5) + 2, top: Math.floor(Math.floor(i / 4) * 313.5) + 1, width: 309, height: 310 }).resize(618).png().toFile(`${dir}/${n}-ref.png`);
  else {
    // The sentinel's sheet has the drawn bow first, so its guard is the second.
    const f = `prototype/art/poses/units/${n}.png`, m = await sharp(f).metadata(), width = m.width >> 1, height = m.height >> 1;
    await sharp(f).extract({ left: n === 'sentinel' ? width : 0, top: 0, width, height }).png().toFile(`${dir}/${n}-ref.png`);
  }
}
const lines = names.map((n) => notes.find((l) => l.startsWith(`- **${n}**`)) ?? (() => { throw new Error(`No line for ${n} in FIGURES.md`); })());
writeFileSync(`${dir}/BRIEF.md`, `${read('BRIEF.md')}${lines.join('\n')}\n${again ? `\n## This is a second try\n${again}\n` : ''}${read('RULES.md')}`);
const log = openSync(`${dir}/log.txt`, 'w');
// Codex exits 0 even when the usage limit stops it, so what counts is the pictures.
spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-m', 'gpt-6.2-sol', '-c', 'model_reasoning_effort=medium', '-C', dir, 'Read BRIEF.md in this folder and do the job it describes.'], { cwd: dir, stdio: ['ignore', log, log] });
console.log(dir, '\n', readFileSync(`${dir}/log.txt`, 'utf8').trim().split('\n').slice(-6).join('\n').slice(-900));
const made = names.filter((n) => existsSync(`${dir}/${n}.png`));
for (const n of made) copyFileSync(`${dir}/${n}.png`, `${home}${n}.png`);
const tiles = await Promise.all(made.map(async (n, i) => ({ input: await sharp(`${home}${n}.png`).resize(420, 630, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: i * 420, top: 0 })));
if (made.length) await sharp({ create: { width: 420 * made.length, height: 630, channels: 3, background: '#7d8a5c' } }).composite(tiles).png().toFile(`shots/walk-${names[0]}.png`);
console.log('painted:', made.join(' ') || 'none', '| missing:', names.filter((n) => !made.includes(n)).join(' ') || 'none');
