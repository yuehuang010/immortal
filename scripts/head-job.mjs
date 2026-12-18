// Has Sol paint talking portraits: one fresh Codex session for each character named. Characters are described in prototype/art/heads/CHARACTERS.md.
// node scripts/head-job.mjs harl maud [--again "what was wrong"]    Writes prototype/art/heads/<name>.png. Then run scripts/heads.mjs.
import sharp from 'sharp';
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2), at = args.indexOf('--again'), names = at < 0 ? args : args.slice(0, at), again = at < 0 ? '' : args[at + 1];
const brief = readFileSync('prototype/art/heads/BRIEF.md', 'utf8'), people = readFileSync('prototype/art/heads/CHARACTERS.md', 'utf8').split('\n');
await Promise.all(names.map(async (n) => {
  const line = people.find((l) => l.startsWith(`- **${n}**`));
  if (!line) throw new Error(`No line for ${n} in CHARACTERS.md`);
  const dir = mkdtempSync('/tmp/head-');
  await sharp('src/render/assets/host.webp').extract({ left: 2, top: 1, width: 309, height: 310 }).resize(618).png().toFile(`${dir}/style-ref.png`);
  // Anyone the line names as `<name>-ref.png` is shown to the painter too, as they look at rest.
  for (const [, other] of line.matchAll(/`(\w+)-ref\.png`/g)) await sharp(`prototype/art/heads/${other}.png`).resize(1536, 1024, { fit: 'fill' }).extract({ left: 0, top: 0, width: 512, height: 512 }).png().toFile(`${dir}/${other}-ref.png`);
  writeFileSync(`${dir}/BRIEF.md`, `${brief}${line}\n${again ? `\n## This is a second try\n${again}\n` : ''}`);
  const log = openSync(`${dir}/log.txt`, 'w');
  // Codex exits 0 even when the usage limit stops it, so what counts is the picture.
  await new Promise((done) => spawn('codex', ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-m', 'gpt-6.2-sol', '-c', 'model_reasoning_effort=medium', '-C', dir, 'Read BRIEF.md in this folder and do the job it describes.'], { cwd: dir, stdio: ['ignore', log, log] }).on('close', done));
  if (existsSync(`${dir}/head.png`)) copyFileSync(`${dir}/head.png`, `prototype/art/heads/${n}.png`);
  console.log(n, dir, existsSync(`${dir}/head.png`) ? 'painted' : 'MISSING', '\n', readFileSync(`${dir}/log.txt`, 'utf8').trim().split('\n').slice(-4).join('\n').slice(-500));
}));
