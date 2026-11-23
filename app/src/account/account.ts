/**
 * The parent's account on this device: signing in by emailed link, joining with an invite code and
 * consent, signing out, downloading and deleting. It owns the syncing store.
 * Nothing here runs, and no request is made, until a parent chooses to sign in: the Supabase library
 * is first loaded when she asks for a link, or when this device already holds her sign-in.
 */
import { useSyncExternalStore } from 'react';
import type { DataStore } from '../data/store';
import type { Day } from '../engine/state';
import { ACCOUNTS, AUTH_KEY, CONSENT_VERSION, SUPABASE_KEY, SUPABASE_URL } from './config';
import { supabaseRemote, type CodeResult, type JoinResult, type LinkResult, type Remote } from './remote';
import { createSync, SYNC_KEY, type SyncState } from './sync';

type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const PENDING = 'tens-and-ones.account.pending';

export interface AccountState {
  /**
   * out: nobody is signed in. sent: a link was emailed and has not been opened here yet.
   * join: signed in, but there is no family yet: the invite code and the consent are still needed.
   * in: signed in, with a family.
   */
  status: 'out' | 'sent' | 'join' | 'in';
  email: string;
  /** She has just come back from the emailed link: show her the account, once. */
  fromLink: boolean;
  /** The emailed link could not be used (too old, or used before). */
  linkFailed: boolean;
  /** The invite code she gave with her email was refused. */
  codeRefused: boolean;
  /** Signed in without a family, and the server could not be reached to make one: she is told, and can try again. */
  joinFailed: boolean;
  /**
   * Signed in without a family: what she had already given in this window before the email, if anything.
   * The invite code, and whether she had agreed to the consent screen as it reads today.
   */
  given: { code: string; agreed: boolean };
  sync: SyncState;
}

export interface Account {
  state(): AccountState;
  subscribe(fn: () => void): () => void;
  /** A new account: emails the link. The code and the consent are kept on this device until the link is opened. */
  create(email: string, code: string): Promise<LinkResult>;
  /** An account that exists: emails the link. */
  signIn(email: string): Promise<LinkResult>;
  /** The six-digit code from the email, typed in the window where she asked for it. */
  verify(code: string): Promise<CodeResult>;
  /** The email again, to the same address, while she waits for it. */
  resend(): Promise<LinkResult>;
  /** Signed in without a family: gives the invite code. The parent has ticked the consent box. */
  join(code: string): Promise<JoinResult>;
  /** "Keep this progress in your account?" */
  answer(childId: string, keep: boolean): Promise<void>;
  /** Start over from the sign-in screen (a wrong address, say). */
  forget(): void;
  seenLink(): void;
  signOut(): Promise<void>;
  /** Everything stored about this family, as text for a file. Null when the server cannot be reached. */
  download(): Promise<string | null>;
  /** Deletes the account and everything in it on the server, and signs out. False when it could not be done. */
  deleteAccount(): Promise<boolean>;
}

interface Pending { email: string; code?: string; consent?: string }

export function createAccount(device: DataStore, storage: KeyValue | undefined, today: () => Day, remote: Remote = supabaseRemote(SUPABASE_URL, SUPABASE_KEY)): { store: DataStore; account: Account } {
  const sync = createSync(device, remote, storage, today);
  const get = (k: string): string | null => {
    try { return storage?.getItem(k) ?? null; } catch { return null; }
  };
  const pending = (): Pending | null => {
    try {
      const p = JSON.parse(get(PENDING) ?? 'null') as Pending | null;
      return p && typeof p.email === 'string' ? p : null;
    } catch { return null; }
  };
  const setPending = (p: Pending | null) => {
    try {
      if (p) storage?.setItem(PENDING, JSON.stringify(p));
      else storage?.removeItem(PENDING);
    } catch { /* kept in memory only */ }
  };
  // The emailed link brings her back with the sign-in in the address.
  const address = typeof window === 'undefined' ? '' : window.location.hash + window.location.search;
  const cameBack = /access_token=|error_description=|[?&]code=/.test(address);

  let state: AccountState = {
    status: pending() ? 'sent' : 'out', email: pending()?.email ?? '', fromLink: false,
    linkFailed: cameBack && /error_description=/.test(address), codeRefused: false, joinFailed: false, given: { code: '', agreed: false }, sync: sync.state(),
  };
  const givenNow = () => { const p = pending(); return { code: p?.code ?? '', agreed: p?.consent === CONSENT_VERSION }; };
  const fns = new Set<() => void>();
  const set = (next: Partial<AccountState>) => {
    state = { ...state, ...next };
    fns.forEach((fn) => fn());
  };
  sync.onState((s) => set({ sync: s }));
  // The account was deleted on another device: look again at who is signed in here.
  sync.onLost(() => void check());

  /** This device has kept a child in step with this parent's account before: she has, or had, a family. */
  const syncedHere = (userId: string): boolean => {
    try { return (JSON.parse(get(SYNC_KEY) ?? 'null') as { user?: string } | null)?.user === userId; } catch { return false; }
  };
  /** Who is signed in on this device, and whether she has a family. Asks the server at most twice. */
  let checking: Promise<void> | null = null;
  const check = (): Promise<void> => (checking ??= (async () => {
    const user = await remote.user();
    if (!user) {
      sync.end();
      const p = pending();
      return set({ status: p ? 'sent' : 'out', email: p?.email ?? '' });
    }
    const p = pending();
    let joined: boolean;
    try {
      joined = (await remote.family()) !== null;
    } catch {
      // The server cannot be reached. If this device has synced for her before, she has a family.
      if (syncedHere(user.id)) {
        sync.begin(user.id);
        return set({ status: 'in', email: user.email });
      }
      return set({ status: state.status === 'in' ? 'in' : 'sent', email: user.email });
    }
    let joinFailed = false;
    if (!joined && p?.code && p.consent) {
      const r = await remote.join(p.code, p.consent);
      if (r === 'ok') joined = true;
      else if (r === 'invalid') {
        setPending({ email: p.email });
        return set({ status: 'join', email: user.email, codeRefused: true, joinFailed: false, given: givenNow() });
      } else joinFailed = true;
    }
    if (!joined && (state.status === 'in' || syncedHere(user.id))) {
      // She had a family on this device and it is gone: the account was deleted on another device. That is not a
      // sign-up left half way. This device is signed out, and the app goes on with what is saved here.
      sync.end();
      setPending(null);
      try { await remote.signOut(); } catch { /* signed out on this device all the same */ }
      return set({ status: 'out', email: '', codeRefused: false, joinFailed: false, given: { code: '', agreed: false } });
    }
    if (!joined) {
      // Signed in, and no family: the link was opened in another window, or the sign-up was left half way.
      // She finishes it here, with what she had already given if this is the window she started in.
      sync.end();
      return set({ status: 'join', email: user.email, joinFailed, given: givenNow() });
    }
    setPending(null);
    sync.begin(user.id);
    set({ status: 'in', email: user.email, codeRefused: false, joinFailed: false, linkFailed: false });
  })().catch(() => { /* tried again when the device is online or the app is opened */ }).finally(() => { checking = null; }));

  if (typeof window !== 'undefined') {
    // Only a device a parent has signed in on, or one her emailed link has just been opened on, talks to the server
    // at all. The link may be opened in another window or on another device than the one she started in: it
    // signs her in there, and what is still missing she is asked for there.
    if (get(AUTH_KEY) || cameBack) {
      if (cameBack) state = { ...state, fromLink: true };
      remote.onChange(() => void check());
      void check();
    }
    const again = () => {
      if (state.status === 'in') void sync.run();
      else if (get(AUTH_KEY)) void check();
    };
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') again(); });
  }
  const send = async (p: Pending, create: boolean): Promise<LinkResult> => {
    const r = await remote.sendLink(p.email, create, `${window.location.origin}/`);
    if (r === 'sent') {
      setPending(p);
      remote.onChange(() => void check());
      set({ status: 'sent', email: p.email, linkFailed: false, codeRefused: false });
    }
    return r;
  };

  const account: Account = {
    state: () => state,
    subscribe(fn) {
      fns.add(fn);
      return () => fns.delete(fn);
    },
    create: (email, code) => send({ email: email.trim().toLowerCase(), code: code.trim().toUpperCase(), consent: CONSENT_VERSION }, true),
    signIn: (email) => send({ email: email.trim().toLowerCase() }, false),
    async verify(code) {
      const p = pending();
      if (!p) return 'wrong';
      const r = await remote.verifyCode(p.email, code.replace(/\D/g, ''));
      if (r === 'ok') await check();
      return r;
    },
    async resend() {
      const p = pending();
      return p ? send(p, !!p.code) : 'failed';
    },
    async join(code) {
      const r = await remote.join(code.trim().toUpperCase(), CONSENT_VERSION);
      if (r === 'ok') await check();
      else set({ joinFailed: r === 'failed', codeRefused: r === 'invalid' });
      return r;
    },
    answer: (id, keep) => sync.answer(id, keep),
    forget() {
      setPending(null);
      if (state.status === 'sent') set({ status: 'out', email: '', linkFailed: false });
    },
    seenLink: () => set({ fromLink: false, linkFailed: false }),
    async signOut() {
      setPending(null);
      sync.end();
      set({ status: 'out', email: '', fromLink: false, codeRefused: false, joinFailed: false, given: { code: '', agreed: false } });
      try { await remote.signOut(); } catch { /* signed out on this device all the same */ }
    },
    async download() {
      try {
        const [family, children, progress] = await Promise.all([remote.family(), remote.children(), remote.progress()]);
        return JSON.stringify({ what: 'Everything stored about your family in Pawstep', downloaded: new Date().toISOString(), email: state.email, family, children, progress }, null, 2);
      } catch {
        return null;
      }
    },
    async deleteAccount() {
      try {
        await remote.deleteAccount();
      } catch {
        return false;
      }
      await account.signOut();
      return true;
    },
  };
  return { store: sync.store, account };
}

/** The store the app uses, and the account when this build has one. */
export function openData(device: DataStore, storage: KeyValue | undefined, today: () => Day): { store: DataStore; account: Account | null } {
  return ACCOUNTS ? createAccount(device, storage, today) : { store: device, account: null };
}

export function useAccount(account: Account): AccountState {
  return useSyncExternalStore(account.subscribe, account.state);
}
const never = () => () => {};
const none = () => null;
/** The same for a build that may have no accounts: null then. */
export function useAccountMaybe(account: Account | null): AccountState | null {
  return useSyncExternalStore(account?.subscribe ?? never, account?.state ?? none);
}
