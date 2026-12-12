/**
 * Progress from the old game (the single-file game at the repository root), brought into a child's profile here.
 *
 * The old game keeps, for each of its eleven games, the level she is on and whether she has finished it, and a
 * count of bones. The lessons here are built from the same game levels (and from new ones), so what she had
 * passed there is kept here step by step:
 *   - a step counts as passed when, for one of the old game levels it draws on, she had finished that game or was
 *     on a higher level of it;
 *   - a lesson keeps its leading run of passed steps: she goes on at the first step she had not passed;
 *   - a lesson whose every step was passed is marked as known, like a lesson the starting check places: it shows as
 *     done on her path, comes back in review, and earns no reward (rewards are for what she learns by playing here);
 *   - her bones come along.
 * Nothing is ever taken away: a step she is already further on here stays.
 */
import { LESSONS, type Lesson } from '../engine/curriculum';
import { place } from '../engine/rules';
import { lessonState, type Day } from '../engine/state';
import type { ProfileData } from './profile';

/** The games of the old game and how many levels each had. */
const OLD_LEVELS: Record<string, number> = { five: 3, pack: 3, look: 3, names: 3, walk: 3, friends: 3, jump: 4, fill: 4, take: 4, mystery: 3, story: 3 };

export interface OldProgress {
  level: Record<string, number>;
  done: Record<string, boolean>;
  bones: number;
  /** Best Quick Paws time in seconds; 0 when there is none. */
  best: number;
}

/** Reads what the old game saved (its "tens-ones" entry, as text). Null when it is not that, or holds no progress. */
export function readOldProgress(text: string): OldProgress | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as { level?: unknown; done?: unknown; stars?: unknown; best?: unknown };
  const rec = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
  const level: Record<string, number> = {}, done: Record<string, boolean> = {};
  let bones = 0;
  for (const [game, max] of Object.entries(OLD_LEVELS)) {
    const l = Number(rec(s.level)[game]);
    if (Number.isFinite(l) && l >= 1) level[game] = Math.min(Math.floor(l), max);
    if (rec(s.done)[game] === true) done[game] = true;
  }
  for (const v of Object.values(rec(s.stars))) if (typeof v === 'number' && Number.isFinite(v) && v > 0) bones += Math.floor(v);
  const best = typeof s.best === 'number' && Number.isFinite(s.best) && s.best > 0 ? Math.floor(s.best) : 0;
  if (!bones && !Object.keys(done).length && !Object.values(level).some((l) => l > 1)) return null;
  return { level, done, bones: Math.min(bones, 100_000), best };
}

/** How many leading steps of a lesson she had passed in the old game. */
function passedSteps(lesson: Lesson, old: OldProgress): number {
  let n = 0;
  for (const step of lesson.steps) {
    const passed = step.from.some((a) => a.game in OLD_LEVELS && (old.done[a.game] || (old.level[a.game] ?? 1) > a.level));
    if (!passed) break;
    n++;
  }
  return n;
}

export interface Kept { lesson: Lesson; steps: number; all: boolean }
/** What the old progress keeps for her here, lesson by lesson, in the order of the units. */
export const keptFrom = (old: OldProgress): Kept[] =>
  LESSONS.map((lesson) => ({ lesson, steps: passedSteps(lesson, old), all: false }))
    .filter((k) => k.steps > 0)
    .map((k) => ({ ...k, all: k.steps === k.lesson.steps.length }));

/** The child's data with the old progress added. */
export function carryOver(d: ProfileData, old: OldProgress, today: Day): ProfileData {
  let child = d.child;
  for (const { lesson, steps, all } of keptFrom(old)) {
    const now = lessonState(child, lesson.id);
    if (now.mastered || now.passedOn.length) continue;
    if (all) child = place(child, lesson.id, today);
    else if (steps > now.step) child = { ...child, lessons: { ...child.lessons, [lesson.id]: { ...now, step: steps } } };
  }
  return { ...d, child, bones: Math.max(d.bones, old.bones), best: d.best || old.best };
}

/** Where the old progress waits between the link that brought it and the grown-up's choice of child. On this device only. */
const KEY = 'pawstep.from-game';
export function holdOldProgress(text: string): void { try { localStorage.setItem(KEY, text); } catch { /* it is simply not kept */ } }
export function heldOldProgress(): OldProgress | null { try { return readOldProgress(localStorage.getItem(KEY) ?? ''); } catch { return null; } }
export function dropOldProgress(): void { try { localStorage.removeItem(KEY); } catch { /* nothing to drop */ } }
