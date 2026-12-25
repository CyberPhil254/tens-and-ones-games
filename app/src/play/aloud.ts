import type { Attempt } from '../data/profile';

/** About one plain right answer in this many is also said aloud. */
export const ALOUD_ONE_IN = 5;

/**
 * Whether Oreo says anything after a right answer. The chime, Oreo's wag and the words on the screen always come.
 * She speaks when it helps: after a mistake or help on this question, and at the first right answer of a step that is
 * new to the child. Otherwise only now and then, so that praise stays worth something. `roll` is a random number from 0 to 1.
 */
export const speaksUp = ({ clean, newStep, roll }: { clean: boolean; newStep: boolean; roll: number }): boolean => !clean || newStep || roll < 1 / ALOUD_ONE_IN;

/** No question of this lesson step has been answered before, in earlier rounds or in this one. */
export const isNewStep = (lesson: string, step: number, before: readonly Pick<Attempt, 'lesson' | 'step'>[]): boolean => !before.some((a) => a.lesson === lesson && a.step === step);
