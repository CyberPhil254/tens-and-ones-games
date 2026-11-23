/**
 * Everything the app asks of the server, as one small interface, so that sync can be tested without one.
 * The real one talks to Supabase with the publishable key and the signed-in parent's session; row-level
 * security on the server decides what she reaches (see docs/supabase-setup.md).
 * The Supabase library is loaded only when this is first used: a device nobody has signed in on
 * never fetches it and never sends a request.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Profile } from '../data/profile';
import { AUTH_KEY } from './config';

export interface RemoteChild { id: string; nickname: string; picture: string; stage: number }
export interface RemoteProgress { child_id: string; doc: unknown; version: number; updated_at: string }
export interface RemoteFamily { consent_at: string; consent_version: string; created_at: string }
export interface SignedIn { id: string; email: string }
export type LinkResult = 'sent' | 'unknown' | 'wait' | 'failed';
export type JoinResult = 'ok' | 'invalid' | 'failed';
/** wrong: not the code that was sent, or too old. failed: the server could not be reached. */
export type CodeResult = 'ok' | 'wrong' | 'failed';

export interface Remote {
  /** The parent signed in on this device, from what is saved here. No request. */
  user(): Promise<SignedIn | null>;
  /** Emails a sign-in link. `create`: a new account may be made for this address. */
  sendLink(email: string, create: boolean, backTo: string): Promise<LinkResult>;
  /** Signs her in with the six-digit code from the email, in the window where she is. */
  verifyCode(email: string, token: string): Promise<CodeResult>;
  /** The family row, or null when the parent has signed in but not joined yet. Throws when the server cannot be reached. */
  family(): Promise<RemoteFamily | null>;
  join(code: string, consentVersion: string): Promise<JoinResult>;
  children(): Promise<RemoteChild[]>;
  progress(): Promise<RemoteProgress[]>;
  /** Adds the child or updates her nickname, picture and stage. */
  putChild(p: Profile): Promise<void>;
  /** The first progress document of a child. The new version, or null if there already is one. */
  insertProgress(childId: string, doc: unknown): Promise<number | null>;
  /** Replaces the document if nobody wrote since `version` was read. The new version, or null if somebody did. */
  updateProgress(childId: string, doc: unknown, version: number): Promise<number | null>;
  deleteChild(childId: string): Promise<void>;
  deleteAccount(): Promise<void>;
  signOut(): Promise<void>;
  /** Tells when the parent signs in or out on this device (also from the emailed link). */
  onChange(fn: () => void): void;
}

export function supabaseRemote(url: string, key: string): Remote {
  let made: Promise<SupabaseClient> | null = null;
  const listeners: (() => void)[] = [];
  const client = () =>
    (made ??= import('@supabase/supabase-js').then(({ createClient }) => {
      const c = createClient(url, key, {
        auth: { storageKey: AUTH_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
      });
      c.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') setTimeout(() => listeners.forEach((fn) => fn()), 0);
      });
      return c;
    }));
  const must = <T>(r: { data: T; error: { message: string } | null }): T => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  const uid = async () => {
    const u = (await (await client()).auth.getSession()).data.session?.user;
    if (!u) throw new Error('not signed in');
    return u.id;
  };
  return {
    async user() {
      const u = (await (await client()).auth.getSession()).data.session?.user;
      return u ? { id: u.id, email: u.email ?? '' } : null;
    },
    async sendLink(email, create, backTo) {
      try {
        const { error } = await (await client()).auth.signInWithOtp({ email, options: { shouldCreateUser: create, emailRedirectTo: backTo } });
        if (!error) return 'sent';
        if (error.status === 429) return 'wait';
        // Signing in to an account that does not exist: the server refuses to make one.
        return !create && (error.code === 'otp_disabled' || /signups? not allowed/i.test(error.message)) ? 'unknown' : 'failed';
      } catch {
        return 'failed';
      }
    },
    async verifyCode(email, token) {
      try {
        const { error } = await (await client()).auth.verifyOtp({ email, token, type: 'email' });
        if (!error) return 'ok';
        // The server answered and refused: the code is wrong, used or too old. Anything else is the connection.
        return error.status && error.status >= 400 && error.status < 500 ? 'wrong' : 'failed';
      } catch {
        return 'failed';
      }
    },
    async family() {
      const c = await client();
      return must(await c.from('families').select('consent_at, consent_version, created_at').eq('id', await uid()).maybeSingle()) as RemoteFamily | null;
    },
    async join(code, consentVersion) {
      try {
        const { error } = await (await client()).rpc('join_family', { invite_code: code, consent_version: consentVersion });
        if (!error) return 'ok';
        return /invite code is not valid/i.test(error.message) ? 'invalid' : 'failed';
      } catch {
        return 'failed';
      }
    },
    async children() {
      return must(await (await client()).from('children').select('id, nickname, picture, stage').order('created_at')) as RemoteChild[];
    },
    async progress() {
      return must(await (await client()).from('progress').select('child_id, doc, version, updated_at')) as RemoteProgress[];
    },
    async putChild(p) {
      const c = await client();
      must(await c.from('children').upsert({ family_id: await uid(), id: p.id, nickname: p.nickname, picture: p.picture, stage: p.stage }, { onConflict: 'family_id,id' }).select('id'));
    },
    async insertProgress(childId, doc) {
      const c = await client();
      const r = await c.from('progress').insert({ family_id: await uid(), child_id: childId, doc }).select('version');
      if (r.error?.code === '23505') return null; // another device was first
      return (must(r) as { version: number }[])[0]?.version ?? null;
    },
    async updateProgress(childId, doc, version) {
      const c = await client();
      const rows = must(await c.from('progress').update({ doc }).eq('family_id', await uid()).eq('child_id', childId).eq('version', version).select('version')) as { version: number }[];
      return rows[0]?.version ?? null;
    },
    async deleteChild(childId) {
      const c = await client();
      must(await c.from('children').delete().eq('family_id', await uid()).eq('id', childId).select('id'));
    },
    async deleteAccount() {
      must(await (await client()).rpc('delete_account'));
    },
    async signOut() {
      // Only this device: the parent's other devices stay signed in.
      await (await client()).auth.signOut({ scope: 'local' });
    },
    onChange(fn) {
      listeners.push(fn);
    },
  };
}
