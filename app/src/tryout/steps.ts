/**
 * "Try every game", for grown-ups: every lesson and every step in path order, each with an address that opens
 * that step directly. What is played there counts for nothing.
 *
 *   #try                 the list
 *   #try=s1-add.2        the second step of a lesson
 *   #try=friends.2       one game level by itself (the older form, which the browser tests use)
 *   #try=s1-calc20.4@41  the same step, starting with one fixed question (the number picks it), to show one example
 *   …#review             the same, with a note and a thumb for each step, kept on this device
 */
import { LESSON, PATH, type Activity, type Lesson, type StepKind } from '../engine/curriculum';
import { ALL_GAMES, LEVELS_OF, type GameId } from '../maths/questions';

export interface TryStep {
  lesson: Lesson;
  /** Counted from 0, as the engine counts. */
  step: number;
  /** Without "#review". */
  address: string;
}

export const addressOf = (lessonId: string, step: number) => `#try=${lessonId}.${step + 1}`;
/** Every step there is to play, in the order of the path. */
export const TRY_STEPS: TryStep[] = PATH.flatMap((lesson) => lesson.steps.map((_, step) => ({ lesson, step, address: addressOf(lesson.id, step) })));

export const KIND: Record<StepKind, string> = { see: 'with the picture', sketch: 'with a plain sketch', head: 'in her head', use: 'in a story' };
export const actName = (a: Activity) => `${a.game} ${a.level}${a.variant === undefined ? '' : `.${a.variant}`}`;
/** "Count to 20, step 2 of 3". */
export const stepName = (s: TryStep) => `${s.lesson.title}, step ${s.step + 1} of ${s.lesson.steps.length}`;

export type Tried =
  | { what: 'list'; review: boolean }
  | { what: 'step'; review: boolean; address: string; from: Activity[]; at: TryStep | null; /** Picks the first question. */ seed?: number };

/** What a "#try…" address asks for, or null when the address is something else. */
export function parseTry(hash: string): Tried | null {
  const review = hash.endsWith('#review');
  const whole = review ? hash.slice(0, -'#review'.length) : hash;
  const pinned = /@(\d{1,7})$/.exec(whole);
  const h = pinned ? whole.slice(0, pinned.index) : whole, seed = pinned ? { seed: Number(pinned[1]) } : {};
  if (h === '#try') return { what: 'list', review };
  const m = /^#try=([a-z0-9-]+)\.(\d{1,2})(?:\.(\d))?$/.exec(h);
  if (!m) return null;
  const n = Number(m[2]);
  const lesson = LESSON.get(m[1]!);
  if (lesson) {
    if (m[3] !== undefined || n < 1 || n > lesson.steps.length) return null;
    return { what: 'step', review, address: h, from: lesson.steps[n - 1]!.from, at: { lesson, step: n - 1, address: h }, ...seed };
  }
  if (!(ALL_GAMES as readonly string[]).includes(m[1]!)) return null;
  const game = m[1] as GameId;
  if (n < 1 || n > LEVELS_OF[game]) return null;
  return { what: 'step', review, address: h, from: [{ game, level: n, ...(m[3] === undefined ? {} : { variant: Number(m[3]) }) }], at: null, ...seed };
}
