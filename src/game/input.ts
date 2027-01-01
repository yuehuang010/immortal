import { screenToWorld, worldToScreen } from '../render/contract';
import { inCombat, whyNotFound } from '../sim/commands';
import type { Company, Settlement } from '../sim/types';
import { isVisible } from '../sim/world';
import type { Game, Speed } from './game';
import { WheelReader } from './wheel';

export interface InputHooks { toggleDesigner(): void; closeModal(): boolean; toggleHelp(): void; toggleMenu(): void; quickSave(): void; heard(): boolean; modalOpen(): boolean }

/** Mouse and keyboard for a match. Returns a per-frame update (camera panning) and a dispose. */
export function attachInput(getGame: () => Game | null, host: HTMLElement, hooks: InputHooks) {
  const keys = new Set<string>();
  const abort = new AbortController(), opt = { signal: abort.signal };
  let mouse = { x: innerWidth / 2, y: innerHeight / 2, inside: false };
  let down: { x: number; y: number } | null = null;
  let pan: { x: number; y: number } | null = null;
  let lastClick = { t: 0, id: -1 };
  let lastGroundClick = { t: 0, x: 0, y: 0 };
  const wheel = new WheelReader();

  /** Screen distance from the pointer to a company's nearest soldier or its banner. */
  const reach = (g: Game, c: Company, sx: number, sy: number): number => {
    const b = worldToScreen(g.view, c.x, c.y);
    let d = Math.hypot(b.x - sx, b.y - sy);
    for (const s of c.soldiers) { const p = worldToScreen(g.view, s.x, s.y - 0.35); d = Math.min(d, Math.hypot(p.x - sx, p.y - sy)); }
    return d;
  };
  const commandable = (g: Game, c: Company) => c.owner === g.me && c.kind !== 'militia';
  /** Militia take no orders, but can be selected on their own to see who they are. */
  const selectable = (g: Game, c: Company) => c.owner === g.me;
  const nearest = (g: Game, sx: number, sy: number, limit: number, ok: (c: Company) => boolean): Company | null => {
    let best: Company | null = null, bd = limit;
    for (const c of g.world.companies) if (ok(c)) { const d = reach(g, c, sx, sy); if (d < bd) { bd = d; best = c; } }
    return best;
  };
  const pickSettlement = (g: Game, sx: number, sy: number): Settlement | null => {
    const p = screenToWorld(g.view, sx, sy);
    return g.world.settlements.find((s) => g.world.players[g.me].explored[Math.floor(s.y) * g.world.map.w + Math.floor(s.x)] && Math.hypot(s.x - p.x, s.y - 0.3 - p.y) < 1.3 + s.level * 0.25) ?? null;
  };

  /**
   * What a left click would take. A direct hit on your company wins, then a settlement, then your
   * nearest company within a generous radius that does not shrink when zoomed out.
   */
  const pick = (g: Game, sx: number, sy: number): { company: Company | null; settlement: Settlement | null } => {
    const z = g.view.camera.zoom, mine = (c: Company) => commandable(g, c);
    const direct = nearest(g, sx, sy, Math.max(12, z * 0.45), mine);
    if (direct) return { company: direct, settlement: null };
    const settlement = pickSettlement(g, sx, sy);
    const guard = (c: Company) => c.owner === g.me && c.kind === 'militia';
    if (settlement) return { company: null, settlement };
    const militia = nearest(g, sx, sy, Math.max(14, z * 0.5), guard);
    if (militia) return { company: militia, settlement: null };
    const magnet = Math.max(34, z * 1.1);
    // Once highlighted, a company holds the pointer a little longer, so moving units are easy to click.
    const held = g.world.companies.find((c) => c.id === g.view.hoverCompany && mine(c));
    const near = nearest(g, sx, sy, magnet, mine);
    if (held && near !== held && reach(g, held, sx, sy) < (near ? reach(g, near, sx, sy) + 10 : magnet * 1.35)) return { company: held, settlement: null };
    if (near) return { company: near, settlement: null };
    const guards = nearest(g, sx, sy, magnet, guard);
    if (guards) return { company: guards, settlement: null };
    return { company: nearest(g, sx, sy, Math.max(20, z * 0.75), (c) => c.owner !== g.me && (g.view.revealAll || isVisible(g.world, g.me, c.x, c.y))), settlement: null };
  };

  const hover = (g: Game) => {
    const { company: c, settlement: s } = mouse.inside && !g.view.dragBox ? pick(g, mouse.x, mouse.y) : { company: null, settlement: null };
    g.view.hoverCompany = c?.id ?? null;
    g.view.hoverSettlement = s?.id ?? null;
    if (g.mode === 'found') {
      const p = screenToWorld(g.view, mouse.x, mouse.y), x = Math.floor(p.x) + 0.5, y = Math.floor(p.y) + 0.5, outpost = g.builder()?.design.front === 'engineer';
      g.view.placement = { x, y, outpost, valid: whyNotFound(g.world, g.me, x, y, outpost) === null };
    }
    const at = g.mode === 'march' || g.mode === 'withdraw' ? screenToWorld(g.view, mouse.x, mouse.y) : null;
    g.view.aim = at && mouse.inside ? { ...at, kind: g.mode as 'march' } : null;
    const hostile = (c && c.owner !== g.me) || (s && s.owner !== g.me);
    host.style.cursor = g.mode !== 'normal' ? 'crosshair' : hostile && g.selected.size ? 'crosshair' : c || s ? 'pointer' : 'default';
  };

  host.addEventListener('pointerdown', (e) => {
    const g = getGame();
    if (!g) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    mouse = { x: e.offsetX, y: e.offsetY, inside: true };
    if (e.button === 1) { pan = { x: e.clientX, y: e.clientY }; host.setPointerCapture(e.pointerId); e.preventDefault(); return; }
    const p = screenToWorld(g.view, mouse.x, mouse.y);
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) {
      if (g.mode !== 'normal') { g.setMode('normal'); return; }
      g.orderAt(p.x, p.y, pickSettlement(g, mouse.x, mouse.y), null, e.shiftKey);
      return;
    }
    if (e.button !== 0) return;
    if (g.mode === 'found') {
      const c = g.builder(), at = g.view.placement;
      if (c && at && g.command({ type: 'order', companyIds: [c.id], order: { type: 'found', x: at.x, y: at.y } })) {
        g.renderer.orderMarker(at.x, at.y, 'found');
        g.setMode('normal');
      }
      return;
    }
    if (g.mode === 'march' || g.mode === 'withdraw') { g.orderAt(p.x, p.y, null, g.mode, e.shiftKey); g.setMode('normal'); return; }
    down = { x: mouse.x, y: mouse.y };
    host.setPointerCapture(e.pointerId);
  }, opt);

  host.addEventListener('pointermove', (e) => {
    const g = getGame();
    mouse = { x: e.offsetX, y: e.offsetY, inside: true };
    if (!g) return;
    if (pan) {
      g.view.camera.x -= (e.clientX - pan.x) / g.view.camera.zoom;
      g.view.camera.y -= (e.clientY - pan.y) / g.view.camera.zoom;
      pan = { x: e.clientX, y: e.clientY };
      g.clampCamera();
    } else if (down && Math.hypot(mouse.x - down.x, mouse.y - down.y) > 10) {
      g.view.dragBox = { x0: Math.min(down.x, mouse.x), y0: Math.min(down.y, mouse.y), x1: Math.max(down.x, mouse.x), y1: Math.max(down.y, mouse.y) };
    }
  }, opt);

  const release = (e: PointerEvent) => {
    const g = getGame();
    if (pan) { pan = null; return; }
    if (!g || !down) return;
    const box = g.view.dragBox, from = down;
    down = null;
    g.view.dragBox = null;
    if (e.type === 'pointercancel') return;
    const mine = g.world.companies.filter((c) => c.owner === g.me && c.kind !== 'militia');
    if (box) {
      // Touching any soldier is enough. An empty box leaves the selection alone.
      const inBox = mine.filter((c) => c.soldiers.some((q) => { const p = worldToScreen(g.view, q.x, q.y - 0.35); return p.x >= box.x0 && p.x <= box.x1 && p.y >= box.y0 && p.y <= box.y1; }));
      if (inBox.length) g.selectCompanies(inBox.map((c) => c.id), e.shiftKey);
      return;
    }
    // Judge the click where the press began: touchpad clicks often slide a few pixels.
    const { company: c, settlement: s } = pick(g, from.x, from.y);
    if (c && selectable(g, c)) {
      const again = performance.now() - lastClick.t < 350 && lastClick.id === c.id;
      lastClick = { t: performance.now(), id: c.id };
      // Double click: every company on screen with the same front line.
      if (again && commandable(g, c)) g.selectCompanies(mine.filter((q) => {
        const p = worldToScreen(g.view, q.x, q.y);
        return q.kind === c.kind && q.design.front === c.design.front && p.x > 0 && p.y > 0 && p.x < g.view.width && p.y < g.view.height;
      }).map((q) => q.id));
      else g.selectCompanies([c.id], e.shiftKey);
      return;
    }
    if (s && s.owner === g.me) { g.selectSettlement(s.id); return; }
    if (c || s) return;
    // A click on open ground keeps what is selected. A double-click closes the settlement ledger, or else lets the units go.
    const now = performance.now();
    const twice = now - lastGroundClick.t < 350 && Math.hypot(lastGroundClick.x - from.x, lastGroundClick.y - from.y) < 14;
    lastGroundClick = { t: now, x: from.x, y: from.y };
    if (!twice || e.shiftKey) return;
    lastGroundClick.t = 0;
    if (g.view.selectedSettlement !== null) g.selectSettlement(null);
    else g.selectCompanies([]);
  };
  host.addEventListener('pointerup', release, opt);
  host.addEventListener('pointercancel', release, opt);
  host.addEventListener('pointerleave', () => { mouse.inside = false; }, opt);
  host.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
  const zoomAt = (g: Game, sx: number, sy: number, factor: number) => {
    const before = screenToWorld(g.view, sx, sy), c = g.view.camera;
    c.zoom = Math.min(72, Math.max(14, c.zoom * factor));
    const after = screenToWorld(g.view, sx, sy);
    c.x += before.x - after.x; c.y += before.y - after.y;
    g.clampCamera();
  };
  host.addEventListener('wheel', (e) => {
    const g = getGame();
    e.preventDefault();
    if (!g) return;
    const capped = Math.max(-60, Math.min(60, e.deltaY));
    // Pinching arrives as a wheel event with ctrlKey set.
    if (e.ctrlKey) { zoomAt(g, e.offsetX, e.offsetY, Math.exp(-Math.max(-25, Math.min(25, e.deltaY)) * 0.012)); return; }
    const source = wheel.read(e as WheelEvent & { wheelDeltaY?: number }, e.timeStamp);
    const pans = e.shiftKey || (g.scrollMode === 'auto' ? source === 'touchpad' : g.scrollMode === 'pan');
    if (!pans) { zoomAt(g, e.offsetX, e.offsetY, Math.exp(-capped * 0.003)); return; }
    const px = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
    // A mouse wheel with Shift held moves the map sideways.
    const sideways = e.shiftKey && e.deltaX === 0;
    g.view.camera.x += ((sideways ? e.deltaY : e.deltaX) * px) / g.view.camera.zoom;
    g.view.camera.y += ((sideways ? 0 : e.deltaY) * px) / g.view.camera.zoom;
    g.clampCamera();
  }, { ...opt, passive: false });
  // Safari reports pinches as its own gesture events.
  let pinch = 1;
  const gesture = (e: Event) => {
    e.preventDefault();
    const g = getGame(), scale = (e as Event & { scale?: number }).scale ?? 1;
    if (e.type === 'gesturestart') pinch = 1;
    else if (g && e.type === 'gesturechange') { zoomAt(g, mouse.x, mouse.y, scale / pinch); pinch = scale; }
  };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) host.addEventListener(t, gesture, { ...opt, passive: false });
  // A pinch over the HUD must not zoom the whole page.
  addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { ...opt, passive: false });

  addEventListener('keydown', (e) => {
    const typing = (e.target as HTMLElement)?.matches?.('input, textarea, select');
    if (e.code === 'Escape' && hooks.closeModal()) return;
    const g = getGame();
    if (g && e.code === 'KeyS' && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) { e.preventDefault(); if (!e.repeat) hooks.quickSave(); return; }
    // Control groups. Ctrl, not ⌘: the browser keeps ⌘ and a number for its tabs.
    const digit = /^Digit(\d)$/.exec(e.code)?.[1];
    if (g && digit && !typing && !e.metaKey && !e.altKey && !hooks.modalOpen()) {
      e.preventDefault();
      if (!e.repeat) g.group(+digit, e.ctrlKey ? 'keep' : e.shiftKey ? 'add' : 'pick');
      return;
    }
    if (!g || typing || e.metaKey || e.ctrlKey || e.altKey) return;
    // Let a focused HUD button keep Space and Enter.
    if ((e.code === 'Space' || e.code === 'Enter') && (e.target as HTMLElement)?.matches?.('button')) return;
    // A dialog is up: only the keys that open and close dialogs reach the game.
    if (hooks.modalOpen() && e.code !== 'KeyB' && e.code !== 'Slash' && e.code !== 'KeyM') return;
    keys.add(e.code);
    if (e.repeat) return;
    const ids = [...g.selected];
    switch (e.code) {
      case 'Space': e.preventDefault(); g.togglePause(); break;
      case 'Escape': if (g.mode !== 'normal') g.setMode('normal'); else if (g.view.selectedSettlement !== null) g.selectSettlement(null); else g.selectCompanies([]); break;
      case 'KeyE': if (ids.length) g.setMode('march'); break;
      case 'KeyR': if (ids.length) g.setMode('withdraw'); break;
      case 'KeyT': if (g.selection().some(inCombat)) g.command({ type: 'rout', companyIds: ids }); break;
      case 'KeyF': if (g.builder()) g.setMode('found'); break;
      case 'KeyX': if (ids.length) g.command({ type: 'order', companyIds: ids, order: { type: 'hold' } }); break;
      case 'KeyB': hooks.toggleDesigner(); break;
      case 'KeyG': g.selectCompanies(g.world.companies.filter((c) => c.owner === g.me && c.kind === 'army').map((c) => c.id)); break;
      case 'KeyH': { const s = g.world.settlements.find((q) => q.owner === g.me); if (s) { g.centerOn(s.x, s.y); g.selectSettlement(s.id); } break; }
      case 'Enter': hooks.heard(); break;
      case 'Slash': hooks.toggleHelp(); break;
      case 'KeyM': hooks.toggleMenu(); break;
      case 'Tab': {
        e.preventDefault();
        const mine = g.world.companies.filter((c) => c.owner === g.me && c.kind !== 'militia');
        if (!mine.length) break;
        const i = mine.findIndex((c) => g.selected.has(c.id)), c = mine[(i + (e.shiftKey ? mine.length - 1 : 1)) % mine.length];
        g.selectCompanies([c.id]);
        g.centerOn(c.x, c.y);
        break;
      }
      case 'Equal': g.setSpeed(({ 0: 1, 1: 2, 2: 4, 4: 4 } as const)[g.speed] as Speed); break;
      case 'Minus': g.setSpeed(({ 0: 0, 1: 1, 2: 1, 4: 2 } as const)[g.speed] as Speed); break;
    }
  }, opt);
  addEventListener('keyup', (e) => keys.delete(e.code), opt);
  addEventListener('blur', () => keys.clear(), opt);

  return {
    update(dt: number) {
      const g = getGame();
      if (!g) return;
      let dx = 0, dy = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx--;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx++;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy--;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy++;
      if (dx || dy) {
        const v = (900 / g.view.camera.zoom) * dt;
        g.view.camera.x += dx * v; g.view.camera.y += dy * v;
        g.clampCamera();
      }
      g.view.showSupply = keys.has('KeyV') || g.mode === 'found';
      hover(g);
    },
    dispose: () => abort.abort(),
  };
}
