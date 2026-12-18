// Painted art that code refers to by name. Art used only by the stylesheets is linked from there.
const files = import.meta.glob<string>(
  './assets/{host,town,land,land-*,grass,grass-*,poses,elites,gold,wood,stone,iron,mana,crest,seal,crown,compass,bridge-ew,bridge-ns,bridge-ew-west,bridge-ew-east,bridge-ns-north,bridge-ns-south,hideout,market,stable,barracks,defeat,heads,outpost}.webp',
  { eager: true, query: '?url', import: 'default' },
);

/**
 * In the one-page build each file arrives as a long data: address. Icons repeat their address in the markup,
 * so unpack the art once and hand out short blob: addresses instead.
 */
function short(url: string): string {
  if (!url.startsWith('data:')) return url;
  const comma = url.indexOf(','), raw = atob(url.slice(comma + 1)), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: url.slice(5, url.indexOf(';')) }));
}

const urls: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) urls[path.slice('./assets/'.length, -'.webp'.length)] = short(url);

export function asset(name: string): string {
  if (!urls[name]) throw new Error(`No painted art called "${name}"`);
  return urls[name];
}
