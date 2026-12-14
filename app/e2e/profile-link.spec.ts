import { expect, test } from '@playwright/test';
import { exportCode, newProfile } from '../src/data/profile';
import { seed, watch } from './helpers';

const her = { ...newProfile('child-linked', 'Mia', 'kitten', 2, '2026-11-01'), bones: 120, checked: true };
const link = `/#profile=${encodeURIComponent(exportCode(her))}`;
const stored = (page: import('@playwright/test').Page) => page.evaluate(() => ({
  ids: JSON.parse(localStorage.getItem('tens-and-ones.profiles') ?? '[]'),
  mia: JSON.parse(localStorage.getItem('tens-and-ones.profile.child-linked') ?? 'null'),
}));

test('a profile link puts the child on a device that has none, and she can play at once', async ({ page }) => {
  const errors = watch(page);
  await page.goto(link);
  await expect(page.getByTestId('today-text')).toBeVisible();
  await expect(page.locator('body')).toContainText('Mia');
  expect(new URL(page.url()).hash).toBe('');
  expect((await stored(page)).mia.bones).toBe(120);
  expect(errors).toEqual([]);
});

test('on a device with another child, the link adds her beside him; opened again it changes nothing she has done here', async ({ page }) => {
  await seed(page, { bones: 5 });
  await page.goto(link);
  await expect(page.locator('body')).toContainText('Mia');
  expect((await stored(page)).ids).toEqual(['child-test', 'child-linked']);
  // She plays here (her bones go up), then the same link is opened again: it only chooses her.
  await page.evaluate(() => { const k = 'tens-and-ones.profile.child-linked', d = JSON.parse(localStorage.getItem(k)!); d.bones = 130; localStorage.setItem(k, JSON.stringify(d)); });
  await page.goto('/');
  await page.goto(link);
  await expect(page.locator('body')).toContainText('Mia');
  expect((await stored(page)).mia.bones).toBe(130);
});
