import { expect, it } from 'vitest';
import { isNewStep, speaksUp } from './aloud';

it('after a right answer Oreo speaks after a mistake or help, at the first of a new step, and else about one time in five', () => {
  expect(speaksUp({ clean: false, newStep: false, roll: 0.99 })).toBe(true);
  expect(speaksUp({ clean: true, newStep: true, roll: 0.99 })).toBe(true);
  const rolls = Array.from({ length: 1000 }, (_, i) => i / 1000);
  expect(rolls.filter((roll) => speaksUp({ clean: true, newStep: false, roll })).length).toBe(200);
});
it('a step is new until one of its questions has been answered', () => {
  expect(isNewStep('s1-add', 1, [{ lesson: 's1-add', step: 0 }])).toBe(true);
  expect(isNewStep('s1-add', 1, [{ lesson: 's1-add', step: 1 }])).toBe(false);
});
