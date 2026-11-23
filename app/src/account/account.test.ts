import { describe, expect, it } from 'vitest';
import { deviceStore } from '../data/store';
import { newProfile } from '../data/profile';
import { createAccount } from './account';
import { AUTH_KEY } from './config';
import { fakeRemote, fakeServer } from './fake';
import type { Remote } from './remote';

const TODAY = '2026-11-23';
const memory = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
/** A remote that notes every call made to it. */
function watched(signedIn: boolean, family = true): { remote: Remote; calls: string[]; server: ReturnType<typeof fakeServer> } {
  const server = fakeServer(), base = fakeRemote(server), calls: string[] = [];
  const remote = new Proxy(base, {
    get(target, name: string) {
      const fn = (target as unknown as Record<string, (...a: unknown[]) => unknown>)[name]!;
      return (...args: unknown[]) => {
        calls.push(name);
        if (name === 'user') return Promise.resolve(signedIn ? { id: 'parent-1', email: 'parent@example.com' } : null);
        if (name === 'family' && !family) return Promise.resolve(null);
        return fn(...args);
      };
    },
  });
  return { remote, calls, server };
}
const settle = () => new Promise((r) => setTimeout(r, 20));

describe('the account on a device', () => {
  it('nobody has signed in here: the server is never touched, whatever the child does', async () => {
    const storage = memory(), w = watched(false);
    const { store, account } = createAccount(deviceStore(storage, () => TODAY), storage, () => TODAY, w.remote);
    await store.save(newProfile('child-1', 'Amani', 'zebra', 1, TODAY));
    await store.load('child-1');
    await store.profiles();
    await store.remove('child-1');
    await settle();
    expect(w.calls).toEqual([]);
    expect(account.state()).toMatchObject({ status: 'out', email: '' });
    expect([...storage.m.keys()].filter((k) => /auth|sync|account/.test(k))).toEqual([]);
  });

  it('a parent is signed in on this device, with a family: sync begins by itself', async () => {
    const storage = memory(), w = watched(true);
    storage.setItem(AUTH_KEY, '{"session":"kept by the sign-in library"}');
    const { store, account } = createAccount(deviceStore(storage, () => TODAY), storage, () => TODAY, w.remote);
    await settle();
    expect(account.state()).toMatchObject({ status: 'in', email: 'parent@example.com' });
    await store.save(newProfile('child-1', 'Amani', 'zebra', 1, TODAY));
    await new Promise((r) => setTimeout(r, 1500));
    expect(w.server.children.has('child-1')).toBe(true);
  });

  it('signed in but without a family (no valid invite code yet): nothing is stored for her', async () => {
    const storage = memory(), w = watched(true, false);
    storage.setItem(AUTH_KEY, '{}');
    const { store, account } = createAccount(deviceStore(storage, () => TODAY), storage, () => TODAY, w.remote);
    await settle();
    expect(account.state().status).toBe('join');
    await store.save(newProfile('child-1', 'Amani', 'zebra', 1, TODAY));
    await new Promise((r) => setTimeout(r, 1500));
    expect(w.server.log).toEqual([]);
    expect(w.calls.filter((c) => /put|insert|update|delete/i.test(c))).toEqual([]);
  });

  it('signing out leaves the children on the device and forgets the account; deleting the account empties the server', async () => {
    const storage = memory(), w = watched(true);
    storage.setItem(AUTH_KEY, '{}');
    const { store, account } = createAccount(deviceStore(storage, () => TODAY), storage, () => TODAY, w.remote);
    await settle();
    await store.save(newProfile('child-1', 'Amani', 'zebra', 1, TODAY));
    await new Promise((r) => setTimeout(r, 1500));
    expect(JSON.parse((await account.download())!)).toMatchObject({ email: 'parent@example.com', children: [{ id: 'child-1', nickname: 'Amani' }] });
    expect(await account.deleteAccount()).toBe(true);
    expect(w.server.children.size + w.server.progress.size).toBe(0);
    expect(account.state().status).toBe('out');
    expect((await store.profiles()).map((p) => p.nickname)).toEqual(['Amani']);
    expect(storage.m.has('tens-and-ones.sync')).toBe(false);
  });
});
