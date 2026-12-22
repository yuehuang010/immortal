// The only script in the page as it is sent: unpacks the game from the text beside it, then puts the game's own page in its place.
import { coder, outline, text } from './coder';
import type { Packed } from './index';

/** This script's own text, left by the few words in the page that run it. */
declare const opening: string;

/** Characters back to bytes: see `characters` in index.ts. */
function unpack(packed: string): Uint8Array {
  const bytes = new Uint8Array(packed.length * 2);
  let bits = 0, held = 0, n = 0;
  for (let i = 0; i < packed.length; i++) {
    const c = packed.charCodeAt(i), v = c - (c < 0xd800 ? 0x100 : 0x900), size = v < 2306 ? 15 : 16;
    bits = (bits << size) | (size === 15 ? v : v + 2306);
    for (held += size; held >= 8; ) bytes[n++] = bits >>> (held -= 8);
    bits &= 255;
  }
  return bytes;
}
/** A canvas. One whose points are read is kept out of the graphics chip, since fetching them back from there is slow. */
function surface(w: number, h: number, willReadFrequently = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently })!;
  g.imageSmoothingQuality = 'high';
  return g;
}
async function show(b: Blob) {
  const img = new Image();
  img.src = URL.createObjectURL(b);
  await img.decode();
  URL.revokeObjectURL(img.src);
  return img;
}
/** Making a painting small dulls it. This brings the edges back: each point moves away from the mean of the four beside it. */
function crisp(img: HTMLImageElement) {
  const { width: w, height: h } = img, g = surface(w, h, true);
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h), from = d.data.slice(), row = w * 4;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) for (let i = (y * w + x) * 4, end = i + 3; i < end; i++)
    d.data[i] = from[i] * 1.6 - (from[i - 4] + from[i + 4] + from[i - row] + from[i + row]) * 0.15;
  g.putImageData(d, 0, 0);
  return g.canvas;
}

const words = (packed: Uint8Array, n: number) => new TextDecoder().decode(text(coder(packed), n));
/** The game's page, read on a second thread while this one makes the pictures. Where a browser allows no second thread, this one reads it. */
function read(packed: Uint8Array, n: number): Promise<string> {
  return new Promise((done) => {
    const here = () => done(words(packed, n));
    try {
      const helper = new Worker(URL.createObjectURL(new Blob([opening])));
      helper.onmessage = ({ data }) => { helper.terminate(); done(data); };
      helper.onerror = here;
      helper.postMessage([packed.slice(), n]);
    } catch { here(); }
  });
}

async function open() {
  const bytes = unpack(document.getElementById('packed')!.textContent!), view = new DataView(bytes.buffer), [listed, front, plain, ...parts] = [0, 1, 2, 3, 4].map((i) => view.getUint32(i * 4));
  let body = 20;
  const take = (n: number) => bytes.subarray(body, (body += n)), [first, second] = parts.map(take);
  const page = read(second, plain), start = text(coder(first), front), list: Packed[] = JSON.parse(new TextDecoder().decode(start.subarray(0, listed)));
  let head = listed;
  /** A picture file, put together again: its start was packed with the list, the rest was already as small as it gets. */
  const file = ([a, b]: [number, number]) => new Blob([start.slice(head, (head += a)), take(b).slice()], { type: 'image/avif' });
  const paint = new Map(list.map(({ name, size, paint, grey, strokes, mask }) => {
    const cut = mask && take(mask[2]), painted = file(paint), faint = grey && file(grey), brush = strokes && file(strokes);
    /** The painting, at its own old size or, for a link to it, as small as it was kept. */
    const make = async (whole: boolean) => {
      const [small, veil, tile] = await Promise.all([painted, faint, brush].map((b) => b && show(b))), from = veil ?? small!, [mw, mh] = mask ?? [from.width, from.height];
      const [w, h] = whole ? size : small!.width > mw ? [small!.width, small!.height] : [mw, mh], g = surface(w, h);
      g.drawImage(tile ? small! : crisp(small!), 0, 0, w, h);
      if (tile) {
        g.globalCompositeOperation = 'hard-light';
        g.fillStyle = g.createPattern(tile, 'repeat')!;
        g.fillRect(0, 0, w, h);
      } else if (cut || veil) {
        const m = surface(mw, mh, true), on = cut && outline(coder(cut), mw, mh);
        if (veil) m.drawImage(veil, 0, 0);
        const d = m.getImageData(0, 0, mw, mh);
        // An outline is only on or off, so its steps are rounded with the four points beside each.
        for (let i = 0; i < mw * mh; i++) d.data[i * 4 + 3] = on ? on[i] * 127 + (on[i - 1] + on[i + 1] + (on[i - mw] | 0) + (on[i + mw] | 0)) * 32 : d.data[i * 4];
        m.putImageData(d, 0, 0);
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(m.canvas, 0, 0, w, h);
      }
      return g.canvas;
    };
    return [name, { make, plain: !cut && !faint && !brush && painted }];
  }));
  // The title waits only for pictures that the page links to. Battle art is made when `load` in src/render/assets.ts first asks.
  Object.assign(globalThis, { painted: (name: string) => paint.get(name)!.make(true) });
  const links: Record<string, string> = {}, linked = Promise.all(list.filter((p) => !p.later).map(async ({ name }) => {
    const { make, plain } = paint.get(name)!;
    links[name] = URL.createObjectURL(plain || await make(false).then((c) => new Promise<Blob>((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('A picture could not be made')))))));
  }));
  const [game] = await Promise.all([page, linked]);
  const made = new DOMParser().parseFromString(game.replace(/art:([\w-]+):/g, (_, name) => links[name] ?? ''), 'text/html');
  const scripts = [...made.querySelectorAll<HTMLScriptElement>('script[type=module]')];
  for (const s of scripts) s.remove();
  document.head.replaceWith(document.adoptNode(made.head));
  document.body.replaceWith(document.adoptNode(made.body));
  // Parsed scripts never run; new ones do.
  for (const { textContent } of scripts) document.body.append(Object.assign(document.createElement('script'), { type: 'module', textContent }));
}

if (typeof document === 'undefined') onmessage = ({ data: [packed, n] }) => postMessage(words(packed, n));
// A moment's pause lets "Opening" show before the work begins.
else setTimeout(() => open().catch((e: Error) => {
  document.body.textContent = `Immortal could not open. It needs a current version of Chrome, Edge, Firefox or Safari. (${e.message})`;
  throw e;
}));
