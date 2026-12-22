import { describe, expect, it } from 'vitest';
import { place } from '../src/game/designs';
import { applyCommand, whyNotRecruit } from '../src/sim/commands';
import { COMPANY_TYPES, designCost, FRONT_TYPES, UNITS } from '../src/sim/data';
import { step } from '../src/sim/step';
import type { CompanyDesign } from '../src/sim/types';
import { createWorld } from '../src/sim/world';

const plain: CompanyDesign = { name: 'Test', front: 'footman', support: [null, null] };

describe('support posts', () => {
  it.each(COMPANY_TYPES)('take a %s', (t) => {
    expect(place(plain, t, { kind: 'support', slot: 1 })?.support).toEqual([null, t]);
    const w = createWorld(7), s = w.settlements.find((q) => q.owner === 0)!;
    expect(whyNotRecruit(w, s, { ...plain, support: [t, null] })).not.toBe('Invalid company');
  });
  it('do not take a captain, nor the front line a mage', () => {
    const w = createWorld(7), s = w.settlements.find((q) => q.owner === 0)!;
    expect(whyNotRecruit(w, s, { ...plain, support: ['captain', null] })).toBe('Invalid company');
    expect(place(plain, 'mage', { kind: 'front' })).toBeNull();
    expect(whyNotRecruit(w, s, { ...plain, front: 'mage' })).toBe('Invalid company');
  });
  it('archers, and their elite, can lead the line too', () => {
    const w = createWorld(7), s = w.settlements.find((q) => q.owner === 0)!;
    for (const t of ['archer', 'sentinel'] as const) {
      expect(place(plain, t, { kind: 'front' })?.front).toBe(t);
      expect(whyNotRecruit(w, s, { ...plain, front: t })).not.toBe('Invalid company');
    }
  });
  it('change places with the line', () => {
    expect(place({ ...plain, support: ['lancer', null] }, 'lancer', { kind: 'front' }, 0)).toMatchObject({ front: 'lancer', support: ['footman', null] });
  });
  it('cost one soldier each, and fill up', () => {
    const d: CompanyDesign = { ...plain, support: ['footman', 'footman'] };
    expect(designCost(d) - designCost(plain)).toBe(2 * UNITS.footman.cost);
    expect(FRONT_TYPES).toContain('footman');
    const w = createWorld(7), s = w.settlements.find((q) => q.owner === 0)!;
    w.players[0].gold = 999;
    w.companies = w.companies.filter((c) => c.owner !== 0);
    step(w);
    expect(applyCommand(w, 0, { type: 'recruit', settlementId: s.id, design: d })).toBeNull();
    const c = w.companies.at(-1)!;
    for (let i = 0; i < 20 * 120 && c.mustering; i++) step(w);
    expect(c.soldiers.filter((q) => q.type === 'footman')).toHaveLength(6);
  });
});

it('a captain costs 50 gold, and a whole company what the balance pass gave it', () => {
  expect(UNITS.captain.cost).toBe(50);
  const whole = Object.fromEntries(FRONT_TYPES.map((front) => [front, designCost({ name: '', front, support: [null, null] })]));
  expect(whole).toEqual({ footman: 98, spearman: 94, shieldbearer: 134, lancer: 122, vanguard: 146, halberdier: 138, ironguard: 206, knight: 186 });
});
