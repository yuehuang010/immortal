import { describe, expect, it } from 'vitest';
import { applyCommand, whyNotRecruit } from '../src/sim/commands';
import { findPath, passable } from '../src/sim/path';
import { campFor } from '../src/sim/relief';
import { step } from '../src/sim/step';
import type { World } from '../src/sim/types';
import { createWorld } from '../src/sim/world';
import { type Campaign, conclude, locks, march, newCampaign, whereEarned } from '../src/world/campaign';
import { REALM } from '../src/world/realm';

const all = REALM.regions.filter((r) => r.relief), west: Campaign = { ...newCampaign(REALM, 'normal'), owners: Object.fromEntries(REALM.regions.map((r) => [r.id, r.id === 'home' ? 0 : r.owner])), flags: ['kept'] };
/** Everything held that has to be before this region can be attacked. */
const ready = (id: string): Campaign => ({ ...west, owners: Object.fromEntries(REALM.regions.map((r) => [r.id, r.id === id ? r.owner : 0])) });
const battle = (id: string, c = ready(id)) => { const b = march(REALM, c, id); return { c: b.campaign, w: createWorld(b.seed, b.setup) }; };
const run = (w: World, ticks: number) => { const seen: World['events'] = []; for (let i = 0; i < ticks; i++) { step(w); seen.push(...w.events); } return seen; };
const group = (w: World, name: string) => w.companies.filter((c) => w.script!.groups.find((g) => g.name === name)?.ids.includes(c.id));
const free = (w: World) => { const ids = group(w, 'captors').map((c) => c.id); w.companies = w.companies.filter((c) => !ids.includes(c.id)); return run(w, 10); };

describe('help partway through a battle', () => {
  it('waits in every region that unlocks soldiers, apart from the first lesson', () => {
    expect(all.map((r) => r.id)).toEqual(REALM.regions.filter((r) => r.unlocks?.units?.some((t) => t !== 'settler') && r.id !== REALM.opening).map((r) => r.id));
  });
  it.each(all.map((r) => [r.name, r] as const))('%s: those who join are the soldiers it unlocks', (_, r) => {
    const joins = new Set(r.relief!.joins.flatMap((b) => [b.front, ...(b.support ?? [])]));
    for (const t of r.unlocks!.units!) expect(joins).toContain(t);
  });
  it.each(all.map((r) => [r.name, r.id] as const))('%s: the camp can be reached, and is clear of towns and lairs', (_, id) => {
    const { w } = battle(id), [home, rival] = w.settlements, camp = campFor({ ...w, companies: w.companies.filter((c) => !group(w, 'captors').includes(c)) });
    expect(passable(w.map, camp.x, camp.y)).toBe(true);
    expect(findPath(w.map, home, camp)).toBeTruthy();
    const d = (p: { x: number; y: number }) => Math.hypot(p.x - camp.x, p.y - camp.y);
    expect(d(home)).toBeLessThan(d(rival));
    for (const s of w.settlements) expect(d(s)).toBeGreaterThan(8);
    for (const c of w.companies.filter((q) => q.owner === 2)) expect(d(c)).toBeGreaterThan(6);
    expect(group(w, 'captors').length).toBe(REALM.regions.find((r) => r.id === id)!.relief!.captors.length);
    for (const c of group(w, 'captors')) expect(d(c)).toBeLessThan(5);
    for (const c of group(w, 'guards')) expect(Math.hypot(c.x - rival.x, c.y - rival.y)).toBeLessThan(10);
    run(w, 20 * 30);
    for (const c of group(w, 'captors')) expect([c.state, d(c) < 5]).toEqual(['idle', true]);
  });
  it('unlocks the soldiers and their building at once, and sends them to fight', () => {
    const { w, c } = battle('green', west), town = w.settlements[0], spears = { name: 'x', front: 'spearman' as const, support: [null, null] as [null, null] };
    run(w, 60);
    expect(w.script!.goals.map((g) => g.state)).toEqual(['open', 'hidden']);
    expect(whyNotRecruit(w, town, spears)).toMatch(/not unlocked/);
    expect(applyCommand(w, 0, { type: 'build', settlementId: town.id, building: 'barracks' })).toBe('Not unlocked yet');
    expect(whereEarned(REALM, c, 'buildings', 'barracks')).toBe('Complete the objective to unlock');
    expect(whereEarned(REALM, c, 'buildings', 'stable')).toBe('Unlocked later in the campaign');
    const events = free(w);
    expect(events.filter((e) => e.type === 'unlock').map((e) => e.type === 'unlock' && e.item).sort()).toEqual(['archer', 'barracks', 'spearman']);
    expect(w.script!.goals.map((g) => g.state)).toEqual(['done', 'open']);
    const [hunters] = group(w, 'joined');
    expect([hunters.owner, hunters.design.front, hunters.soldiers.length]).toEqual([0, 'spearman', 7]);
    expect(applyCommand(w, 0, { type: 'order', companyIds: [hunters.id], order: { type: 'march', x: town.x + 4, y: town.y } })).toBeNull();
    expect(applyCommand(w, 0, { type: 'build', settlementId: town.id, building: 'barracks' })).toBeNull();
    run(w, 20 * 25);
    w.players[0].gold = 500;
    expect(applyCommand(w, 0, { type: 'recruit', settlementId: town.id, design: spears })).toBeNull();
  });
  it('is kept if the battle is won and lost if it is not', () => {
    const { w, c } = battle('green', west);
    run(w, 60); free(w);
    expect(locks(REALM, conclude(c, false, w.script)).units).toContain('spearman');
    const won = conclude(c, true, w.script);
    expect(locks(REALM, won).units).not.toContain('spearman');
    expect(won.flags).toContain('kept');
  });
  it('reaching the camp is enough when its guards were driven off', () => {
    const { w } = battle('green', west), [captors] = group(w, 'captors'), [mine] = w.companies.filter((q) => q.owner === 0), at = { x: captors.x, y: captors.y };
    Object.assign(captors, { x: w.settlements[1].x, y: w.settlements[1].y + 4 });
    for (const s of captors.soldiers) Object.assign(s, { x: captors.x, y: captors.y });
    Object.assign(mine, at); for (const s of mine.soldiers) Object.assign(s, at);
    run(w, 10);
    expect(w.script!.goals[0].state).toBe('done');
  });
  it('leaves ordinary matches as they were', () => expect(createWorld(7).script).toBeNull());
});
