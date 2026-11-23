/**
 * Two devices changed the same child: what the two saved profiles become together.
 * Never whole-profile overwrite. For each lesson the state that is further along is kept whole
 * (mastered beats passed beats step number; for equal progress, the later date). Bones and rewards:
 * everything earned on either device. Recent answers: the union, trimmed to the usual limit.
 * The result does not depend on which side is which, and merging a profile with itself changes nothing.
 */
import { KEEP_ATTEMPTS, type Attempt, type ProfileData, type Rewards } from '../data/profile';
import type { LessonState } from '../engine/state';

/** How far along a lesson is, as numbers to compare from the left: the bigger, the further. */
function rank(l: LessonState): number[] {
  const passed = l.passedOn.length > 0;
  return [
    // Mastered by playing, known and confirmed, known from the starting check, passed once, still on its steps.
    l.mastered ? (l.placed ? 3 : l.known ? 4 : 5) : passed ? 2 : 1,
    l.mastered ? l.reviews : passed ? l.passedOn.length : l.step,
    l.mastered || passed ? 0 : l.answers,
  ];
}
/** The last day anything happened to a lesson, for telling two equally far states apart. */
const lastDay = (l: LessonState): string => [l.mastered, l.reviewedOn, l.passedOn[l.passedOn.length - 1], l.due].filter((d): d is string => !!d).sort().pop() ?? '';

/** The one of two states of a lesson that is further along; for equal progress, the later one. */
export function furtherAlong(a: LessonState, b: LessonState): LessonState {
  const ra = rank(a), rb = rank(b);
  for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i]! > rb[i]! ? a : b;
  const da = lastDay(a), db = lastDay(b);
  if (da !== db) return da > db ? a : b;
  if (a.answers !== b.answers) return a.answers > b.answers ? a : b;
  // Nothing tells them apart by progress: any fixed rule will do, as long as both devices use the same one.
  return JSON.stringify(a) <= JSON.stringify(b) ? a : b;
}

const key = (a: Attempt) => `${a.at}|${a.lesson}|${a.step}|${a.part}`;
/** Answers that count as bones: every one right first time, except in the starting check. */
const bone = (a: Attempt) => a.clean && a.part !== 'check';

function union<T extends string>(a: Record<string, T>, b: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    const x = a[k], y = b[k];
    // The same place filled on both devices (she chose a treasure on each): one of them, the same on every device.
    out[k] = (x !== undefined && y !== undefined ? (x <= y ? x : y) : x ?? y)!;
  }
  return out;
}
const later = (a?: string, b?: string) => (a && b ? (a > b ? a : b) : a ?? b);

function rewards(a: Rewards, b: Rewards): Rewards {
  const lastOn = later(a.lastOn, b.lastOn);
  const credit = { paws: Math.max(a.credit?.paws ?? 0, b.credit?.paws ?? 0), lessons: Math.max(a.credit?.lessons ?? 0, b.credit?.lessons ?? 0) };
  return {
    treasures: union(a.treasures, b.treasures), tricks: union(a.tricks, b.tricks), awards: union(a.awards, b.awards),
    ...(lastOn ? { lastOn } : {}),
    ...(credit.paws || credit.lessons ? { credit } : {}),
  };
}

/**
 * The two saved profiles of one child, merged. `profile` (nickname, picture, stage) is not progress:
 * the caller says whose it is, by passing that side first.
 */
export function mergeProfiles(mine: ProfileData, theirs: ProfileData): ProfileData {
  const lessons: Record<string, LessonState> = {};
  for (const id of [...new Set([...Object.keys(mine.child.lessons), ...Object.keys(theirs.child.lessons)])].sort()) {
    const x = mine.child.lessons[id], y = theirs.child.lessons[id];
    lessons[id] = x && y ? furtherAlong(x, y) : (x ?? y)!;
  }
  const seen = new Map<string, Attempt>();
  for (const a of [...mine.attempts, ...theirs.attempts]) if (!seen.has(key(a))) seen.set(key(a), a);
  const attempts = [...seen.values()].sort((p, q) => (p.at < q.at ? -1 : p.at > q.at ? 1 : key(p) < key(q) ? -1 : 1)).slice(-KEEP_ATTEMPTS);
  // Bones: what one device has, and the bones of the answers only the other device saw. Whichever way round gives more.
  const only = (from: ProfileData, other: ProfileData) => {
    const has = new Set(other.attempts.map(key));
    return from.attempts.filter((a) => bone(a) && !has.has(key(a))).length;
  };
  const bones = Math.max(mine.bones + only(theirs, mine), theirs.bones + only(mine, theirs));
  const doneOn = later(mine.child.doneOn, theirs.child.doneOn);
  const best = mine.best && theirs.best ? Math.min(mine.best, theirs.best) : mine.best || theirs.best;
  return {
    profile: { ...mine.profile, created: mine.profile.created < theirs.profile.created ? mine.profile.created : theirs.profile.created },
    child: { lessons, ...(doneOn ? { doneOn } : {}) },
    bones, best,
    rewards: rewards(mine.rewards, theirs.rewards),
    attempts,
    checked: mine.checked || theirs.checked,
    shape: 2,
  };
}
