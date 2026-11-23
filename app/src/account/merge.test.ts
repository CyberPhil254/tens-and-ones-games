import { describe, expect, it } from 'vitest';
import { KEEP_ATTEMPTS, newProfile, readProfileData, type Attempt, type ProfileData } from '../data/profile';
import { newLesson, type LessonState } from '../engine/state';
import { furtherAlong, mergeProfiles } from './merge';

const D = '2026-11-23';
const base = (): ProfileData => newProfile('child-1', 'Amani', 'zebra', 1, '2026-11-01');
const L = (more: Partial<LessonState>): LessonState => ({ ...newLesson(), ...more });
const mastered = (on: string, more: Partial<LessonState> = {}) => L({ step: 2, passedOn: ['2026-11-02', on], mastered: on, due: '2026-12-01', answers: 40, ...more });
const passed = (on: string) => L({ step: 2, passedOn: [on], answers: 30 });
const at = (step: number, answers = 10) => L({ step, answers });
const with_ = (d: ProfileData, lessons: Record<string, LessonState>, more: Partial<ProfileData> = {}): ProfileData => ({ ...d, child: { ...d.child, lessons }, ...more });
const answer = (lesson: string, n: number, clean = true, part: Attempt['part'] = 'new'): Attempt => ({ lesson, step: 0, part, clean, misses: clean ? 0 : 1, hint: false, ms: 3000, at: `2026-11-20T10:00:${String(n).padStart(2, '0')}.000Z` });
const same = (a: ProfileData, b: ProfileData) => expect(readProfileData(JSON.parse(JSON.stringify(a)), D)).toEqual(readProfileData(JSON.parse(JSON.stringify(b)), D));

describe('which of two states of a lesson is further along', () => {
  it('mastered beats passed, passed beats a step number, and a later step beats an earlier one', () => {
    const m = mastered('2026-11-10'), p = passed('2026-11-12'), s2 = at(2), s1 = at(1);
    for (const [far, near] of [[m, p], [m, s2], [p, s2], [s2, s1]] as const) {
      expect(furtherAlong(far, near)).toBe(far);
      expect(furtherAlong(near, far)).toBe(far);
    }
  });
  it('for equal progress the later date wins', () => {
    const early = passed('2026-11-10'), late = passed('2026-11-14');
    expect(furtherAlong(early, late)).toBe(late);
    expect(furtherAlong(late, early)).toBe(late);
    // Two mastered ones equally far in review: the one reviewed later, with its place in the schedule.
    const a = mastered('2026-11-10', { reviews: 2, reviewedOn: '2026-11-15', due: '2026-11-22' }), b = mastered('2026-11-10', { reviews: 2, reviewedOn: '2026-11-18', due: '2026-11-25' });
    expect(furtherAlong(a, b)).toBe(b);
  });
  it('a lesson learnt by playing beats one only known from the starting check', () => {
    const known = L({ step: 2, mastered: '2026-11-20', placed: true, due: '2026-11-21' }), hers = mastered('2026-11-10');
    expect(furtherAlong(known, hers)).toBe(hers);
    expect(furtherAlong(hers, known)).toBe(hers);
  });
  it('the same step: the one with more answers', () => {
    expect(furtherAlong(at(1, 6), at(1, 18)).answers).toBe(18);
  });
});

describe('two devices changed the same child', () => {
  it('merges by lesson, never whole profile: each lesson comes from the device where it is further along', () => {
    const phone = with_(base(), { 's1-count': mastered('2026-11-10'), 's1-see': at(1), 's1-zero': passed('2026-11-11') });
    const tablet = with_(base(), { 's1-count': passed('2026-11-09'), 's1-see': passed('2026-11-12'), 's1-add': at(1) });
    const m = mergeProfiles(phone, tablet);
    expect(m.child.lessons['s1-count']).toEqual(phone.child.lessons['s1-count']);
    expect(m.child.lessons['s1-see']).toEqual(tablet.child.lessons['s1-see']);
    expect(m.child.lessons['s1-zero']).toEqual(phone.child.lessons['s1-zero']); // only on the phone
    expect(m.child.lessons['s1-add']).toEqual(tablet.child.lessons['s1-add']); // only on the tablet
  });

  it('gives the same result whichever device merges, and merging twice changes nothing', () => {
    const phone = with_(base(), { 's1-count': mastered('2026-11-10'), 's1-see': at(1) }, { bones: 40, attempts: [answer('s1-count', 1), answer('s1-count', 2)], rewards: { treasures: { welcome: 'ball', t1: 'bed' }, tricks: {}, awards: {}, lastOn: '2026-11-10' } });
    const tablet = with_(base(), { 's1-count': passed('2026-11-09'), 's1-see': passed('2026-11-12') }, { bones: 37, attempts: [answer('s1-count', 1), answer('s1-see', 3)], rewards: { treasures: { welcome: 'ball', t1: 'bowl' }, tricks: { k1: 'high-five' }, awards: {}, lastOn: '2026-11-12' } });
    const a = mergeProfiles(phone, tablet), b = mergeProfiles(tablet, phone);
    same(a, b);
    same(mergeProfiles(a, phone), a);
    same(mergeProfiles(a, tablet), a);
    same(mergeProfiles(phone, phone), phone);
  });

  it('bones: everything earned on either device, counted once', () => {
    // Both devices had 30 bones and the same two answers; then each played alone: 3 clean on the phone, 2 clean and 1 miss on the tablet.
    const common = [answer('s1-count', 1), answer('s1-count', 2)];
    const phone = with_(base(), {}, { bones: 33, attempts: [...common, answer('s1-see', 10), answer('s1-see', 11), answer('s1-see', 12)] });
    const tablet = with_(base(), {}, { bones: 32, attempts: [...common, answer('s1-add', 20), answer('s1-add', 21), answer('s1-add', 22, false)] });
    expect(mergeProfiles(phone, tablet).bones).toBe(35);
    expect(mergeProfiles(tablet, phone).bones).toBe(35);
    // Answers of the starting check earn no bones, here as in the game.
    const checked = with_(base(), {}, { bones: 30, attempts: [...common, answer('s1-add', 30, true, 'check')] });
    expect(mergeProfiles(with_(base(), {}, { bones: 30, attempts: common }), checked).bones).toBe(30);
    // One device is simply behind the other: nothing is counted twice.
    expect(mergeProfiles(phone, with_(base(), {}, { bones: 30, attempts: common })).bones).toBe(33);
  });

  it('rewards: every treasure, trick, badge and award given on either device is kept', () => {
    const phone = with_(base(), {}, { rewards: { treasures: { welcome: 'ball', t1: 'bed' }, tricks: { k1: 'high-five' }, awards: { 's1-u1': 'badge' }, lastOn: '2026-11-10', credit: { paws: 4, lessons: 0 } } });
    const tablet = with_(base(), {}, { rewards: { treasures: { welcome: 'ball', t2: 'bowl' }, tricks: {}, awards: { 's1-u2': 'badge', s1: 'rosette' }, lastOn: '2026-11-14' } });
    expect(mergeProfiles(phone, tablet).rewards).toEqual({
      treasures: { welcome: 'ball', t1: 'bed', t2: 'bowl' }, tricks: { k1: 'high-five' }, awards: { 's1-u1': 'badge', 's1-u2': 'badge', s1: 'rosette' },
      lastOn: '2026-11-14', credit: { paws: 4, lessons: 0 },
    });
  });

  it('recent answers: the union, in order of time, each once, trimmed to the usual limit', () => {
    const phone = with_(base(), {}, { attempts: [answer('s1-count', 1), answer('s1-count', 3), answer('s1-count', 5)] });
    const tablet = with_(base(), {}, { attempts: [answer('s1-count', 1), answer('s1-see', 2), answer('s1-see', 4)] });
    expect(mergeProfiles(phone, tablet).attempts.map((a) => a.at.slice(17, 19))).toEqual(['01', '02', '03', '04', '05']);
    const many = (lesson: string, from: number) => Array.from({ length: KEEP_ATTEMPTS }, (_, i): Attempt => ({ ...answer(lesson, 0), at: new Date(Date.UTC(2026, 0, 1) + (from + i) * 60000).toISOString() }));
    const big = mergeProfiles(with_(base(), {}, { attempts: many('s1-count', 0) }), with_(base(), {}, { attempts: many('s1-see', 100) }));
    expect(big.attempts).toHaveLength(KEEP_ATTEMPTS);
    expect(big.attempts[big.attempts.length - 1]!.lesson).toBe('s1-see'); // the newest are kept
  });

  it('the day today’s games were last finished, the starting check, the best time', () => {
    const a = with_({ ...base(), child: { lessons: {}, doneOn: '2026-11-10' } }, {}, { checked: true, best: 41 });
    const b = with_({ ...base(), child: { lessons: {}, doneOn: '2026-11-12' } }, {}, { checked: false, best: 35 });
    const m = mergeProfiles({ ...a, child: { lessons: {}, doneOn: '2026-11-10' } }, { ...b, child: { lessons: {}, doneOn: '2026-11-12' } });
    expect([m.child.doneOn, m.checked, m.best]).toEqual(['2026-11-12', true, 35]);
    expect(mergeProfiles({ ...a, best: 0 }, b).best).toBe(35);
  });

  it('nickname, picture and stage come from the side named first; nothing else does', () => {
    const mine = { ...base(), profile: { ...base().profile, nickname: 'Ami', picture: 'lion' as const, stage: 2 as const } };
    const theirs = base();
    expect(mergeProfiles(mine, theirs).profile).toMatchObject({ nickname: 'Ami', picture: 'lion', stage: 2 });
    expect(mergeProfiles(theirs, mine).profile).toMatchObject({ nickname: 'Amani', picture: 'zebra', stage: 1 });
  });

  it('what comes out is a profile the app’s own reader accepts unchanged', () => {
    const phone = with_(base(), { 's1-count': mastered('2026-11-10'), 's1-see': at(1) }, { bones: 12, attempts: [answer('s1-count', 1)] });
    const tablet = with_(base(), { 's1-see': passed('2026-11-12') }, { bones: 9, attempts: [answer('s1-see', 2)] });
    const m = mergeProfiles(phone, tablet);
    expect(readProfileData(JSON.parse(JSON.stringify(m)), D)).toEqual(m);
  });
});
