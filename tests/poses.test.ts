import { expect, it } from 'vitest';
import places from '../src/render/assets/poses.json';
import { wayOf } from '../src/render/motion';
import { UNITS } from '../src/sim/data';

it('has painted steps and fallen poses for every unit', () => {
  const missing = Object.keys(UNITS).flatMap((type) => ['StepA', 'PassA', 'StepB', 'PassB', 'Falling', 'Fallen'].map((pose) => type + pose)).filter((name) => !(name in places));
  expect(missing).toEqual([]);
});

it('has every fighter painted from all sides', () => {
  const fighters = Object.keys(UNITS).filter((type) => type !== 'settler');
  const missing = fighters.flatMap((type) => ['Guard', 'Up', 'Out'].flatMap((pose) => ['S', 'SE', 'N', 'NE'].map((view) => type + pose + view))).filter((name) => !(name in places));
  expect(missing).toEqual([]);
});

it('turns soldiers to the nearest eighth, and not back and forth on the line between two', () => {
  const eighth = Math.PI / 4;
  for (let i = 0; i < 8; i++) for (const turn of [-1, 0, 1]) expect(wayOf((i + turn * 8) * eighth + 0.1, null)).toBe(i);
  expect(wayOf(0.55 * eighth, 0)).toBe(0);
  expect(wayOf(0.55 * eighth, 1)).toBe(1);
  expect(wayOf(-0.55 * eighth, 0)).toBe(0);
  expect(wayOf(-0.7 * eighth, 0)).toBe(7);
  expect(wayOf(Math.PI * 2 - 0.2 * eighth, 0)).toBe(0);
  expect(wayOf(2 * eighth, 0)).toBe(2);
});
