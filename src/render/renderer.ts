import { type BLEND_MODES, Application, Container, Graphics, GraphicsContext, Sprite, Texture, type WebGLRenderer } from 'pixi.js';
import type { GameRenderer } from './contract';
import { TOWN_ART, artwork, colors, surface, townSize, type Art, type CrestSign } from './art';
import { landscape } from './terrain';
import { minimap, overlays, known } from './vision';
import { tr } from '../i18n';
import { effects, notices, type Cast, type Draw } from './effects';
import { isRecovering } from '../sim/economy';
import { LEVELS, SUPPLY_BACK_AT, rideAs } from '../sim/data';
import { INK, SHADE, SHADOW } from './light';
import { type Figure, type Way, paintSoldier, wayOf } from './motion';
import { unseen } from '../sim/world';
import { poseOf, type Pose } from '../sim/pose';

/** Chinese is drawn in the first of these fonts the computer has. */
const LABEL_FONT = 'bold 28px Georgia, "Songti SC", "Noto Serif SC", "Microsoft YaHei", serif';

// A pool per depth band lets Pixi batch the atlas sprites without rebuilding the scene graph.
function pool(parent: Container, art: Art) {
  const layer = parent.addChild(new Container()),
    sprites: Sprite[] = [];
  let used = 0;
  const draw: Draw = (name, x, y, w, h, alpha = 1, rotation = 0, tint = 0xffffff, ground = 0.5) => {
    let s = sprites[used++];
    const t = (w < 0 && art.left[name]) || art.frames[name];
    if (!s) {
      s = new Sprite(t);
      layer.addChild(s);
      sprites.push(s);
    }
    s.visible = true;
    s.texture = t;
    s.anchor.set(0.5, ground);
    s.position.set(x, y);
    s.scale.set(w / t.width, h / t.height);
    s.alpha = alpha;
    s.rotation = rotation;
    s.tint = tint;
  };
  return {
    draw,
    finish() {
      for (let i = used; i < sprites.length && sprites[i].visible; i++) sprites[i].visible = false;
      used = 0;
    },
  };
}

/**
 * Ways of mixing that let the canvas's own alpha hold the shade while the ground is drawn: the ground leaves it alone, each shadow raises
 * it to its own strength, and one sheet of ink then darkens the ground by that much and makes the canvas solid again.
 * A filter would look the same, but it breaks the frame in two, and the graphics chip has to put the whole screen away and fetch it back.
 */
const GROUND = 'ground' as BLEND_MODES, SHADOWS = 'shadows' as BLEND_MODES, DARKEN = 'shade' as BLEND_MODES;
function teach(renderer: WebGLRenderer) {
  const { gl } = renderer, modes = (renderer.state as unknown as { blendModesMap: Record<string, number[]> }).blendModesMap;
  modes[GROUND] = [gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE];
  modes[SHADOWS] = [gl.ZERO, gl.ONE, gl.ONE, gl.ONE, gl.FUNC_ADD, gl.MAX];
  modes[DARKEN] = [gl.DST_ALPHA, gl.ONE_MINUS_DST_ALPHA, gl.ONE, gl.ZERO];
}

/** Shadows lie flat on the ground, each the outline of what throws it. Where they overlap the darkest counts, so that they do not add up. */
function shadowPool(parent: Container, art: Art, screen: Application['screen']) {
  const layer = parent.addChild(new Container()), sprites: Sprite[] = [];
  layer.blendMode = SHADOWS;
  const sheet = parent.addChild(new Sprite(Texture.WHITE));
  sheet.tint = INK;
  sheet.blendMode = DARKEN;
  let used = 0;
  // `ground` is how far down the picture the ground is. (x, y) is the spot on the ground, and `lift` how far above it the thing hangs.
  function next(t: Sprite['texture']) {
    let s = sprites[used++];
    if (!s) sprites.push((s = layer.addChild(new Sprite(t))));
    return s;
  }
  /** The dark seam where a plot of ground meets the grass, on the side away from the sun. (x, y) is the middle of the picture. */
  const seam = (name: string, x: number, y: number, w: number, h: number) => {
    const t = art.shadows[name], s = next(t);
    s.visible = true;
    s.texture = t;
    s.anchor.set(0.5);
    s.position.set(x + w * 0.012, y + h * 0.018);
    s.skew.x = 0;
    s.scale.set(w / t.width, h / t.height);
    s.alpha = SHADE;
  };
  const draw: Cast = (name, x, y, w, h, ground, lean = 0, lift = 0, alpha = 1) => {
    const t = art.shadows[name], s = next(t);
    const right = SHADOW.x + lean, up = SHADOW.y;
    s.visible = true;
    s.texture = t;
    s.anchor.set(0.5, ground);
    s.position.set(x + SHADOW.x * lift, y - up * lift);
    // Height runs along the ground instead of up the screen.
    s.skew.x = -Math.atan2(right, up);
    s.scale.set(w / t.width, (h / t.height) * Math.hypot(right, up));
    s.alpha = alpha * SHADE;
  };
  return {
    draw,
    seam,
    finish() {
      for (let i = used; i < sprites.length && sprites[i].visible; i++) sprites[i].visible = false;
      sheet.setSize(screen.width, screen.height);
      used = 0;
    },
  };
}

/** The rings chosen companies stand in: one shape, made anew only when the zoom changes, and put down once for each soldier. */
function ringPool(parent: Container, width: number, color: number) {
  const layer = parent.addChild(new Container()), shape = new GraphicsContext(), rings: Graphics[] = [];
  let used = 0, size = 0;
  return {
    draw(x: number, y: number, z: number) {
      if (size !== z) shape.clear().ellipse(0, 0, 0.4 * z, 0.21 * z).stroke({ width, color });
      size = z;
      const g = (rings[used++] ??= layer.addChild(new Graphics(shape)));
      g.visible = true;
      g.position.set(x, y);
    },
    finish() {
      for (let i = used; i < rings.length && rings[i].visible; i++) rings[i].visible = false;
      used = 0;
    },
    dispose: () => shape.destroy(),
  };
}

/** Canvas pixels for each CSS pixel: sharp on a Retina screen, and no finer than that, because every step costs drawing time. */
const sharpness = () => Math.min(2, Math.max(1, devicePixelRatio || 1));

export function createRenderer(): GameRenderer {
  const app = new Application(),
    terrain = new Container(),
    fx = effects();
  const under = new Graphics(),
    details = new Graphics(),
    marks = new Graphics(),
    front = new Graphics();
  let art: Art, land: Awaited<ReturnType<typeof landscape>>, veil: ReturnType<typeof overlays>;
  let scenery: ReturnType<typeof pool>, people: typeof scenery, signs: typeof scenery, gauges: typeof scenery, chosen: ReturnType<typeof ringPool>, pointed: typeof chosen, shadows: ReturnType<typeof shadowPool>;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let clock = 0;
  const troops: { s: { id: number; type: Figure }; x: number; y: number; id: number; depth: number; kind: Pose['kind']; t: number; opacity: number; walked: number; dir: 1 | -1; way: Way }[] = [];
  /** How far each soldier has walked, in tiles, where and when they last did, and whether they are drawn facing right (1) or left (-1), and which way they turn in a fight. */
  const walks = new Map<number, { x: number; y: number; far: number; seen: number; last: number; dir: 1 | -1; way: Way }>();
  let frameCount = 0;
  function prepareLabel(english: string) {
    const text = tr(english), key = 'label/' + text;
    let t = art.frames[key];
    if (!t) {
      const c = surface(400, 44);
      c.font = LABEL_FONT;
      const w = Math.ceil(c.measureText(text).width) + 38;
      c.canvas.width = w;
      c.fillStyle = '#2b190ff0';
      c.strokeStyle = '#d8bb79';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(1, 22);
      c.lineTo(10, 1);
      c.lineTo(w - 10, 1);
      c.lineTo(w - 1, 22);
      c.lineTo(w - 10, 43);
      c.lineTo(10, 43);
      c.closePath();
      c.fill();
      c.stroke();
      c.textAlign = 'center';
      c.font = LABEL_FONT;
      c.fillStyle = '#fff3cf';
      c.fillText(text, w / 2, 31);
      t = art.frames[key] = art.texture(c.canvas);
    }
    return t;
  }
  // Place town names first, then standards, then transient messages.
  const occupied: { x: number; y: number; half: number; h: number }[] = [];
  function reserve(x: number, y: number, half: number, h: number) {
    for (let n = 0; n < 7; n++) {
      const hit = occupied.find(
        (box) => Math.abs(x - box.x) < half + box.half + 3 && Math.abs(y - box.y) < h + box.h + 3,
      );
      if (!hit) break;
      y = hit.y - hit.h - h - 4;
    }
    occupied.push({ x, y, half, h });
    return y;
  }
  /** News that rises from the ground and fades. It has no plate, so it is not taken for the name of a place. */
  function news(text: string, x: number, y: number, a = 1) {
    const key = 'news/' + tr(text);
    let t = art.frames[key];
    if (!t) {
      const c = surface(400, 48);
      c.font = LABEL_FONT.replace('bold', 'italic bold');
      c.canvas.width = Math.ceil(c.measureText(tr(text)).width) + 24;
      c.textAlign = 'center';
      c.font = LABEL_FONT.replace('bold', 'italic bold');
      c.lineJoin = 'round';
      c.lineWidth = 7;
      c.strokeStyle = '#1d0f06e6';
      c.strokeText(tr(text), c.canvas.width / 2, 33);
      c.fillStyle = '#ffe9a6';
      c.fillText(tr(text), c.canvas.width / 2, 33);
      t = art.frames[key] = art.texture(c.canvas);
    }
    signs.draw(key, Math.round(x), Math.round(reserve(x, y, t.width / 4, 11)), t.width / 2, 24, a);
  }
  function label(text: string, x: number, y: number, a = 1) {
    const t = prepareLabel(text), key = 'label/' + tr(text);
    y = reserve(x, y, t.width / 4, 11);
    signs.draw(key, Math.round(x), Math.round(y), t.width / 2, 22, a);
  }
  /** A brass disc with a number on it, made once for each number. */
  function groupDisc(n: number): string {
    const key = 'group/' + n;
    if (!art.frames[key]) {
      const c = surface(40, 40);
      c.beginPath(); c.arc(20, 20, 18, 0, 7);
      c.fillStyle = '#1d0f06'; c.fill();
      c.beginPath(); c.arc(20, 20, 15.5, 0, 7);
      c.fillStyle = '#f2c86a'; c.fill();
      c.lineWidth = 2; c.strokeStyle = '#fff1c2'; c.stroke();
      c.fillStyle = '#2a1406';
      c.font = 'bold 25px Georgia, serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(n), 20, 21.5);
      art.frames[key] = art.texture(c.canvas);
    }
    return key;
  }
  function bar(g: Graphics, x: number, y: number, w: number, p: number, color: number, h = 4) {
    g.rect(x - w / 2 - 1, y - 1, w + 2, h + 2).fill(0x191816);
    if (p > 0) g.rect(x - w / 2, y, w * Math.min(p, 1), h).fill(color);
  }
  /** The same bar, and the parts of the supply sign, as tinted sprites: every company has them, and shapes would be worked out anew each frame. */
  const box = (x: number, y: number, w: number, h: number, color: number, a = 1) => gauges.draw('white', x + w / 2, y + h / 2, w, h, a, 0, color);
  const disc = (x: number, y: number, r: number, color: number, a = 1) => gauges.draw('disc', x, y, r * 2, r * 2, a, 0, color);
  /** A plus in three pieces that do not overlap, so that a faint one is even. `m` is how far its arms reach and `h` half their width. */
  function cross(x: number, y: number, m: number, h: number, color: number, a = 1) {
    box(x - m, y - h, m * 2, h * 2, color, a);
    box(x - h, y - m, h * 2, m - h, color, a);
    box(x - h, y + h, h * 2, m - h, color, a);
  }
  function gauge(x: number, y: number, w: number, p: number, color: number, h: number) {
    box(x - w / 2 - 1, y - 1, w + 2, h + 2, 0x191816);
    if (p > 0) box(x - w / 2, y, w * Math.min(p, 1), h, color);
  }
  return {
    async init(host, world) {
      [art] = await Promise.all([
        artwork(world.map.biome),
        app.init({
          preference: 'webgl',
          autoStart: false,
          // On a Retina screen the pixels are already too small to need it, and smoothing them costs as much time as everything else together.
          antialias: sharpness() < 2,
          resolution: sharpness(),
          autoDensity: true,
          width: host.clientWidth || innerWidth,
          height: host.clientHeight || innerHeight,
          background: 0x090f19,
          // Only while the ground is drawn: see GROUND.
          backgroundAlpha: 0,
        }),
      ]);
      for (const text of Object.values(notices)) prepareLabel(text);
      for (const s of world.settlements) prepareLabel(s.name);
      const white = surface(8), round = surface(64);
      white.fillStyle = round.fillStyle = 'white';
      white.fillRect(0, 0, 8, 8);
      round.arc(32, 32, 32, 0, 7);
      round.fill();
      art.frames.white = art.texture(white.canvas);
      art.frames.disc = art.texture(round.canvas);
      const stage = app.stage;
      const gl = app.renderer as WebGLRenderer;
      teach(gl);
      // After a lost graphics context, as when the computer has slept, Pixi starts a fresh list.
      gl.runners.contextChange.add({ contextChange: () => teach(gl) });
      terrain.blendMode = GROUND;
      stage.addChild(terrain);
      land = await landscape(world.map, art, terrain);
      veil = overlays(world, art);
      terrain.addChild(veil.bounds);
      shadows = shadowPool(stage, art, app.screen);
      stage.addChild(under);
      scenery = pool(stage, art);
      stage.addChild(details);
      chosen = ringPool(stage, 2, 0xffec98);
      pointed = ringPool(stage, 1.4, 0xffffff);
      stage.addChild(veil.mist);
      people = pool(stage, art);
      stage.addChild(marks);
      gauges = pool(stage, art);
      signs = pool(stage, art);
      stage.addChild(front);
      host.appendChild(app.canvas);
    },
    render(w, v, alpha, dt) {
      const { zoom: z } = v.camera,
        L = v.width / 2 - v.camera.x * z,
        T = v.height / 2 - v.camera.y * z;
      const reduced = reduce.matches;
      if (!reduced) clock += dt;
      function inside(x: number, y: number, r = 3 * z) {
        return x > -r && x < v.width + r && y > -r && y < v.height + r;
      }
      const live = (x: number, y: number) => known(w, v, x, y, true);
      const mix = (a: number, b: number) => a + (b - a) * alpha;
      terrain.position.set(L, T);
      terrain.scale.set(z);
      veil.update(w, v);
      for (const s of land.chunks) s.visible = inside(L + (s.x + 8) * z, T + (s.y + 8) * z, 8.1 * z) && veil.seen(s.x, s.y);
      veil.mist.position.set(L, T);
      veil.mist.scale.set(z);
      occupied.length = 0;
      under.clear();
      details.clear();
      marks.clear();
      front.clear();
      for (const i of land.water) {
        const n = w.map.variant[i];
        if (n < 95) continue;
        const x = L + ((i % w.map.w) + 0.5 + 0.28 * Math.sin(n)) * z,
          y = T + (Math.floor(i / w.map.w) + 0.5 + 0.25 * Math.cos(n) + Math.sin(clock + i) * 0.12) * z;
        if (!inside(x, y, z)) continue;
        const d = (0.11 + 0.1 * Math.sin(i * 37 + clock * 2)) * z;
        under
          .moveTo(x - d, y)
          .lineTo(x, y - 1)
          .lineTo(x + d, y);
      }
      under.stroke({ color: 0xcffaf3, alpha: 0.45, width: 1.1 });
      for (const site of w.sites) {
        const x = L + site.x * z,
          y = T + site.y * z;
        if (!inside(x, y) || !known(w, v, site.x, site.y)) continue;
        shadows.draw(site.kind + site.owner, x, y + 0.12 * z, 1.88 * z, 1.88 * z, 0.7);
        shadows.seam(site.kind + site.owner, x, y - 0.26 * z, 1.88 * z, 1.88 * z);
        scenery.draw(site.kind + site.owner, x, y - 0.26 * z, 1.88 * z, 1.88 * z);
        scenery.draw('flag' + site.owner, x + 0.67 * z, y - 0.91 * z, 20, 24);
        if (site.claimant !== null && site.claim > 0) {
          details
            .circle(x, y, z)
            .stroke({ width: 5, color: 0x211a14 })
            .moveTo(x, y - z)
            .arc(x, y, z, -Math.PI / 2, (site.claim * 2 - 0.5) * Math.PI)
            .stroke({ width: 3, color: colors[site.claimant] });
        }
      }
      for (const s of w.settlements) {
        const x = L + s.x * z,
          y = T + s.y * z;
        if (!inside(x, y, 5 * z) || !known(w, v, s.x, s.y)) continue;
        const walls = s.buildings.some((b) => b.type === 'walls' && b.progress >= 1);
        const size = townSize(s.level) * z, building = s.level === 0 && s.upgrade !== null,
          hp = s.hp / s.maxHp,
          sel = s.id === v.selectedSettlement;
        if (sel || s.id === v.hoverSettlement)
          under.ellipse(x, y, size * 0.69, size * 0.5).stroke({ color: sel ? 0xffe593 : 0xffffff, width: 2.4 });
        const kind = TOWN_ART[s.level] + s.owner;
        shadows.draw(kind, x, y + size * 0.06, size, size, 0.73);
        shadows.seam(kind, x, y - size * 0.17, size, size);
        if (walls) shadows.draw('walls' + s.owner, x, y + size * 0.17, size * 1.28, size * 0.84, 0.62);
        if (walls) shadows.seam('walls' + s.owner, x, y + size * 0.073, size * 1.28, size * 0.84);
        scenery.draw(
          kind,
          x,
          y - size * 0.17,
          size,
          size,
          building ? 0.45 + 0.4 * s.upgrade! : 1,
          0,
          hp < 0.45 && !building ? 0xbf967a : 0xffffff,
        );
        if (walls) scenery.draw('walls' + s.owner, x, y + size * 0.073, size * 1.28, size * 0.84);
        const top = y - size * 0.69;
        scenery.draw('flag' + s.owner, x + size * 0.37, top + 10, 26, 30);
        // A name must not hide the player's own people standing where it hangs.
        const hides = w.companies.some((c) => c.owner === v.viewer && Math.abs(c.x - s.x) * z < 90 && Math.abs(T + c.y * z - (top - 21)) < 30 + z * 0.6);
        if (!hides || v.selectedSettlement === s.id) label(s.name, x, top - 21, live(s.x, s.y) ? 1 : 0.65);
        if (sel && s.rally) {
          const rx = L + s.rally.x * z,
            ry = T + s.rally.y * z;
          under.moveTo(x, y).lineTo(rx, ry).stroke({ color: 0xffdc8e, width: 1.5, alpha: 0.7 });
          marks
            .moveTo(rx, ry)
            .lineTo(rx, ry - 25)
            .stroke({ width: 2, color: 0xffe7a6 });
          signs.draw('flag' + s.owner, rx + 8, ry - 23, 17, 20);
        }
        if (hp < 1) {
          const long = Math.max(44, size * 0.64);
          bar(details, x, top - 6, long, hp, hp < 0.38 ? 0xf35330 : 0x8cdb7e);
          if (s.raided && !building) {
            // Its supply is cut, and the pin on the bar shows where it comes back.
            signs.draw('raided', x - long / 2 - 13, top - 4, 20, 20);
            signs.draw('repairedTo', x - long / 2 + long * SUPPLY_BACK_AT, top - 4, 6.4, 16);
          }
          for (let j = 0; j < (1 - hp) * 14; j++) {
            const p = (clock * 0.48 + j * 0.31) % 1;
            details
              .circle(
                x + size * (((j % 3) - 1) * 0.18 + p * 0.15),
                y - size * (0.31 + p * 0.46),
                size * (0.04 + p * 0.095),
              )
              .fill({ color: 0x302b27, alpha: (1 - p) * 0.63 });
          }
        }
        const progress = s.upgrade ?? (s.buildings.find((b) => b.progress < 1)?.progress ?? s.buildings.find((b) => b.improving !== undefined)?.improving);
        if (progress !== undefined) {
          const a = x - size * 0.45,
            b = y + size * 0.2;
          for (let j = 0; j < 3; j++) details.rect(a + j * size * 0.12, b - size * 0.41, 3, size * 0.41).fill(0x60401c);
          for (let j = 0; j < 4; j++) details.rect(a - 2, b - j * size * 0.12, size * 0.32, 3).fill(0xe0af68);
          details.circle(a + size * 0.14, b - size * 0.29, 3 + Math.sin(clock * 9)).fill(0xffdb73);
          bar(details, x, y + size * 0.38, 64, progress, 0xf5c36a);
        }
      }
      let count = 0;
      const banners: {
        x: number;
        y: number;
        id: number;
        ratio: number;
        morale: number;
        rout: boolean;
        supply: 'steady' | 'recovering' | null;
        sel: boolean;
        sign: CrestSign;
        group: number | undefined;
      }[] = [];
      for (const c of w.companies) {
        if (c.owner !== v.viewer && !live(c.x, c.y)) continue;
        const x = L + mix(c.px, c.x) * z,
          y = T + mix(c.py, c.y) * z,
          sel = v.selectedCompanies.has(c.id);
        // The route, then on through the orders given with Shift, with a mark where each ends.
        const queued = (c.next ?? []).flatMap((o): { x: number; y: number }[] => (o.type === 'hold' ? [] : o.type === 'attackSettlement' ? w.settlements.filter((q) => q.id === o.settlementId) : [o]));
        if (sel && (c.path.length || queued.length)) {
          const route = [...c.path, ...queued],
            stops = new Set([...(c.path.length ? [c.path.length - 1] : []), ...queued.map((_, i) => c.path.length + i)]);
          let px = x,
            py = y,
            offset = 0;
          const marks: [number, number][] = [];
          for (const highlight of [false, true]) {
            px = x;
            py = y;
            offset = 0;
            marks.length = 0;
            for (const [k, p] of route.entries()) {
              const tx = L + p.x * z,
                ty = T + p.y * z,
                dx = tx - px,
                dy = ty - py,
                d = Math.hypot(dx, dy);
              if (d < 0.01) continue;
              for (; offset < d; offset += 14) {
                const end = Math.min(d, offset + 7.5);
                under
                  .moveTo(px + (dx * offset) / d, py + (dy * offset) / d)
                  .lineTo(px + (dx * end) / d, py + (dy * end) / d);
              }
              offset -= d;
              px = tx;
              py = ty;
              if (stops.has(k)) marks.push([px, py]);
            }
            under.stroke(
              highlight
                ? { color: 0xffde85, width: 2, alpha: 0.98, cap: 'round' }
                : { color: 0x482915, width: 4, alpha: 0.7, cap: 'round' },
            );
          }
          for (const [mx, my] of marks) under
            .poly([mx, my - 7, mx + 6, my, mx, my + 7, mx - 6, my])
            .fill(0x982f21)
            .stroke({ width: 2, color: 0xffdd82 });
        }
        let health = 0;
        for (const s of c.soldiers) {
          health += s.hp / s.maxHp;
          if (c.owner !== v.viewer && !live(s.x, s.y)) continue;
          const sx = L + mix(s.px, s.x) * z,
            sy = T + mix(s.py, s.y) * z;
          if (!inside(sx, sy)) continue;
          // An enemy's assassin is not there until it strikes. One's own fades while it slips through.
          const hidden = unseen(w, c, s);
          if (hidden && c.owner !== v.viewer && !v.revealAll) continue;
          if (c.owner !== v.viewer && v.hoverCompany === c.id) {
            // Red and broken, so that nobody takes an enemy for a chosen company.
            for (let k = 0; k < 6; k++) {
              const a0 = (k * Math.PI) / 3, a1 = a0 + 0.62;
              for (let j = 0; j <= 4; j++) { const a = a0 + ((a1 - a0) * j) / 4, ex = sx + Math.cos(a) * 0.42 * z, ey = sy + 0.06 * z + Math.sin(a) * 0.22 * z; if (j) details.lineTo(ex, ey); else details.moveTo(ex, ey); }
            }
            details.stroke({ width: 2, color: 0xff5a42, cap: 'round' });
          } else if (sel || v.hoverCompany === c.id) (sel ? chosen : pointed).draw(sx, sy + 0.06 * z, z);
          const pose = poseOf(w, c, s, alpha);
          const row = (troops[count] ??= { s, x: sx, y: sy, id: c.owner, depth: sy, kind: pose.kind, t: 0, opacity: 1, walked: 0, dir: 1, way: 0 });
          const wx = mix(s.px, s.x), wy = mix(s.py, s.y);
          let walk = walks.get(s.id);
          if (!walk) walks.set(s.id, (walk = { x: wx, y: wy, far: 0, seen: 0, last: -99, dir: Math.cos(s.facing) < 0 ? -1 : 1, way: wayOf(s.facing, null) }));
          walk.far += Math.hypot(wx - walk.x, wy - walk.y);
          walk.x = wx;
          walk.y = wy;
          walk.seen = frameCount;
          row.walked = walk.far;
          // Someone heading straight up or down the screen keeps the side they had, and a stop of a split second is no stop.
          const across = Math.cos(s.facing), now = w.tick + alpha;
          if (Math.abs(across) > 0.2) walk.dir = across < 0 ? -1 : 1;
          if (pose.kind === 'walk') walk.last = now;
          row.dir = walk.dir;
          row.way = walk.way = wayOf(s.facing, walk.way);
          // A captain of riders rides too.
          row.s = s.type === 'captain' && rideAs(c, 'captain') !== 'captain' ? { id: s.id, type: 'captainRide' } : s;
          row.x = sx;
          row.y = sy;
          row.id = c.owner;
          row.kind = (pose.kind === 'rest' || pose.kind === 'guard') && now - walk.last >= 0 && now - walk.last < 3 ? 'walk' : pose.kind;
          row.opacity = hidden && c.state === 'fighting' ? 0.5 : 1;
          row.t = 't' in pose ? pose.t : 0;
          // At equal depth let the blow read in front of the target's shield.
          row.depth = sy + (pose.kind === 'strike' ? Math.max(0, 0.5 - pose.t) * z * 0.42 : 0);
          count++;
        }
        if (inside(x, y, 4 * z) && c.soldiers.length && !v.plain) {
          const supplied = c.owner === v.viewer && c.supplied && c.state !== 'routing';
          const recovering = supplied && isRecovering(w, c);
          const badge = recovering || (supplied && c.kind !== 'militia');
          // The middle of the crest is the company's centre, the very point whose ground decides supply. Never nudge it aside.
          banners.push({
            x,
            y,
            id: c.owner,
            ratio: health / c.rosterSize,
            morale: c.morale * 0.01,
            rout: c.state === 'routing',
            supply: recovering ? 'recovering' : badge ? 'steady' : null,
            sel,
            sign: c.design.front === 'engineer' || c.design.front === 'settler' ? c.design.front : '',
            group: c.owner === v.viewer ? v.groups?.get(c.id) : undefined,
          });
        }
      }
      troops.length = count;
      // Forget the dead and those long out of sight.
      if (++frameCount % 600 === 0) for (const [id, walk] of walks) if (frameCount - walk.seen > 600) walks.delete(id);
      troops.sort((a, b) => a.depth - b.depth);

      fx.paint(marks, people.draw, shadows.draw, news, L, T, z, dt, w.tick + alpha, reduced, live);
      for (const row of troops) {
        paintSoldier(people.draw, shadows.draw, row.s, row.id, row.kind, row.t, row.x, row.y, z, clock, reduced, fx.recoil.get(row.s.id) ?? 0, row.opacity, row.walked, row.dir, row.way);
      }
      for (const b of banners) {
        const { x, y, id, sel } = b,
          k = Math.max(0.78, Math.min(1.2, z / 34)),
          w = 32 * k;
        if (sel)
          marks
            .circle(x, y, 16 * k)
            .fill({ color: 0xffe691, alpha: 0.36 })
            .stroke({ width: 1.5, color: 0xfff1a8 });
        signs.draw('flag' + (b.rout ? 3 : id + b.sign), x, y, 23 * k, 27 * k);
        // The number key it is kept under, on a little brass disc at the crest's upper left.
        if (b.group !== undefined) signs.draw(groupDisc(b.group), Math.round(x - 13 * k), Math.round(y - 7 * k), 15 * k, 15 * k);
        gauge(x, y + 14 * k, w, b.ratio, b.ratio < 0.3 ? 0xff713c : 0x93df73, 3);
        gauge(x, y + 18 * k, w, b.morale, b.morale < 0.3 ? 0xff9242 : 0x76d8ff, 2.5);
        if (b.supply) {
          const active = b.supply === 'recovering';
          const r = Math.max(6, Math.round(7 * k));
          const cx = Math.round(x + 12 * k + r), cy = Math.round(y);
          // In supply the plus beats gently; while wounds close or recruits join it beats harder and gives off little pluses.
          const beat = reduced ? 0 : Math.max(0, Math.sin(clock * (active ? 4.2 : 2.6) + x * 0.013)) ** 3;
          const R = r * (1 + beat * (active ? 0.18 : 0.08));
          if (active) {
            disc(cx, cy, R + 4 + beat * 2, 0x8aff99, 0.22 + beat * 0.25);
            if (!reduced) for (let i = 0; i < 3; i++) {
              const t = (clock * 0.6 + i / 3 + x * 0.0071) % 1, m = Math.max(3, 4.2 * k) * (1 - t * 0.35), h = Math.max(1.1, 1.3 * k), fade = Math.min(1, t * 6) * (1 - t);
              const mx = cx + Math.sin((t + i) * 5.1) * 5 * k, my = cy - R - 4 - t * 24 * k;
              cross(mx, my, m + 1, h + 1, 0x0d2412, fade * 0.75);
              cross(mx, my, m, h, 0xc4ff9c, fade);
            }
          }
          disc(cx, cy, R + 1, 0x132718);
          disc(cx, cy, R, active ? 0xd6ffac : 0xa5b772);
          disc(cx, cy, R - 1, active ? 0x22aa56 : 0x22673f);
          cross(cx, cy, R - 2, 1, active ? 0xffffe4 : 0xddffcb);
        }
      }
      const shown = v.pointOut !== null && !w.script?.saying.length && v.selectedSettlement === null && !v.selectedCompanies.size ? w.companies.find((c) => c.id === v.pointOut) : null;
      if (shown) {
        const x = L + mix(shown.px, shown.x) * z, y = T + mix(shown.py, shown.y) * z, k = reduced ? 0.5 : (Math.sin(clock * 3) + 1) / 2;
        // Broken, because a whole ring is what a selected company stands in.
        const rx = (1.75 + 0.14 * k) * z, ry = (1.15 + 0.09 * k) * z;
        for (const dark of [true, false]) for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          for (let j = 0; j <= 4; j++) { const t = a + j * 0.085; j ? front.lineTo(x + Math.cos(t) * rx, y + Math.sin(t) * ry) : front.moveTo(x + Math.cos(t) * rx, y + Math.sin(t) * ry); }
          front.stroke(dark ? { width: 7, color: 0x2a1605, alpha: 0.6, cap: 'round' } : { width: 4, color: 0xffe07a, alpha: 0.7 + 0.3 * k, cap: 'round' });
        }
      }
      if (v.aim) {
        const ax = L + v.aim.x * z, ay = T + v.aim.y * z, color = v.aim.kind === 'march' ? 0xffde85 : 0x9fe6ff;
        for (const dark of [true, false]) {
          for (const c of w.companies) {
            if (!v.selectedCompanies.has(c.id)) continue;
            const x = L + mix(c.px, c.x) * z, y = T + mix(c.py, c.y) * z, d = Math.hypot(ax - x, ay - y);
            for (let at = 24; at < d - 10; at += 15) front.moveTo(x + ((ax - x) * at) / d, y + ((ay - y) * at) / d).lineTo(x + ((ax - x) * Math.min(d - 10, at + 8)) / d, y + ((ay - y) * Math.min(d - 10, at + 8)) / d);
          }
          front.ellipse(ax, ay, 0.5 * z, 0.3 * z);
          front.stroke(dark ? { color: 0x2a1605, width: 5, alpha: 0.6, cap: 'round' } : { color, width: 2.4, cap: 'round' });
        }
        front.moveTo(ax, ay).lineTo(ax, ay - 34).stroke({ width: 3, color: 0x2a1605 }).moveTo(ax, ay).lineTo(ax, ay - 34).stroke({ width: 1.6, color: 0xffe7a6 });
        signs.draw('flag' + v.viewer, ax + 11, ay - 27, 24, 28);
      }
      if (v.placement) {
        const p = v.placement,
          x = L + p.x * z,
          y = T + p.y * z,
          color = p.valid ? 0x96ffa6 : 0xff6555;
        front
          .circle(x, y, LEVELS[p.outpost ? 0 : 1].supply * z)
          .fill({ color, alpha: 0.09 })
          .stroke({ color, width: 2 });
        front.circle(x, y, 1.38 * z).stroke({ color, width: 2 });
        signs.draw(TOWN_ART[p.outpost ? 0 : 1] + v.viewer, x, y - 0.45 * z, townSize(p.outpost ? 0 : 1) * z, townSize(p.outpost ? 0 : 1) * z, 0.72, 0, color);
      }
      if (v.dragBox) {
        const { x0, y0, x1, y1 } = v.dragBox;
        front
          .rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0))
          .fill({ color: 0xa6e2ff, alpha: 0.14 })
          .stroke({ color: 0xffefae, width: 1.5 });
      }
      shadows.finish();
      scenery.finish();
      people.finish();
      signs.finish();
      gauges.finish();
      chosen.finish();
      pointed.finish();
      app.render();
    },
    onTick(w, v) {
      for (const s of w.settlements) prepareLabel(s.name);
      for (const e of w.events) if ('x' in e && known(w, v, e.x, e.y, true)) fx.add(e, w.tick);
    },
    orderMarker(x, y, type) {
      fx.add({ x, y, type });
    },
    drawMinimap: minimap,
    resize(width, height) {
      // The window may have moved to another screen.
      app.renderer.resize(width, height, sharpness());
    },
    destroy() {
      app.destroy(true, { children: true });
      chosen.dispose();
      pointed.dispose();
      art.dispose();
    },
  };
}
