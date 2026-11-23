import { execFileSync } from 'node:child_process';
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

export const API = 'http://127.0.0.1:54321';
const MAIL = 'http://127.0.0.1:54324';

/** Runs SQL on the local database as its owner (what the dashboard's SQL editor does on the live one). */
export function sql(q: string): string {
  return execFileSync('docker', ['exec', '-i', 'supabase_db_tens-and-ones', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-c', q], { encoding: 'utf8' }).trim();
}
/** An invite code, as Philipp would make it in the SQL editor. */
export function invite(uses = 1): string {
  const code = `T${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1e4)}`.slice(0, 18);
  sql(`insert into private.invite_codes (code, note, max_uses) values ('${code}', 'browser test', ${uses})`);
  return code;
}
/** A parent's address nobody else in the tests has. */
export const address = (who = 'parent') => `${who}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}@example.com`;

/** The newest sign-in link emailed to this address. The local Supabase delivers to a mailbox we can read; no real email is sent. */
export async function linkFor(email: string, after = 0): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const found = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()) as { messages: { ID: string; Created: string }[] };
    const fresh = found.messages.filter((m) => Date.parse(m.Created) > after);
    if (fresh.length) {
      const msg = (await (await fetch(`${MAIL}/api/v1/message/${fresh[0]!.ID}`)).json()) as { HTML: string; Text: string };
      const m = /https?:\/\/[^\s"'<>]+\/auth\/v1\/verify[^\s"'<>]+/.exec(msg.HTML.replace(/&amp;/g, '&')) ?? /https?:\/\/[^\s"'<>]+\/auth\/v1\/verify[^\s"'<>]+/.exec(msg.Text);
      if (m) return m[0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no sign-in email arrived for ${email}`);
}
/** The six-digit code in the newest sign-in email to this address. */
export async function codeFor(email: string, after = 0): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const found = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()) as { messages: { ID: string; Created: string }[] };
    const fresh = found.messages.filter((m) => Date.parse(m.Created) > after).sort((a, b) => Date.parse(b.Created) - Date.parse(a.Created));
    if (fresh.length) {
      const msg = (await (await fetch(`${MAIL}/api/v1/message/${fresh[0]!.ID}`)).json()) as { HTML: string; Text: string };
      const m = /<strong>\s*(\d{6})\s*<\/strong>/.exec(msg.HTML) ?? /\b(\d{6})\b/.exec(msg.Text);
      if (m) return m[1]!;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no sign-in email with a code arrived for ${email}`);
}
export const mailsTo = async (email: string): Promise<number> =>
  ((await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()) as { messages: unknown[] }).messages.length;

/** A device of its own: a fresh browser profile with nothing saved. Every request that leaves the app's own address is noted. */
export async function device(browser: Browser, size = { width: 400, height: 800 }): Promise<{ ctx: BrowserContext; page: Page; out: string[]; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: size, baseURL: 'http://localhost:4175', acceptDownloads: true });
  const page = await ctx.newPage();
  const out: string[] = [], errors: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4175') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) out.push(r.url()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await ctx.addInitScript(() => { if (!localStorage.getItem('tens-and-ones.settings')) localStorage.setItem('tens-and-ones.settings', JSON.stringify({ soundOff: true })); });
  return { ctx, page, out, errors };
}

export async function passGate(page: Page): Promise<void> {
  const m = /(\d+) × (\d+)/.exec(await page.getByTestId('gate-question').innerText())!;
  await page.getByLabel('Your answer').fill(String(Number(m[1]) * Number(m[2])));
  await page.getByRole('button', { name: 'Open' }).click();
}
export async function openParents(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  await passGate(page);
  await expect(page.getByTestId('parents')).toBeVisible();
}
/** A child is added on the first screen or the "add a child" screen, as a parent does it; the starting check is skipped. */
export async function addChild(page: Page, name: string, animal = 'zebra'): Promise<void> {
  // On a device with no child and nobody signed in, the welcome comes first: start without an account.
  await expect(page.getByTestId('welcome').or(page.getByLabel('A nickname'))).toBeVisible();
  if (await page.getByTestId('welcome').count()) await page.getByTestId('way-start').click();
  await page.getByLabel('A nickname').fill(name);
  await page.getByRole('button', { name: animal }).click();
  await page.getByRole('button', { name: 'Stage 1' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByTestId('startcheck').getByRole('button', { name: /skip/ }).click();
  await expect(page.getByTestId('today-text')).toBeVisible();
}
const acc = (page: Page) => page.getByTestId('p-account');

/** In the account panel: a new account, up to the emailed link being sent. */
export async function askForAccount(page: Page, email: string, code: string): Promise<void> {
  await acc(page).getByRole('button', { name: 'Create an account' }).click();
  await page.getByTestId('acc-email-in').fill(email);
  await page.getByTestId('acc-code').fill(code);
  await acc(page).getByRole('button', { name: 'Next' }).click();
  await page.getByTestId('acc-agree').check();
  await page.getByTestId('acc-abroad').check();
  await acc(page).getByRole('button', { name: 'Send me the sign-in code' }).click();
  await expect(page.getByTestId('acc-sent')).toBeVisible();
}
/** In the account panel: signing in to an account that exists, up to the emailed link being sent. */
export async function askToSignIn(page: Page, email: string): Promise<void> {
  // The server sends one link per address in a short while (a second locally, a minute on the live one); the tests are faster than a parent.
  await page.waitForTimeout(2100);
  // From the welcome's "Sign in" she is in the form already; in the grown-ups' area she opens it.
  if (!(await page.getByTestId('acc-signin').count())) await acc(page).getByRole('button', { name: 'Sign in' }).click();
  await page.getByTestId('acc-email-in').fill(email);
  await acc(page).getByRole('button', { name: 'Send me the sign-in code' }).click();
  await expect(page.getByTestId('acc-sent')).toBeVisible();
}
/** Opens the emailed link on this device and waits until she is signed in. */
export async function openLink(page: Page, email: string, after = 0): Promise<void> {
  await page.goto(await linkFor(email, after));
  await expect(acc(page)).toHaveAttribute('data-status', 'in', { timeout: 15_000 });
  await expect(page.getByTestId('acc-email')).toContainText(email);
}
/** Waits until this device and the server are in step. */
export const inStep = async (page: Page): Promise<void> => {
  await expect.poll(() => page.evaluate(() => { const m = JSON.parse(localStorage.getItem('tens-and-ones.sync') ?? 'null') as { dirty: string[]; deleted: string[] } | null; return m ? m.dirty.length + m.deleted.length : -1; }), { timeout: 15_000 }).toBe(0);
};
/** What the server holds for a parent: how many rows of each kind. */
export function stored(email: string): { users: number; families: number; children: number; progress: number } {
  const [users, families, children, progress] = sql(
    `select (select count(*) from auth.users where email = '${email}'), (select count(*) from public.families f join auth.users u on u.id = f.id where u.email = '${email}'),`
    + ` (select count(*) from public.children c join auth.users u on u.id = c.family_id where u.email = '${email}'), (select count(*) from public.progress p join auth.users u on u.id = p.family_id where u.email = '${email}')`,
  ).split('|').map(Number);
  return { users: users!, families: families!, children: children!, progress: progress! };
}
/** The progress document the server holds for a child, by her nickname. */
export function serverDoc(email: string, nickname: string): { bones: number; child: { lessons: Record<string, { step: number; answers: number }> }; attempts: unknown[] } {
  return JSON.parse(sql(`select p.doc from public.progress p join public.children c on c.family_id = p.family_id and c.id = p.child_id join auth.users u on u.id = p.family_id where u.email = '${email}' and c.nickname = '${nickname}'`) || 'null');
}
export const savedChild = (page: Page, nickname: string) =>
  page.evaluate((name) => Object.keys(localStorage).filter((k) => k.startsWith('tens-and-ones.profile.')).map((k) => JSON.parse(localStorage.getItem(k)!)).find((p) => p.profile.nickname === name) ?? null, nickname) as Promise<{ profile: { id: string }; bones: number; child: { lessons: Record<string, { step: number }> } } | null>;
export const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
