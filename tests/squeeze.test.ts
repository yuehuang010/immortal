import { expect, test } from 'vitest';
import { coder, outline, text } from '../squeeze/coder';
import { pack } from '../squeeze/repeats';

test('text comes back from the packed page as it went in, and smaller', () => {
  const plain = new TextEncoder().encode('Hold the land that feeds them. 不朽 '.repeat(200) + Array.from({ length: 3000 }, (_, i) => String.fromCharCode(32 + ((i * i * 7) % 90))).join(''));
  const packed = pack(plain);
  expect(packed.length).toBeLessThan(plain.length / 2);
  expect(text(coder(packed), plain.length)).toEqual(plain);
});

test('an outline comes back as it went in', () => {
  const w = 90, h = 61, disc = Uint8Array.from({ length: w * h }, (_, i) => (Math.hypot((i % w) - w / 2, Math.floor(i / w) - h / 2) < h / 3 || i % 97 === 0 ? 1 : 0)), c = coder();
  outline(c, w, h, disc);
  expect(outline(coder(c.end()), w, h)).toEqual(disc);
});
