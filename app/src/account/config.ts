/**
 * Accounts are switched on by two values from the build environment, both public: the address of the
 * Supabase project and its publishable key. Without them the app is built device-only: no account
 * screens, and no code path that could reach a server.
 */
const env = import.meta.env as Record<string, string | undefined>;
export const SUPABASE_URL = (env.VITE_SUPABASE_URL ?? '').trim();
export const SUPABASE_KEY = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
export const ACCOUNTS = /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_KEY.length > 0;

/** The wording of the consent screen a parent agreed to. Change it whenever that wording changes. */
export const CONSENT_VERSION = '2026-11-24';

/** Who runs the app, for the privacy page. The contact address comes from the build, so that it is in no file. */
export const OPERATOR = { name: 'Philipp Straub', contact: (env.VITE_CONTACT_EMAIL ?? '').trim() };

/** How long after an email was sent she can ask for another one, in seconds. The server sends one a minute to an address. */
export const RESEND_AFTER = Math.max(1, Number(env.VITE_RESEND_SECONDS ?? 60) || 60);

/** Where the sign-in state is kept on the device. Its presence means: a parent has signed in here. */
export const AUTH_KEY = 'tens-and-ones.auth';
