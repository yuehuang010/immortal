// Fingerprints of the painted ground, recoloured art and world map. Run before and after a change made only for speed. Needs the dev server.
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.goto('http://localhost:5180/');
for (const line of await p.evaluate(async () => {
  const { artwork } = await import('/src/render/art.ts'), { landscape } = await import('/src/render/terrain.ts'), { paintRealm } = await import('/src/render/realm.ts');
  const { createWorld } = await import('/src/sim/world.ts'), { REALM } = await import('/src/world/realm.ts'), { geography } = await import('/src/world/geography.ts'), { newCampaign, inSight } = await import('/src/world/campaign.ts');
  const hash = async (list) => { let s = ''; for (const c of list) { const x = document.createElement('canvas'); x.width = c.width; x.height = c.height; const g = x.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); const d = await crypto.subtle.digest('SHA-1', g.getImageData(0, 0, c.width, c.height).data); s += [...new Uint8Array(d)].map((v) => v.toString(16).padStart(2, '0')).join(''); } const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)); return [...new Uint8Array(d)].slice(0, 6).map((v) => v.toString(16).padStart(2, '0')).join(''); };
  const out = [], stage = { addChild: (x) => x };
  for (let round = 0; round < 2; round++) { // Twice, because the second time may come from what was kept.
    const art = await artwork();
    const sheets = [...new Set(Object.values(art.frames).map((t) => t.source.resource))];
    out.push(`art ${await hash(sheets)} (${sheets.length})`);
    for (const [seed, biome, size] of [[7, 'vale', 'medium'], [3, 'forest', 'small'], [5, 'highland', 'large'], [9, 'marsh', 'medium']]) {
      const t = performance.now(), l = await landscape(createWorld(seed, { biome, size }).map, art, stage), ms = performance.now() - t;
      out.push(`ground ${biome} ${size} ${await hash(l.chunks.map((s) => s.texture.source.resource))} water ${l.water.length}  ${ms.toFixed(0)} ms`);
    }
    art.dispose();
  }
  const c = newCampaign(REALM, 'normal'), land = geography(REALM);
  const paint = async (name, c, chosen) => { const canvas = document.createElement('canvas'); canvas.width = 1400; canvas.height = 900; const t = performance.now(); paintRealm(canvas, REALM, land, c.owners, inSight(REALM, c), chosen); canvas.getContext('2d').getImageData(0, 0, 1, 1); const ms = performance.now() - t; out.push(`realm ${name} ${await hash([canvas])}  ${ms.toFixed(0)} ms`); };
  await paint('opening', c, 'green'); await paint('another chosen', c, 'fen'); await paint('none chosen', c, null); await paint('home chosen', c, 'home');
  const d = { ...c, owners: { ...c.owners, green: 0, mid: 0, old: 0 } };
  await paint('three won', d, 'cross'); await paint('three won, home', d, 'home'); await paint('opening again', c, 'green');
  return out;
})) console.log(line);
await b.close();
