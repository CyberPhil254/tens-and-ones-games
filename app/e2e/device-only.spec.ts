import { expect, test } from '@playwright/test';
import { answerRight, fitsTheScreen, seed, watch } from './helpers';

// This build has no VITE_SUPABASE_URL and no VITE_SUPABASE_ANON_KEY: the app as it was before accounts.
test('without the two build values the app is device-only: no account anywhere, and no request to anyone', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watch(page);
  const elsewhere: string[] = [];
  const own = new URL(test.info().project.use.baseURL!).origin;
  page.on('request', (r) => { if (!r.url().startsWith(own) && !/^(data|blob):/.test(r.url())) elsewhere.push(r.url()); });

  // An empty device: the first screen offers no sign-in.
  await page.goto('/');
  await expect(page.getByLabel('A nickname')).toBeVisible();
  await expect(page).toHaveTitle('Pawstep');
  await expect(page.locator('h1.title')).toHaveText('Pawstep');
  // No welcome with its account buttons: straight to "who is going to play?".
  await expect(page.getByTestId('welcome')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Create an account|Sign in|Start without an account/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'For a grown-up: who is going to play?' })).toBeVisible();
  await expect(page.getByTestId('add-where')).toContainText('There is no account and no email.');

  // A child plays; the grown-ups' area has no account card and says where things are saved.
  await page.evaluate(() => localStorage.clear());
  await seed(page, { soundOff: true });
  await page.goto('/');
  await page.getByRole('button', { name: 'Play today’s games' }).click();
  if (await page.getByTestId('choice').count()) await page.getByTestId('choice').locator('[data-lesson]').first().click();
  const n = await page.locator('.dots > span').count();
  for (let i = 0; i < n; i++) await answerRight(page);
  await page.getByTestId('end').getByRole('button', { name: /Keep going|Back to the start/ }).click();
  await page.goto('/');
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  const m = /(\d+) × (\d+)/.exec(await page.getByTestId('gate-question').innerText())!;
  await page.getByLabel('Your answer').fill(String(Number(m[1]) * Number(m[2])));
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByTestId('parents')).toBeVisible();
  await expect(page.getByTestId('p-account')).toHaveCount(0);
  await expect(page.getByTestId('p-where')).toHaveText('Saved on this device only: a nickname, a picture, the stage and how each child gets on. No account, no email, nothing sent anywhere.');
  // The privacy page is there all the same, and says only what is true of this build.
  await page.getByTestId('p-children').getByRole('button', { name: 'Privacy' }).click();
  const privacy = page.getByTestId('privacy');
  await expect(privacy).toContainText('Pawstep is run by Philipp Straub, a parent in Nairobi, Kenya.');
  await expect(privacy).toContainText('Everything stays on the device');
  await expect(privacy.locator('h2')).toHaveText(['Who is responsible', 'Without an account']);
  await expect(privacy).not.toContainText(/Frankfurt|lawyer|draft/);
  await expect(privacy).toContainText('Version of 24 November 2026.');
  await fitsTheScreen(page);
  await privacy.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByTestId('parents')).toBeVisible();

  // Nothing was kept that belongs to an account, and nothing left the app's own address.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /auth|sync|account/.test(k)))).toEqual([]);
  expect(elsewhere).toEqual([]);
  expect(errors).toEqual([]);
});
