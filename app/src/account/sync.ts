/**
 * Sync: the second implementation of the DataStore. The device stays the place the app reads and
 * writes, so everything works offline exactly as without an account. When a parent is signed in and
 * the server can be reached, changes are sent and fetched in the background; the child never waits
 * for the network and never sees an error from it.
 *
 * What a run does:
 *   - a child removed here while signed in is removed on the server
 *   - a child on the server and here: the two are merged by lesson (see merge.ts); whichever side
 *     is behind the result is written. The server is written with "only if nobody wrote since I read"
 *     (the version rule); if somebody did, the run starts again from what is there now
 *   - a child only on the server is fetched; one that was in step with the server and is gone from
 *     it was deleted on another device, and is deleted here
 *   - a child only here: when the parent first signs in on this device she is asked once whether to
 *     keep that progress in the account; a child added later, while signed in, goes to the account
 */
import { newProfile, readProfileData, type Friend, type Profile, type ProfileData } from '../data/profile';
import type { DataStore } from '../data/store';
import type { Day } from '../engine/state';
import { mergeProfiles } from './merge';
import type { Remote, RemoteChild } from './remote';

type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const SYNC_KEY = 'tens-and-ones.sync';

/** What this device remembers about sync, for the parent signed in on it. */
interface Meta {
  user: string;
  /** For each child in step with the server: the version of her progress last seen there. */
  versions: Record<string, number>;
  /** Children changed on this device since they were last sent. */
  dirty: string[];
  /** Children removed on this device, still to be removed on the server. */
  deleted: string[];
  /** Children the parent chose to keep on this device only. */
  local: string[];
  /** Children that were on this device when she first signed in, still to be asked about. Null: not looked yet. */
  ask: string[] | null;
}

export interface SyncState {
  /** off: nobody signed in. ok: in step with the server at `at`. waiting: the server could not be reached; it will be tried again. */
  phase: 'off' | 'syncing' | 'ok' | 'waiting';
  /** Children on this device the parent has to decide about: keep in the account, or on this device only. */
  ask: Profile[];
  /** When the device and the server were last in step, as an ISO time. */
  at?: string;
}

export interface Sync {
  store: DataStore;
  /** A parent with a family is signed in on this device: sync from now on. */
  begin(userId: string): void;
  /** Signed out: the children stay on this device; what was remembered about the account is forgotten. */
  end(): void;
  /** Sends and fetches now. Resolves when done, also when the server could not be reached. */
  run(): Promise<void>;
  /** The parent's answer to "Keep this progress in your account?" */
  answer(childId: string, keep: boolean): Promise<void>;
  state(): SyncState;
  onState(fn: (s: SyncState) => void): () => void;
  /** Tells when the family is gone from the server (the account was deleted on another device). Sync has stopped; the children stay here. */
  onLost(fn: () => void): void;
}

class FamilyGone extends Error {}
const isFriend = (s: string): s is Friend => /^[a-z]+$/.test(s);

/** A value written out with its keys in order, so that two profiles holding the same data read the same however they were put together. */
const plain = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(plain).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${plain((v as Record<string, unknown>)[k])}`).join(',')}}`
  : JSON.stringify(v);
/** The same data, whatever order it is stored in (the server stores a document's keys in its own order). */
export const sameProfile = (a: ProfileData | null, b: ProfileData | null): boolean => plain(a) === plain(b);

export function createSync(device: DataStore, remote: Remote, storage: KeyValue | undefined, today: () => Day, now: () => Date = () => new Date()): Sync {
  let meta: Meta | null = null;
  let state: SyncState = { phase: 'off', ask: [] };
  /** The run going on, and the one that will follow it because something changed meanwhile. */
  let running: Promise<void> | null = null;
  let next: Promise<void> | null = null;
  let again = false;
  /** Counts this device's own saves of each child, to see whether one came in while her progress was being sent. */
  const touched: Record<string, number> = {};
  const changedFns = new Set<() => void>();
  const stateFns = new Set<(s: SyncState) => void>();
  const lostFns: (() => void)[] = [];

  const keep = () => {
    try {
      if (meta) storage?.setItem(SYNC_KEY, JSON.stringify(meta));
      else storage?.removeItem(SYNC_KEY);
    } catch { /* the device is not keeping saves: sync goes on from memory */ }
  };
  const recall = (user: string): Meta => {
    const fresh: Meta = { user, versions: {}, dirty: [], deleted: [], local: [], ask: null };
    try {
      const r = JSON.parse(storage?.getItem(SYNC_KEY) ?? 'null') as Partial<Meta> | null;
      if (!r || r.user !== user) return fresh;
      const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
      const versions: Record<string, number> = {};
      for (const [k, v] of Object.entries(r.versions ?? {})) if (typeof v === 'number') versions[k] = v;
      return { user, versions, dirty: list(r.dirty), deleted: list(r.deleted), local: list(r.local), ask: Array.isArray(r.ask) ? list(r.ask) : null };
    } catch {
      return fresh;
    }
  };
  const tell = async (phase: SyncState['phase'], inStep = false) => {
    const ids = meta?.ask ?? [];
    const ask = ids.length ? (await device.profiles()).filter((p) => ids.includes(p.id)) : [];
    state = { phase, ask, ...(inStep ? { at: now().toISOString() } : state.at ? { at: state.at } : {}) };
    stateFns.forEach((fn) => fn(state));
  };
  const drop = (list: string[], id: string) => list.filter((x) => x !== id);

  /** The server's copy of a child as a profile: her progress document, with the nickname, picture and stage of her row. */
  const fromServer = (kid: RemoteChild, doc: unknown): ProfileData => {
    const read = doc === undefined ? null : readProfileData(doc, today());
    const base = read && read.profile.id === kid.id ? read : newProfile(kid.id, kid.nickname, 'kitten', kid.stage === 1 ? 1 : 2, today());
    const named = newProfile(kid.id, kid.nickname, isFriend(kid.picture) ? kid.picture : base.profile.picture, kid.stage === 1 ? 1 : 2, today()).profile;
    // The picture goes through the same reader as everything saved: an animal this version does not know becomes the kitten.
    return readProfileData({ ...base, profile: { ...base.profile, nickname: named.nickname, picture: named.picture, stage: named.stage } }, today())!;
  };

  async function once(m: Meta): Promise<{ changed: boolean; conflict: boolean }> {
    const [kids, rows] = await Promise.all([remote.children(), remote.progress()]);
    let changed = false, conflict = false;

    // Children that were in step and are missing from the server were deleted on another device, and are deleted here.
    // Unless the whole family is gone: then the account was deleted, and this device keeps its children and stops.
    const ids = new Set(kids.map((k) => k.id));
    if ((await device.profiles()).some((p) => !ids.has(p.id) && p.id in m.versions) && (await remote.family()) === null) throw new FamilyGone();
    const gone = new Set(m.deleted);
    for (const id of gone) {
      if (kids.some((k) => k.id === id)) await remote.deleteChild(id);
      m.deleted = drop(m.deleted, id);
    }
    const there = kids.filter((k) => !gone.has(k.id));

    // First everything on the device, with no waiting in between, so that a round finished meanwhile is never overwritten.
    const send: { kid: RemoteChild; merged: ProfileData; version: number | null; write: boolean; rename: boolean; count: number }[] = [];
    for (const kid of there) {
      const row = rows.find((r) => r.child_id === kid.id);
      const theirs = fromServer(kid, row?.doc);
      const local = await device.load(kid.id);
      const merged = !local ? theirs : m.dirty.includes(kid.id) ? mergeProfiles(local, theirs) : mergeProfiles(theirs, local);
      if (!sameProfile(merged, local)) {
        await device.save(merged);
        changed = true;
      }
      m.local = drop(m.local, kid.id);
      if (m.ask) m.ask = drop(m.ask, kid.id);
      const p = merged.profile;
      send.push({
        kid, merged, version: row?.version ?? null, count: touched[kid.id] ?? 0,
        write: !row || !sameProfile(merged, readProfileData(row.doc, today())),
        rename: p.nickname !== kid.nickname || p.picture !== kid.picture || p.stage !== kid.stage,
      });
    }
    const onServer = new Set(there.map((k) => k.id));
    const attach: { d: ProfileData; count: number }[] = [];
    const firstLook = m.ask === null, found: string[] = [];
    for (const p of await device.profiles()) {
      if (onServer.has(p.id)) continue;
      if (p.id in m.versions) {
        // She was in step with the server and is gone from it: deleted on another device.
        await device.remove(p.id);
        delete m.versions[p.id];
        m.dirty = drop(m.dirty, p.id);
        changed = true;
      } else if (m.local.includes(p.id) || m.ask?.includes(p.id)) continue;
      else if (firstLook) found.push(p.id);
      else {
        const d = await device.load(p.id);
        if (d) attach.push({ d, count: touched[p.id] ?? 0 });
      }
    }
    if (firstLook) m.ask = found;
    keep();

    // Then the server.
    for (const s of send) {
      if (s.rename) await remote.putChild(s.merged.profile);
      let v = s.version;
      if (s.write) {
        v = s.version === null ? await remote.insertProgress(s.kid.id, s.merged) : await remote.updateProgress(s.kid.id, s.merged, s.version);
        if (v === null) {
          conflict = true; // another device wrote first: fetch, merge and write again
          continue;
        }
      }
      if (v !== null) m.versions[s.kid.id] = v;
      if ((touched[s.kid.id] ?? 0) === s.count) m.dirty = drop(m.dirty, s.kid.id);
      else again = true;
    }
    for (const { d, count } of attach) {
      try {
        await remote.putChild(d.profile);
        const v = await remote.insertProgress(d.profile.id, d);
        if (v === null) conflict = true;
        else {
          m.versions[d.profile.id] = v;
          if ((touched[d.profile.id] ?? 0) === count) m.dirty = drop(m.dirty, d.profile.id);
          else again = true;
        }
      } catch (e) {
        // A family holds up to 8 children: one more stays on this device. Anything else is tried again next time.
        if (/up to 8 children/.test(String(e))) m.local.push(d.profile.id);
        else throw e;
      }
    }
    keep();
    return { changed, conflict };
  }
  async function runNow(): Promise<void> {
    const m = meta;
    if (!m) return;
    await tell('syncing');
    let changed = false;
    try {
      for (let tries = 0; tries < 4; tries++) {
        const r = await once(m);
        changed ||= r.changed;
        if (!r.conflict) break;
      }
      if (meta === m) await tell('ok', true);
    } catch (e) {
      if (e instanceof FamilyGone) {
        meta = null;
        keep();
        await tell('off');
        lostFns.forEach((fn) => fn());
        return;
      }
      keep();
      if (meta === m) await tell('waiting');
    }
    if (changed) changedFns.forEach((fn) => fn());
    if (again) {
      again = false;
      laterRun();
    }
  }
  /** One run at a time. Asked for during a run, it resolves when a whole new run after that one is done. */
  const run = (): Promise<void> => {
    if (!meta) return Promise.resolve();
    if (!running) {
      running = runNow().finally(() => { running = null; });
      return running;
    }
    next ??= running.then(() => {
      next = null;
      return run();
    });
    return next;
  };

  const store: DataStore = {
    profiles: () => device.profiles(),
    load: (id) => device.load(id),
    async save(data) {
      const ok = await device.save(data);
      if (meta) {
        const id = data.profile.id;
        touched[id] = (touched[id] ?? 0) + 1;
        if (!meta.dirty.includes(id)) meta.dirty.push(id);
        keep();
        laterRun();
      }
      return ok;
    },
    async remove(id) {
      await device.remove(id);
      if (!meta) return;
      // To be removed on the server too, if she is there.
      if (!meta.deleted.includes(id)) meta.deleted.push(id);
      delete meta.versions[id];
      meta.dirty = drop(meta.dirty, id);
      meta.local = drop(meta.local, id);
      if (meta.ask) meta.ask = drop(meta.ask, id);
      keep();
      await tell(state.phase);
      void run();
    },
    settings: () => device.settings(),
    saveSettings: (s) => device.saveSettings(s),
    subscribe(fn) {
      changedFns.add(fn);
      const stop = device.subscribe?.(fn);
      return () => {
        changedFns.delete(fn);
        stop?.();
      };
    },
  };
  /** A save is sent a moment later, so that the saves of one round go as one. */
  let timer: ReturnType<typeof setTimeout> | undefined;
  const laterRun = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), 1200);
  };

  return {
    store,
    begin(userId) {
      if (meta?.user === userId) return;
      meta = recall(userId);
      keep();
      void run();
    },
    end() {
      clearTimeout(timer);
      meta = null;
      keep();
      void tell('off');
    },
    run,
    async answer(childId, yes) {
      if (!meta) return;
      meta.ask = drop(meta.ask ?? [], childId);
      if (!yes) meta.local.push(childId);
      keep();
      await tell(state.phase);
      await run();
    },
    state: () => state,
    onState(fn) {
      stateFns.add(fn);
      return () => stateFns.delete(fn);
    },
    onLost: (fn) => void lostFns.push(fn),
  };
}
