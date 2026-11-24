import { describe, expect, it } from 'vitest';
import { PATH } from '../engine/curriculum';
import { notesText } from './review';
import { parseTry, TRY_STEPS } from './steps';

describe('try every game', () => {
  it('lists every step of every lesson once, in path order', () => {
    expect(TRY_STEPS.length).toBe(PATH.reduce((n, l) => n + l.steps.length, 0));
    expect(TRY_STEPS.map((s) => s.lesson.id).filter((id, i, all) => all[i - 1] !== id)).toEqual(PATH.filter((l) => l.steps.length).map((l) => l.id));
    expect(new Set(TRY_STEPS.map((s) => s.address)).size).toBe(TRY_STEPS.length);
  });

  it('every listed address opens its own step, with and without #review', () => {
    for (const s of TRY_STEPS) {
      for (const review of [false, true]) {
        const t = parseTry(s.address + (review ? '#review' : ''));
        expect(t).toMatchObject({ what: 'step', review, address: s.address, from: s.lesson.steps[s.step]!.from });
      }
    }
  });

  it('reads the list, a single game level, and nothing else', () => {
    expect(parseTry('#try')).toEqual({ what: 'list', review: false });
    expect(parseTry('#try#review')).toEqual({ what: 'list', review: true });
    expect(parseTry('#try=friends.2')).toMatchObject({ what: 'step', from: [{ game: 'friends', level: 2 }], at: null });
    expect(parseTry('#try=story.1.3')).toMatchObject({ from: [{ game: 'story', level: 1, variant: 3 }] });
    for (const bad of ['', '#path', '#try=', '#try=nothing.1', '#try=friends.0', '#try=friends.99', '#try=s1-add.0', '#try=s1-add.9', '#try=s1-add.1.2', '#review']) expect(parseTry(bad)).toBeNull();
  });

  it('writes the notes as plain text: lesson, step, address, thumb and note, in path order', () => {
    const [a, b] = [TRY_STEPS[0]!, TRY_STEPS[3]!];
    const text = notesText({ [b.address]: { thumb: 'up' }, [a.address]: { thumb: 'down', note: ' Too small. ' }, '#try=friends.2': { note: 'Fine.' }, '#try=s1-add.1': {} }, 'https://pawstep.app/');
    expect(text).toBe(
      `Pawstep review notes\n\n${a.lesson.title}, step 1 of ${a.lesson.steps.length}\nhttps://pawstep.app/${a.address}\nThumb: down.\nToo small.\n\n`
      + `${b.lesson.title}, step ${b.step + 1} of ${b.lesson.steps.length}\nhttps://pawstep.app/${b.address}\nThumb: up.\n\n`
      + 'Game level friends.2\nhttps://pawstep.app/#try=friends.2\nThumb: none.\nFine.\n',
    );
    expect(notesText({}, 'https://pawstep.app/')).toContain('Nothing noted yet.');
  });
});
