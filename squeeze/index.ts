// Packs the built page to under a twenty-fifth of its size. The page that comes out holds one long text and a small script, open.ts, that unpacks it.
import { readdirSync, readFileSync } from 'node:fs';
import { build } from 'vite';
import { shrink } from './art';
import { coder, outline } from './coder';
import { pack } from './repeats';

/**
 * A picture as the page finds it listed. `paint`, `grey` and `strokes` are the bytes of each file kept with this list, and after everything else.
 * `mask` is an outline's width, height and bytes. One made `later` has no link: only `load` in src/render/assets.ts can ask for it.
 */
export type Packed = { name: string; size: [number, number]; paint: [number, number]; grey?: [number, number]; strokes?: [number, number]; mask?: [number, number, number]; later?: boolean };

/**
 * Bytes as characters, all but a few of the 65,536 that UTF-16 has: from U+0100 up, without the surrogates and the last two, so a browser alters none.
 * That makes 63,230. The first 2,306 stand for fifteen bits and the rest for sixteen. The usual base64 spends eight bits for every six.
 */
function characters(bytes: Uint8Array): string {
  const out: string[] = [], put = (v: number) => out.push(String.fromCharCode(v + (v < 0xd700 ? 0x100 : 0x900)));
  let bits = 0, held = 0;
  // Two bytes more than there are, to push the last bits out.
  for (let i = 0; i < bytes.length + 2; i++) {
    bits = (bits << 8) | (bytes[i] ?? 0);
    held += 8;
    if (held < 16) continue;
    const v = bits >>> (held - 15);
    if (v < 2306) { put(v); held -= 15; } else { put((bits >>> (held - 16)) - 2306); held -= 16; }
    bits &= (1 << held) - 1;
  }
  return out.join('');
}

export async function squeeze(html: string, root: string): Promise<{ page: Buffer; report: string }> {
  const dir = `${root}/src/render/assets/`, names = new Map(readdirSync(dir).filter((f) => f.endsWith('.webp')).map((f) => [readFileSync(dir + f, 'base64'), f.slice(0, -5)]));
  const used: string[] = [], art: string[] = [];
  const bare = html.replace(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g, (_, data: string) => {
    const name = names.get(data);
    if (!name) throw new Error('The page holds a picture that is not in src/render/assets');
    if (!used.includes(name)) { used.push(name); art.push(data); }
    return `art:${name}:`;
  });
  const small = await Promise.all(used.map((name, i) => shrink(name, Buffer.from(art[i], 'base64'))));
  const heads: Buffer[] = [], bodies: Buffer[] = [], sizes: [string, number][] = [];
  let outlines = 0;
  const split = (file: Buffer): [number, number] => {
    const at = file.indexOf('mdat') + 4;
    heads.push(file.subarray(0, at));
    bodies.push(file.subarray(at));
    return [at, file.length - at];
  };
  const list = small.map(({ size, paint, grey, strokes, mask, later }, i): Packed => {
    sizes.push([used[i], paint.length + (grey?.length ?? 0) + (strokes?.length ?? 0)]);
    let cut: Packed['mask'];
    if (mask) {
      const c = coder();
      outline(c, mask.w, mask.h, mask.pixels);
      const made = Buffer.from(c.end());
      bodies.push(made);
      outlines += made.length;
      cut = [mask.w, mask.h, made.length];
    }
    return { name: used[i], size, paint: split(paint), grey: grey && split(grey), strokes: strokes && split(strokes), mask: cut, later };
  });
  const listed = Buffer.from(JSON.stringify(list)), front = Buffer.concat([listed, ...heads]), game = Buffer.from(bare), parts = [pack(front), pack(game)], head = Buffer.alloc(20);
  [listed.length, front.length, game.length, ...parts.map((p) => p.length)].forEach((n, i) => head.writeUInt32BE(n, i * 4));
  const made = await build({
    root, configFile: false, logLevel: 'error',
    build: { write: false, modulePreload: false, lib: { entry: `${root}/squeeze/open.ts`, formats: ['iife'], name: 'opening', fileName: 'open' } },
  });
  const script = (Array.isArray(made) ? made[0] : made as { output: { type: string; code?: string }[] }).output.find((o) => o.type === 'chunk') as { code: string };
  // Two letters to a character here as well. The few words left in the page put them back and run them.
  const code = script.code.trim().replace(/[^\0-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`), pairs = code.padEnd(code.length + (code.length % 2)).replace(/([^])([^])/g, (_, a: string, b: string) => String.fromCharCode(a.charCodeAt(0) * 256 + b.charCodeAt(0)));
  const title = /<title>.*?<\/title>/.exec(html)![0];
  // The byte order mark matters: it tells the browser this is UTF-16 whatever the server says.
  const page = Buffer.from(`\ufeff<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">${title}<link rel="icon" href="data:,"><style>body{background:#090f19;color:#e9d9ae;font:20px Georgia,serif;display:grid;place-items:center;height:90vh}</style></head><body>Opening Immortal…<script type="text/plain" id="packed">${characters(Buffer.concat([head, ...parts, ...bodies]))}</script><script type="text/plain" id="opening">${pairs}</script><script>opening=opening.textContent.replace(/[^]/g,c=>String.fromCharCode(c.charCodeAt()>>8,c.charCodeAt()&255));Function(opening)()</script></body></html>`, 'utf16le');
  const kb = (n: number) => (n / 1000).toFixed(1), painted = sizes.sort((a, b) => b[1] - a[1]);
  return { page, report: `page ${kb(page.length)} kB: text and code ${kb(parts[1].length)}, list ${kb(parts[0].length)}, outlines ${kb(outlines)}, opening script ${kb(pairs.length * 2)}, paintings ${kb(painted.reduce((n, [, v]) => n + v, 0))} (${painted.slice(0, 60).map(([n, v]) => `${n} ${kb(v)}`).join(', ')})` };
}
