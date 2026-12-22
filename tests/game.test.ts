import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Game } from '../src/game/game';
import type { GameRenderer } from '../src/render/contract';
import type { GameEvent } from '../src/sim/types';

const design = { name: 'Levy', front: 'footman' as const, support: [null, null] as [null, null] };

describe("news of the player's own commands", () => {
  beforeEach(() => { vi.stubGlobal('innerWidth', 1440); vi.stubGlobal('innerHeight', 900); });
  afterEach(() => vi.unstubAllGlobals());

  it('reaches the page, the sounds and the picture, once each, with the next tick', () => {
    const page: GameEvent[] = [], sounds: GameEvent[] = [], picture: GameEvent[] = [];
    const renderer = { onTick: (w) => void picture.push(...w.events), render: () => {} } as Partial<GameRenderer> as GameRenderer;
    const g = new Game(renderer, 7, 'normal'), town = g.world.settlements.find((s) => s.owner === g.me)!;
    g.onEvents = (e) => void page.push(...e);
    g.onTick = () => void sounds.push(...g.world.events);
    const mine = (list: GameEvent[]) => list.filter((e) => e.type === 'companyMustered' && e.owner === g.me).length;
    g.world.players[g.me].gold = 9999;
    for (let i = 0; i < 3; i++) g.frame(0.05);
    // Ordered during a pause, which is when most orders are given.
    g.setSpeed(0);
    expect(g.command({ type: 'recruit', settlementId: town.id, design })).toBe(true);
    g.frame(0.05);
    expect([page, sounds, picture].map(mine)).toEqual([0, 0, 0]);
    g.setSpeed(1);
    for (let i = 0; i < 10; i++) g.frame(0.05);
    expect([page, sounds, picture].map(mine)).toEqual([1, 1, 1]);
  });
});
