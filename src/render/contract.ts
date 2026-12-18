// The seam between the game (Claude) and the visuals (Astra). Change it only by agreement.
import type { Formation, PlayerId, World } from '../sim/types';

export interface Camera {
  /** Tile coordinates at the centre of the viewport. */
  x: number;
  y: number;
  /** CSS pixels per tile. Ranges from 14 to 72; 34 is the default. */
  zoom: number;
}

export interface ViewState {
  /** Whose fog of war is shown. */
  viewer: PlayerId;
  camera: Camera;
  /** Viewport size in CSS pixels. */
  width: number;
  height: number;
  selectedCompanies: ReadonlySet<number>;
  selectedSettlement: number | null;
  hoverCompany: number | null;
  hoverSettlement: number | null;
  /** Drag-selection rectangle in CSS pixels, or null. */
  dragBox: { x0: number; y0: number; x1: number; y1: number } | null;
  /** Ghost shown while choosing where a village, or an outpost, is to stand. */
  placement: { x: number; y: number; valid: boolean; outpost: boolean } | null;
  /** Where the pointer is while the player chooses a place to go to. */
  aim: { x: number; y: number; kind: 'march' | 'withdraw' } | null;
  /** A company to point out to a player who has not chosen one yet. */
  pointOut: number | null;
  /** Draw supply territory strongly (held key or placement); otherwise only a subtle border. */
  showSupply: boolean;
  /** Fog off, for debugging and after the match ends. */
  revealAll: boolean;
  /** The number key each company is kept under, the lowest if under several: shown on its crest. */
  groups?: ReadonlyMap<number, number>;
  /** Soldiers only, with no company crests over them: for the workbenches. */
  plain?: boolean;
}

export type OrderMarkerKind = 'march' | 'withdraw' | 'attack' | 'found';

export interface GameRenderer {
  /** Load assets and create the canvas inside `host`. Must be awaited before any other call. */
  init(host: HTMLElement, world: World): Promise<void>;
  /**
   * Draw one frame. `alpha` in 0..1 interpolates px,py -> x,y between sim ticks.
   * `dt` is real seconds since the last frame, for effects and ambient animation.
   */
  render(world: World, view: ViewState, alpha: number, dt: number): void;
  /** Called exactly once per sim tick, right after it, so `world.events` is never missed or repeated. */
  onTick(world: World, view: ViewState): void;
  /** Brief marker where the player gave an order. */
  orderMarker(x: number, y: number, kind: OrderMarkerKind): void;
  /** Draw the minimap, including the camera rectangle, to fill `canvas` (2D context). Called about 8 times a second. */
  drawMinimap(canvas: HTMLCanvasElement, world: World, view: ViewState): void;
  resize(width: number, height: number): void;
  destroy(): void;
}

/** Screen <-> world is a plain top-down mapping; the renderer must match it exactly. */
export const worldToScreen = (v: ViewState, x: number, y: number) => ({
  x: (x - v.camera.x) * v.camera.zoom + v.width / 2,
  y: (y - v.camera.y) * v.camera.zoom + v.height / 2,
});
export const screenToWorld = (v: ViewState, sx: number, sy: number) => ({
  x: (sx - v.width / 2) / v.camera.zoom + v.camera.x,
  y: (sy - v.height / 2) / v.camera.zoom + v.camera.y,
});

export type { Formation };
