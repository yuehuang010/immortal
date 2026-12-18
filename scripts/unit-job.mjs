// Has Sol paint the main sheet of new figures (guard, wind-up, strike, at rest): one fresh Codex session for the figures named, an everyday soldier and its elite together.
// node scripts/unit-job.mjs skeleton revenant [--again "what was wrong"]
// Writes prototype/art/poses/units/<name>.png and a reduced picture of the batch, shots/unit-<first name>.jpg. Then add the figures to `units` in scripts/poses.mjs.
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2), at = args.indexOf('--again'), names = at < 0 ? args : args.slice(0, at), again = at < 0 ? '' : args[at + 1];
const home = 'prototype/art/poses/units/', read = (f) => readFileSync(home + f, 'utf8'), notes = read('FIGURES.md').split('\n');
const ARCHERS = ['boneArcher', 'blightbow'], CASTERS = ['banshee', 'harbinger', 'necromancer', 'lich'], LIVING = ['prince', 'harl'];
const dir = mkdtempSync('/tmp/unit-'), lines = names.map((n) => notes.find((l) => l.startsWith(`- **${n}**`)) ?? (() => { throw new Error(`No line for ${n} in FIGURES.md`); })());
const styles = names.some((n) => ARCHERS.includes(n)) ? ['sentinel', 'vanguard'] : names.some((n) => CASTERS.includes(n)) ? ['embermage', 'archbishop'] : names.some((n) => /rider|knight/i.test(n)) ? ['knight', 'vanguard'] : ['vanguard', 'nightblade'];
copyFileSync(`${home}${styles[0]}.png`, `${dir}/style-ref.png`);
copyFileSync(`${home}${styles[1]}.png`, `${dir}/style-ref2.png`);
// Anyone with a talking portrait is shown as they look at rest.
for (const [, who] of lines.join('\n').matchAll(/`(\w+)-ref\.png`/g)) await sharp(`prototype/art/heads/${who}.png`).resize(1536, 1024, { fit: 'fill' }).extract({ left: 0, top: 0, width: 512, height: 512 }).png().toFile(`${dir}/${who}-ref.png`);
writeFileSync(`${dir}/BRIEF.md`, `${read('BRIEF.md')}${names.every((n) => LIVING.includes(n)) ? '' : read('UNDEAD.md')}${lines.join('\n')}\n${again ? `\n## This is a second try\n${again}\n` : ''}${read('RULES.md')}`);
const log = openSync(`${dir}/log.txt`, 'w');
// Codex exits 0 even when the usage limit stops it, so what counts is the pictures.
spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-m', 'gpt-6.2-sol', '-c', 'model_reasoning_effort=medium', '-C', dir, 'Read BRIEF.md in this folder and do the job it describes.'], { cwd: dir, stdio: ['ignore', log, log] });
console.log(dir, '\n', readFileSync(`${dir}/log.txt`, 'utf8').trim().split('\n').slice(-6).join('\n').slice(-900));
const made = names.filter((n) => existsSync(`${dir}/${n}.png`));
for (const n of made) copyFileSync(`${dir}/${n}.png`, `${home}${n}.png`);
const tiles = await Promise.all(made.map(async (n, i) => ({ input: await sharp(`${home}${n}.png`).resize(900, 600, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: i * 900, top: 0 })));
if (made.length) await sharp({ create: { width: 900 * made.length, height: 600, channels: 3, background: '#7d8a5c' } }).composite(tiles).jpeg({ quality: 86 }).toFile(`shots/unit-${names[0]}.jpg`);
console.log('painted:', made.join(' ') || 'none', '| missing:', names.filter((n) => !made.includes(n)).join(' ') || 'none');
