import { expect, test, type Page } from '@playwright/test';
import { choice, cutOff, feedback, fitsTheScreen, hear, openGame, question, voiceQuiet, watch, wrongChoice } from './helpers';

const game = (page: Page) => page.getByTestId('oreowants');
const full = (page: Page, col: string) => page.getByTestId(col).locator('i.dark, i.light');
/** Everything the child needs is on the screen at once: the scene and the answers under it, with nothing scrolled. */
async function allVisible(page: Page, what: string) {
  const r = await page.evaluate(() => ({ y: window.scrollY, h: window.innerHeight, bottom: Math.max(...[...document.querySelectorAll('.owscene, .answers')].map((e) => e.getBoundingClientRect().bottom)) }));
  expect(r.y, what).toBe(0);
  expect(r.bottom, what).toBeLessThanOrEqual(r.h);
}

for (const [w, h] of [[375, 667], [1024, 768]] as const) {
  test(`16 − 9 as a game, at ${w} x ${h}: she makes every move, nothing moves by itself, and the answer is hers`, async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/#try=sums.13@5');
    await expect(page.getByTestId('prompt')).toHaveText('16 − 9 = ?');
    const sub = page.getByTestId('stepsub'), bowl = page.getByTestId('ow-bowl');
    await expect(sub).toHaveText('Oreo wants 9. Give the blue ones first.');
    await expect(page.getByTestId('ow-ten').locator('i.red')).toHaveCount(10);
    await expect(bowl.locator('.place')).toHaveCount(9);
    // Oreo stands in the scene, and nowhere else but on her stone. There is no picture to ask for.
    await expect(page.locator('.owdog .pup')).toHaveCount(1);
    await expect(page.locator('.cheer .pup')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Show a picture' })).toHaveCount(0);
    await allVisible(page, 'ones');
    // It waits for her, however long she takes.
    await page.waitForTimeout(1500);
    await expect(game(page)).toHaveAttribute('data-given', '0');
    // The ten first: she is told what comes first, and nothing is lost.
    await page.getByTestId('ow-ten').click();
    await expect(feedback(page)).toHaveText('Give the blue ones first.');
    for (let i = 1; i <= 6; i++) {
      await page.getByTestId('ow-ones').click();
      await expect(bowl).toHaveAttribute('data-full', String(i));
    }
    // The ones are empty. 9 is 6 and ?
    await expect(sub).toHaveText('The ones are empty. How many does Oreo still want?');
    await expect(page.getByTestId('ow-calc')).toHaveText('9 is 6 and ?');
    await allVisible(page, 'ask');
    await choice(page, 3).click();
    await expect(sub).toHaveText('Now open the ten. Tap the red ten.');
    await page.getByTestId('ow-ten').click();
    await expect(sub).toHaveText('Give Oreo 3 more.');
    await expect(full(page, 'ow-ten')).toHaveCount(10);
    for (let i = 7; i <= 9; i++) { await page.getByTestId('ow-ten').click(); await expect(bowl).toHaveAttribute('data-full', String(i)); }
    await expect(sub).toHaveText('Oreo has all she wants. How many are left?');
    await expect(full(page, 'ow-ten')).toHaveCount(7);
    expect((await game(page).innerText()).match(/\b7\b/)).toBeNull(); // the answer is nowhere as a digit
    await allVisible(page, 'left');
    await choice(page, 7).click();
    await expect(feedback(page)).toHaveText('Woof! 16 − 6 = 10. 10 − 3 = 7. So 16 − 9 = 7.');
    // Every move done right, and the early tap on the ten: still a bone.
    await expect(page.locator('.dots .star')).toHaveCount(1);
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });
}

test('a mistake in either question says where to look, and she goes on', async ({ page }) => {
  await openGame(page, 'sums', 13);
  const q = (await question(page))!, via = q.via as { first: number; rest: number };
  for (let i = 0; i < via.first; i++) await page.getByTestId('ow-ones').click();
  await wrongChoice(page, via.rest).click();
  await expect(feedback(page)).toHaveText("Look at Oreo's bowl. See how many places are still empty.");
  await choice(page, via.rest).click();
  await page.getByTestId('ow-ten').click();
  await expect(game(page)).toHaveAttribute('data-move', 'give');
  for (let i = 0; i < via.rest; i++) await page.getByTestId('ow-ten').click();
  await wrongChoice(page, Number(q.ans)).click();
  await expect(feedback(page)).toHaveText('Look at what is left of the ten. How many are there?');
  await choice(page, Number(q.ans)).click();
  await expect(feedback(page)).toContainText('Woof!');
  await expect(page.locator('.dots .done')).toHaveCount(1);
});

test('dragging a block works like a tap, and so does the keyboard', async ({ page }) => {
  await page.goto('/#try=sums.13@5');
  const from = (await page.getByTestId('ow-ones').boundingBox())!, to = (await page.getByTestId('ow-bowl').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + 20, { steps: 5 });
  await page.mouse.up();
  await expect(game(page)).toHaveAttribute('data-given', '1');
  await page.getByTestId('ow-ones').press('Enter');
  await expect(game(page)).toHaveAttribute('data-given', '2');
});

test('a plain right answer is usually not said aloud; after a mistake it is', async ({ page }) => {
  await hear(page);
  await openGame(page, 'teens', 2);
  const said = () => page.evaluate(() => { const h = (window as unknown as { __heard: { until: number; ctx?: BaseAudioContext } }).__heard; return h.until - (h.ctx?.currentTime ?? 0); });
  const q = (await question(page))!;
  await voiceQuiet(page);
  await page.evaluate(() => { Math.random = () => 0.9; });
  await choice(page, Number(q.ans)).click();
  await expect(feedback(page)).toContainText('Woof!');
  await page.waitForTimeout(900);
  expect(await said()).toBeLessThan(0);
  expect(await cutOff(page)).toBe(0);
  await page.getByRole('button', { name: 'Next' }).click();
  await voiceQuiet(page);
  const q2 = (await question(page))!;
  await wrongChoice(page, Number(q2.ans)).click();
  await voiceQuiet(page);
  await choice(page, Number(q2.ans)).click();
  await expect.poll(said, { timeout: 5000 }).toBeGreaterThan(0.3);
});
