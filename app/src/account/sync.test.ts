import { describe, expect, it } from 'vitest';
import { newProfile, type ProfileData } from '../data/profile';
import { deviceStore } from '../data/store';
import { newLesson, type LessonState } from '../engine/state';
import { fakeRemote, fakeServer, type FakeServer } from './fake';
import { createSync, SYNC_KEY, type Sync } from './sync';

const TODAY = '2026-11-23';
const memory = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
interface Device { sync: Sync; line: { up: boolean }; storage: ReturnType<typeof memory>; changed: number }
/** A device of the family: its own storage, its own line to the server. */
function device(server: FakeServer, signedIn = true): Device {
  const storage = memory(), line = { up: true };
  const sync = createSync(deviceStore(storage, () => TODAY), fakeRemote(server, line), storage, () => TODAY);
  const d: Device = { sync, line, storage, changed: 0 };
  sync.store.subscribe!(() => { d.changed++; });
  if (signedIn) sync.begin('parent-1');
  return d;
}
const L = (more: Partial<LessonState>): LessonState => ({ ...newLesson(), ...more });
const child = (id = 'child-1', name = 'Amani') => newProfile(id, name, 'zebra', 1, TODAY);
const played = (d: ProfileData, lessons: Record<string, LessonState>, bones: number, stamp: string): ProfileData => ({
  ...d, child: { lessons: { ...d.child.lessons, ...lessons } }, bones,
  attempts: [...d.attempts, ...Array.from({ length: bones - d.bones }, (_, i) => ({ lesson: Object.keys(lessons)[0]!, step: 0, part: 'new' as const, clean: true, misses: 0, hint: false, ms: 2000, at: `2026-11-23T${stamp}:${String(i).padStart(2, '0')}.000Z` }))],
});
const names = async (d: Device) => (await d.sync.store.profiles()).map((p) => p.nickname).sort();

describe('sync: the device is where the app reads and writes', () => {
  it('signed out, the store is the device and nothing is sent', async () => {
    const server = fakeServer(), d = device(server, false);
    expect(await d.sync.store.save(child())).toBe(true);
    await d.sync.run();
    expect(server.log).toEqual([]);
    expect(await names(d)).toEqual(['Amani']);
    expect(d.sync.state().phase).toBe('off');
  });

  it('a child added while signed in goes to the account, and appears on a second device', async () => {
    const server = fakeServer(), phone = device(server);
    await phone.sync.run(); // the first look: nothing here, nothing there
    await phone.sync.store.save(child());
    await phone.sync.run();
    expect(server.children.get('child-1')).toMatchObject({ nickname: 'Amani', picture: 'zebra', stage: 1 });
    expect(server.progress.get('child-1')!.version).toBe(1);
    const tablet = device(server);
    await tablet.sync.run();
    expect(await names(tablet)).toEqual(['Amani']);
    expect(tablet.changed).toBe(1); // the screens are told that something arrived
    expect(tablet.sync.state()).toMatchObject({ phase: 'ok', ask: [] });
  });

  it('progress made on one device is seen on the other', async () => {
    const server = fakeServer(), phone = device(server), tablet = device(server);
    await phone.sync.run();
    await phone.sync.store.save(child());
    await phone.sync.run();
    await tablet.sync.run();
    await phone.sync.store.save(played(child(), { 's1-count': L({ step: 2, answers: 12 }) }, 12, '10:00'));
    await phone.sync.run();
    await tablet.sync.run();
    const there = (await tablet.sync.store.load('child-1'))!;
    expect(there.bones).toBe(12);
    expect(there.child.lessons['s1-count']!.step).toBe(2);
    // In step: another run writes nothing more, on either device.
    const writes = server.log.length;
    await phone.sync.run();
    await tablet.sync.run();
    await phone.sync.run();
    expect(server.log).toHaveLength(writes);
  });

  it('both devices play offline, then come online: merged by lesson, bones from both, no round lost', async () => {
    const server = fakeServer(), phone = device(server), tablet = device(server);
    await phone.sync.run();
    await phone.sync.store.save(played(child(), { 's1-count': L({ step: 1, answers: 6 }) }, 6, '09:00'));
    await phone.sync.run();
    await tablet.sync.run();
    const start = (await tablet.sync.store.load('child-1'))!;
    expect(start.bones).toBe(6);

    phone.line.up = false;
    tablet.line.up = false;
    // The phone goes on with "Count to 20" and masters it; the tablet starts "See how many" and passes it.
    await phone.sync.store.save(played(start, { 's1-count': L({ step: 2, passedOn: ['2026-11-22', TODAY], mastered: TODAY, due: '2026-11-24', answers: 18 }) }, 11, '10:00'));
    await tablet.sync.store.save(played(start, { 's1-see': L({ step: 2, passedOn: [TODAY], answers: 12 }) }, 10, '11:00'));
    await phone.sync.run();
    await tablet.sync.run();
    expect(phone.sync.state().phase).toBe('waiting'); // nothing is shown to the child; it is tried again
    expect((await phone.sync.store.load('child-1'))!.bones).toBe(11); // and the device goes on as before
    expect(server.progress.get('child-1')!.version).toBe(1);

    phone.line.up = true;
    tablet.line.up = true;
    await phone.sync.run();
    await tablet.sync.run();
    await phone.sync.run();
    for (const d of [phone, tablet]) {
      const m = (await d.sync.store.load('child-1'))!;
      expect(m.child.lessons['s1-count']).toMatchObject({ mastered: TODAY, answers: 18 });
      expect(m.child.lessons['s1-see']).toMatchObject({ step: 2, passedOn: [TODAY] });
      expect(m.bones).toBe(6 + 5 + 4);
      expect(m.attempts).toHaveLength(15);
    }
  });

  it('two devices write at the same moment: the second sees that it was not the last to read, fetches, merges and writes again', async () => {
    const server = fakeServer(), phone = device(server), tablet = device(server);
    await phone.sync.run();
    await phone.sync.store.save(child());
    await phone.sync.run();
    await tablet.sync.run();
    await phone.sync.store.save(played(child(), { 's1-count': L({ step: 1, answers: 6 }) }, 6, '10:00'));
    await tablet.sync.store.save(played(child(), { 's1-see': L({ step: 1, answers: 5 }) }, 5, '11:00'));
    await Promise.all([phone.sync.run(), tablet.sync.run()]);
    await phone.sync.run();
    const doc = server.progress.get('child-1')!.doc as ProfileData;
    expect(Object.keys(doc.child.lessons).sort()).toEqual(['s1-count', 's1-see']);
    expect(doc.bones).toBe(11);
    expect(server.log.filter((l) => l.startsWith('update child-1')).length).toBeGreaterThanOrEqual(2);
  });

  it('a round finished while her progress is on its way is not lost', async () => {
    const server = fakeServer(), phone = device(server);
    await phone.sync.run();
    await phone.sync.store.save(played(child(), { 's1-count': L({ step: 1, answers: 6 }) }, 6, '10:00'));
    const going = phone.sync.run();
    await phone.sync.store.save(played((await phone.sync.store.load('child-1'))!, { 's1-count': L({ step: 2, answers: 12 }) }, 12, '10:05'));
    await going;
    await phone.sync.run();
    expect((await phone.sync.store.load('child-1'))!.bones).toBe(12);
    expect((server.progress.get('child-1')!.doc as ProfileData).bones).toBe(12);
  });
});

describe('sync: a profile that is only on the device when the parent first signs in', () => {
  it('is asked about once; yes attaches it to the account', async () => {
    const server = fakeServer(), d = device(server, false);
    await d.sync.store.save(child());
    d.sync.begin('parent-1');
    await d.sync.run();
    expect(d.sync.state().ask.map((p) => p.nickname)).toEqual(['Amani']);
    expect(server.log).toEqual([]); // nothing is sent before she answers
    await d.sync.answer('child-1', true);
    expect(d.sync.state().ask).toEqual([]);
    expect(server.children.has('child-1')).toBe(true);
    expect(server.progress.get('child-1')!.version).toBe(1);
  });

  it('no keeps it on this device only, for good: it is never sent, and never asked about again', async () => {
    const server = fakeServer(), d = device(server, false);
    await d.sync.store.save(child());
    d.sync.begin('parent-1');
    await d.sync.run();
    await d.sync.answer('child-1', false);
    await d.sync.store.save(played(child(), { 's1-count': L({ step: 1, answers: 6 }) }, 6, '10:00'));
    await d.sync.run();
    expect(server.log).toEqual([]);
    expect(d.sync.state().ask).toEqual([]);
    expect(await names(d)).toEqual(['Amani']);
    // Also after the app is closed and opened again.
    const again = createSync(deviceStore(d.storage, () => TODAY), fakeRemote(server), d.storage, () => TODAY);
    again.begin('parent-1');
    await again.run();
    expect(again.state().ask).toEqual([]);
    expect(server.log).toEqual([]);
  });

  it('a child that is in the account already is not asked about: the two are merged', async () => {
    const server = fakeServer(), phone = device(server);
    await phone.sync.run();
    await phone.sync.store.save(played(child(), { 's1-count': L({ step: 2, answers: 12 }) }, 12, '10:00'));
    await phone.sync.run();
    // The tablet has the same child from before (moved by code, say), a little behind in one lesson and ahead in another.
    const tablet = device(server, false);
    await tablet.sync.store.save(played(child(), { 's1-see': L({ step: 1, answers: 4 }) }, 4, '08:00'));
    tablet.sync.begin('parent-1');
    await tablet.sync.run();
    expect(tablet.sync.state().ask).toEqual([]);
    const m = (await tablet.sync.store.load('child-1'))!;
    expect(Object.keys(m.child.lessons).sort()).toEqual(['s1-count', 's1-see']);
    expect(m.bones).toBe(16);
  });

  it('another parent signs in on the same device: what the device remembered about the first account is forgotten, and she is asked', async () => {
    const server = fakeServer(), d = device(server);
    await d.sync.run();
    await d.sync.store.save(child());
    await d.sync.run();
    d.sync.end();
    expect(d.storage.m.has(SYNC_KEY)).toBe(false);
    expect(await names(d)).toEqual(['Amani']); // signing out leaves the children on the device
    const other = fakeServer();
    const next = createSync(deviceStore(d.storage, () => TODAY), fakeRemote(other), d.storage, () => TODAY);
    next.begin('parent-2');
    await next.run();
    expect(next.state().ask.map((p) => p.nickname)).toEqual(['Amani']);
    expect(other.log).toEqual([]);
    expect(await (async () => (await next.store.profiles()).length)()).toBe(1); // and nothing was deleted
  });
});

describe('sync: deleting is real', () => {
  it('a child removed on one device is removed on the server, and on the other device', async () => {
    const server = fakeServer(), phone = device(server), tablet = device(server);
    await phone.sync.run();
    await phone.sync.store.save(child());
    await phone.sync.store.save(child('child-2', 'Baraka'));
    await phone.sync.run();
    await tablet.sync.run();
    expect(await names(tablet)).toEqual(['Amani', 'Baraka']);
    await phone.sync.store.remove('child-1');
    await phone.sync.run();
    expect([...server.children.keys()]).toEqual(['child-2']);
    expect([...server.progress.keys()]).toEqual(['child-2']);
    await tablet.sync.run();
    expect(await names(tablet)).toEqual(['Baraka']);
    // And she does not come back from the tablet.
    await tablet.sync.run();
    await phone.sync.run();
    expect([...server.children.keys()]).toEqual(['child-2']);
    expect(await names(phone)).toEqual(['Baraka']);
  });

  it('removed while offline: removed on the server as soon as it can be reached', async () => {
    const server = fakeServer(), phone = device(server);
    await phone.sync.run();
    await phone.sync.store.save(child());
    await phone.sync.run();
    phone.line.up = false;
    await phone.sync.store.remove('child-1');
    await phone.sync.run();
    expect(server.children.has('child-1')).toBe(true);
    expect(await names(phone)).toEqual([]); // on the device she is gone at once, and does not come back
    phone.line.up = true;
    await phone.sync.run();
    expect(server.children.size).toBe(0);
    expect(await names(phone)).toEqual([]);
  });

  it('a ninth child stays on the device: a family holds eight', async () => {
    const server = fakeServer(), d = device(server);
    await d.sync.run();
    for (let i = 1; i <= 9; i++) await d.sync.store.save(child(`child-${i}`, `Kid ${i}`));
    await d.sync.run();
    await d.sync.run();
    expect(server.children.size).toBe(8);
    expect((await d.sync.store.profiles()).length).toBe(9);
    expect(d.sync.state().phase).toBe('ok');
  });
  it('the account was deleted on another device: this device keeps its children and stops syncing', async () => {
    const server = fakeServer(), phone = device(server), tablet = device(server);
    await phone.sync.run();
    await phone.sync.store.save(child());
    await phone.sync.run();
    await tablet.sync.run();
    expect(await names(tablet)).toEqual(['Amani']);
    let lost = 0;
    tablet.sync.onLost(() => { lost++; });
    // The phone deletes the account: every row is gone from the server.
    server.children.clear();
    server.progress.clear();
    server.gone = true;
    await tablet.sync.run();
    expect(await names(tablet)).toEqual(['Amani']); // not taken for "this child was removed"
    expect(lost).toBe(1);
    expect(tablet.sync.state().phase).toBe('off');
    expect(tablet.storage.m.has(SYNC_KEY)).toBe(false);
    await tablet.sync.store.save(played(child(), { 's1-count': L({ step: 1, answers: 6 }) }, 6, '10:00'));
    await tablet.sync.run();
    expect(server.log.filter((l) => !l.startsWith('child') && !l.startsWith('insert'))).toEqual([]);
    expect(server.children.size).toBe(0); // and nothing is sent any more
  });
});

describe('sync: nickname, picture and stage', () => {
  it('changed on one device, they change on the server and on the other device; progress is untouched', async () => {
    const server = fakeServer(), phone = device(server), tablet = device(server);
    await phone.sync.run();
    await phone.sync.store.save(played(child(), { 's1-count': L({ step: 1, answers: 6 }) }, 6, '10:00'));
    await phone.sync.run();
    await tablet.sync.run();
    const d = (await tablet.sync.store.load('child-1'))!;
    await tablet.sync.store.save({ ...d, profile: { ...d.profile, nickname: 'Ami', picture: 'lion' } });
    await tablet.sync.run();
    expect(server.children.get('child-1')).toMatchObject({ nickname: 'Ami', picture: 'lion' });
    await phone.sync.run();
    const p = (await phone.sync.store.load('child-1'))!;
    expect(p.profile).toMatchObject({ nickname: 'Ami', picture: 'lion' });
    expect(p.bones).toBe(6);
  });

  it('a document that is not a profile is not trusted: the child is rebuilt from her row and the device’s own copy', async () => {
    const server = fakeServer(), phone = device(server);
    await phone.sync.run();
    await phone.sync.store.save(played(child(), { 's1-count': L({ step: 1, answers: 6 }) }, 6, '10:00'));
    await phone.sync.run();
    server.progress.set('child-1', { doc: { hello: '<script>' }, version: 5 });
    await phone.sync.run();
    expect((await phone.sync.store.load('child-1'))!.bones).toBe(6);
    expect((server.progress.get('child-1')!.doc as ProfileData).bones).toBe(6);
  });
});
