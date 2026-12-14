import { expect, test } from '@playwright/test';
import { fitsTheScreen, saved, seed, watch } from './helpers';

/** What the old game keeps in its own storage: finished See the number, part way through Quick Look, some bones. */
const OLD = { stars: { five: 40, look: 12 }, level: { five: 3, look: 3, pack: 1 }, done: { five: true }, pass: {}, miss: {}, sound: true, voice: '', day: '', best: 38 };
const link = `/#from-game=${encodeURIComponent(JSON.stringify(OLD))}`;

test('a link from the old game brings its progress: a grown-up sees what it holds and gives it to the child, who goes on from there', async ({ page }) => {
  const errors = watch(page);
  await seed(page, { bones: 5 });
  await page.goto(link);
  const carry = page.getByTestId('carry');
  await expect(carry).toContainText('Give it to Amani');
  // The progress is out of the address at once, and nothing is changed before she chooses.
  expect(new URL(page.url()).hash).toBe('');
  expect((await saved(page)).bones).toBe(5);
  await expect(carry.locator('[data-lesson=s1-see]')).toHaveText('See how many: known already');
  await expect(carry.locator('[data-lesson=s2-place]')).toHaveText('Tens and ones: 2 of 5 steps done');
  await expect(carry.getByTestId('carry-bones')).toHaveText('Bones: 52');
  await fitsTheScreen(page);
  // "Later" leaves it waiting: it is asked again the next time the app is opened.
  await carry.getByRole('button', { name: 'Later' }).click();
  await expect(page.getByTestId('today-text')).toBeVisible();
  await page.reload();
  await page.getByTestId('carry-give').click();
  await expect(page.getByTestId('today-text')).toBeVisible();
  const d = await saved(page);
  expect(d.bones).toBe(52);
  expect(d.best).toBe(38);
  expect(d.child.lessons['s1-see']).toMatchObject({ placed: true, step: 2 });
  expect(d.child.lessons['s2-place']).toMatchObject({ step: 2 });
  // Given once: it does not come back.
  await page.reload();
  await expect(page.getByTestId('today-text')).toBeVisible();
  await expect(page.getByTestId('carry')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('on a device with no child yet the child is added first, then the old progress is offered for her', async ({ page }) => {
  await page.goto(link);
  // A build with accounts welcomes a grown-up first: she starts without one.
  const start = page.getByTestId('way-start');
  if (await start.isVisible().catch(() => false)) await start.click();
  await page.getByLabel(/nickname/i).fill('Mia');
  await page.locator('.friend, [data-friend]').first().click();
  await page.getByRole('button', { name: /^(Start|Add|Let’s go|Done)/ }).first().click();
  await expect(page.getByTestId('carry')).toContainText('Give it to Mia');
  await page.getByTestId('carry-give').click();
  // The starting check, or home: either way her bones are there.
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem('tens-and-ones.profiles')!)[0]);
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(`tens-and-ones.profile.${k}`)!).bones, id)).toBe(52);
});
