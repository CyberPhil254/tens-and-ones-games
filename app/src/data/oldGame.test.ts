import { describe, expect, it } from 'vitest';
import { LESSON } from '../engine/curriculum';
import { lessonState } from '../engine/state';
import { carryOver, keptFrom, readOldProgress } from './oldGame';
import { newProfile } from './profile';

const TODAY = '2026-12-12';
const old = (o: object) => readOldProgress(JSON.stringify({ stars: {}, level: {}, done: {}, pass: {}, miss: {}, sound: true, voice: '', day: '', best: 0, ...o }))!;

describe('progress from the old game', () => {
  it('reads what the old game saved, and nothing else', () => {
    for (const junk of ['', 'hello', '[]', '{}', 'null', JSON.stringify({ level: { five: 1 }, done: {}, stars: {} })]) expect(readOldProgress(junk)).toBeNull();
    expect(old({ level: { five: 9, nothing: 3, pack: 2 }, done: { five: true, look: 'yes' }, stars: { five: 12, pack: 7.9, x: -4 }, best: 41 }))
      .toEqual({ level: { five: 3, pack: 2 }, done: { five: true }, bones: 19, best: 41 });
  });

  it('a finished game marks the lessons made of it as known; they earn no reward and come back in review', () => {
    const d = carryOver(newProfile('c', 'Amani', 'zebra', 2, TODAY), old({ done: { five: true }, stars: { five: 30 } }), TODAY);
    const see = lessonState(d.child, 's1-see');
    expect(see).toMatchObject({ mastered: TODAY, placed: true, step: LESSON.get('s1-see')!.steps.length - 1 });
    expect(see.due! > TODAY).toBe(true);
    expect(d.bones).toBe(30);
  });

  it('a game she was part way through keeps the steps she had passed, and she goes on at the next', () => {
    // On level 3 of Quick Look: levels 1 and 2 are passed, which are the first two steps of "Tens and ones".
    const d = carryOver(newProfile('c', 'Amani', 'zebra', 2, TODAY), old({ level: { look: 3 } }), TODAY);
    expect(lessonState(d.child, 's2-place')).toMatchObject({ step: 2 });
    expect(lessonState(d.child, 's2-place').mastered).toBeUndefined();
    // A lesson none of whose first steps she had passed is left alone.
    expect(d.child.lessons['s1-see']).toBeUndefined();
  });

  it('a lesson is known only when every step was passed there, also the steps that are new here', () => {
    const all = old({ done: { five: true, pack: true, look: true, names: true, walk: true, friends: true, jump: true, fill: true, take: true, mystery: true, story: true } });
    const kept = keptFrom(all);
    // "Friends of 20 and 100" starts with an old level and goes on with new ones: one step kept, not the lesson.
    expect(kept.find((k) => k.lesson.id === 's2-bonds')).toMatchObject({ steps: 1, all: false });
    expect(kept.find((k) => k.lesson.id === 's2-inverse')).toMatchObject({ all: true });
    // A lesson that does not start with an old level keeps nothing.
    expect(kept.some((k) => k.lesson.id === 's1-add')).toBe(false);
  });

  it('never takes anything away, and can be given twice without doubling', () => {
    const start = newProfile('c', 'Amani', 'zebra', 2, TODAY);
    const ahead = { ...start, bones: 80, child: { ...start.child, lessons: { 's2-place': { ...lessonState(start.child, 's2-place'), step: 4 } } } };
    const o = old({ level: { look: 2 }, done: { five: true }, stars: { five: 30 } });
    const once = carryOver(ahead, o, TODAY), twice = carryOver(once, o, TODAY);
    expect(lessonState(once.child, 's2-place').step).toBe(4);
    expect(once.bones).toBe(80);
    expect(twice).toEqual(once);
  });
});
