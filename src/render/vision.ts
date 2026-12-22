import { goalPlaces } from '../sim/script';
import { colors } from './art';
import { Sprite, Graphics, Container } from 'pixi.js';
import { surface, ink, type Art } from './art';
import type { World } from '../sim/types';
import type { ViewState } from './contract';

export function known(w: World, v: ViewState, x: number, y: number, live = false) {
  if (x < 0 || y < 0 || x >= w.map.w || y >= w.map.h) return false;
  const p = w.players[v.viewer],
    i = Math.floor(y) * w.map.w + Math.floor(x);
  return v.revealAll || !!(live ? p.visible : p.explored)[i];
}

export function overlays(w: World, art: Art) {
  const { w: W, h: H } = w.map;
  const fog = surface(W, H),
    data = fog.createImageData(W, H);
  const mist = new Sprite(art.texture(fog.canvas));
  mist.texture.source.autoGenerateMipmaps = false;
  const bounds = new Container();
  const fill = surface(W, H);
  const wash = bounds.addChild(new Sprite(art.texture(fill.canvas)));
  const seam = bounds.addChild(new Graphics());
  let last = '', all = false;
  // The least fog over each block of 16 by 16 tiles. Ground under solid fog need not be drawn at all.
  const across = Math.ceil(W / 16), least = new Uint8Array(across * Math.ceil(H / 16));
  function update(world: World, v: ViewState) {
    const p = world.players[v.viewer];
    mist.visible = !v.revealAll;
    all = v.revealAll;
    let dirty = false;
    if (mist.visible) {
      for (let i = 0; i < W * H; i++) {
        const a = p.visible[i] ? 0 : p.explored[i] ? 154 : 255;
        if (data.data[4 * i + 3] === a) continue;
        data.data.set([9, 15, 25, a], 4 * i);
        dirty = true;
      }
      if (dirty) {
        fog.putImageData(data, 0, 0);
        mist.texture.source.update();
        least.fill(255);
        // A tile's fog runs a little way over its neighbours, so it counts for the blocks beside it too.
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const a = data.data[4 * (y * W + x) + 3];
          if (a === 255) continue;
          for (const by of [y - 1, y + 1]) for (const bx of [x - 1, x + 1]) if (bx >= 0 && by >= 0 && bx < W && by < H) {
            const b = (by >> 4) * across + (bx >> 4);
            least[b] = Math.min(least[b], a);
          }
        }
      }
    }
    const strong = v.showSupply || !!v.placement;
    const zoom = Math.round(v.camera.zoom);
    const key = [p.id, p.supplyVersion, strong, zoom].join('/');
    if (last === key) return;
    last = key;
    wash.visible = strong;
    if (strong) {
      fill.clearRect(0, 0, W, H);
      fill.fillStyle = ink[p.id];
      p.supply.forEach((a, i) => {
        if (a) fill.fillRect(i % W, Math.floor(i / W), 1, 1);
      });
      wash.alpha = 0.2;
      wash.texture.source.update();
    }
    // Draw only the exposed perimeter of the same discs used in refreshSupply.
    // Work in screen pixels so the stitches stay fine at every zoom level.
    const circles = world.settlements
      .filter((s) => s.owner === p.id && !s.raided)
      .map((s) => ({ x: s.x, y: s.y, r: s.supplyRadius }));
    seam.clear();
    seam.scale.set(1 / zoom);
    for (const highlight of [false, true]) {
      for (const circle of circles) {
        const { x, y, r } = circle,
          n = Math.round((2 * Math.PI * r * zoom) / (p.id === 1 ? 11 : 15));
        const step = (2 * Math.PI) / n;
        for (let j = 0; j < n; j++) {
          const angle = j * step,
            dx = Math.cos(angle),
            dy = Math.sin(angle),
            cx = x + dx * r,
            cy = y + dy * r;
          if (
            cx < 0 ||
            cy < 0 ||
            cx > W ||
            cy > H ||
            circles.some((c) => c !== circle && (cx - c.x) ** 2 + (cy - c.y) ** 2 < c.r * c.r)
          )
            continue;
          const len = p.id === 1 ? 3 : 4.9;
          seam.moveTo(cx * zoom + dy * len, cy * zoom - dx * len).lineTo(cx * zoom - dy * len, cy * zoom + dx * len);
        }
      }
      seam.stroke(
        highlight
          ? {
              width: strong ? 2.5 : 1.4,
              color: strong ? colors[p.id] : [0x86ceff, 0xff9681, 0xffce76][p.id],
              alpha: strong ? 1 : 0.86,
              cap: 'round',
            }
          : { width: strong ? 4 : 3, color: 0x271809, alpha: strong ? 0.93 : 0.62, cap: 'round' },
      );
    }
  }
  /** Whether any of the ground in the block that starts at this tile can be seen. */
  const seen = (x: number, y: number) => all || least[(y >> 4) * across + (x >> 4)] < 255;
  return { mist, bounds, update, seen };
}

const palette = [0x84945c, 0x395735, 0xb19f6a, 0x376e85, 0x706c65, 0xccad73, 0x90b5ab];
const minimaps = new WeakMap<HTMLCanvasElement, { ctx: CanvasRenderingContext2D; pixels: ImageData }>();
export function minimap(canvas: HTMLCanvasElement, w: World, v: ViewState) {
  const ctx = canvas.getContext('2d')!,
    { w: W, h: H, terrain } = w.map,
    p = w.players[v.viewer];
  const sx = canvas.width / W,
    sy = canvas.height / H;
  ctx.save();
  ctx.scale(sx, sy);
  let layer = minimaps.get(canvas);
  if (!layer || layer.pixels.width !== W || layer.pixels.height !== H) {
    layer = { ctx: surface(W, H), pixels: ctx.createImageData(W, H) };
    minimaps.set(canvas, layer);
  }
  const d = layer.pixels.data;
  for (let i = 0; i < terrain.length; i++) {
    const color = p.explored[i] || v.revealAll ? palette[terrain[i]] : 0x0a111b;
    const brightness = p.explored[i] && !p.visible[i] && !v.revealAll ? 0.53 : 1;
    d[4 * i] = (color >> 16) * brightness;
    d[4 * i + 1] = ((color >> 8) & 255) * brightness;
    d[4 * i + 2] = (color & 255) * brightness;
    d[4 * i + 3] = 255;
  }
  layer.ctx.putImageData(layer.pixels, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(layer.ctx.canvas, 0, 0);
  ctx.lineWidth = 0.54;
  ctx.strokeStyle = '#181717';
  for (const a of [...w.sites, ...w.settlements, ...w.companies]) {
    if (!known(w, v, a.x, a.y, 'soldiers' in a)) continue;
    ctx.fillStyle = ink[a.owner];
    ctx.beginPath();
    const half = 'level' in a && a.level === 0 ? 1.2 : 1.65; // an outpost is smaller
    if ('level' in a) ctx.rect(a.x - half, a.y - half, 2 * half, 2 * half);
    else if ('soldiers' in a) ctx.arc(a.x, a.y, 1.2, 0, 7);
    else {
      ctx.moveTo(a.x - 1.4, a.y);
      ctx.lineTo(a.x, a.y - 1.4);
      ctx.lineTo(a.x + 1.4, a.y);
      ctx.lineTo(a.x, a.y + 1.4);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
  }
  // Where an objective is to be done.
  for (const a of v.viewer === 0 ? goalPlaces(w) : []) for (const [width, color] of [[2.2, '#181717'], [1.1, '#ffd873']] as const) {
    ctx.lineWidth = width; ctx.strokeStyle = color;
    ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, 7); ctx.stroke();
  }
  const { x, y, zoom } = v.camera,
    dx = v.width / zoom,
    dy = v.height / zoom;
  ctx.lineWidth = 1.5 / sx;
  ctx.strokeStyle = '#fffae2';
  ctx.strokeRect(x - dx / 2, y - dy / 2, dx, dy);
  ctx.restore();
}
