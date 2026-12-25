import { expect, test, type Page } from '@playwright/test';
import { answerRight, choice, cutOff, day, feedback, fitsTheScreen, hear, mastered, openGame, playToday, question, saved, seed, voiceQuiet, watch, wrongChoice } from './helpers';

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

const tapOnes = (page: Page) => page.getByTestId('ow-ones').click();
const tapTen = (page: Page) => page.getByTestId('ow-ten').click();
/** Ones, open the ten, the rest: one tap each, from the second step on. */
async function moves(page: Page) {
  await tapOnes(page);
  await expect(page.getByTestId('ow-bowl')).toHaveAttribute('data-full', '6');
  await expect(page.getByTestId('stepsub')).toHaveText('Now open the ten. Tap the red ten.');
  await tapTen(page);
  await expect(page.getByTestId('stepsub')).toHaveText('Give Oreo 3 more.');
  await tapTen(page);
  await expect(page.getByTestId('ow-bowl')).toHaveAttribute('data-full', '9');
}
const SIZES = [[375, 667], [1024, 768]] as const;
for (const [w, h] of SIZES) {
  test(`step 2 at ${w} x ${h}: she says the split first, and then gives them all at once`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/#try=sums.14@5');
    await expect(page.getByTestId('stepsub')).toHaveText('Oreo wants 9. First she gets the blue ones. How many more does she need?');
    await expect(page.getByTestId('ow-calc')).toHaveText('9 is 6 and ?');
    await allVisible(page, 'split');
    await wrongChoice(page, 3).click();
    await expect(feedback(page)).toHaveText('The blue ones fill these places. How many are still empty?');
    await expect(page.locator('.owbowl .ghost')).toHaveCount(6);
    await choice(page, 3).click();
    await moves(page);
    await allVisible(page, 'left');
    await choice(page, 7).click();
    await expect(feedback(page)).toHaveText('Woof! 16 − 6 = 10. 10 − 3 = 7. So 16 − 9 = 7.');
    await fitsTheScreen(page);
  });

  test(`step 3 at ${w} x ${h}: she answers first and finds out with the blocks`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/#try=sums.15@5');
    await allVisible(page, 'guess');
    await choice(page, 7).click();
    // Neither right nor wrong yet.
    await expect(page.getByTestId('ow-calc')).toHaveText('You said 7.');
    await expect(page.getByTestId('stepsub')).toHaveText('Now check it with the blocks. Give the blue ones first.');
    await expect(feedback(page)).toHaveText('');
    await moves(page);
    await expect(feedback(page)).toHaveText('Woof! 16 − 6 = 10. 10 − 3 = 7. So 16 − 9 = 7.');
    await expect(page.locator('.dots .star')).toHaveCount(1);
    await fitsTheScreen(page);
  });

  for (const level of [16, 17]) {
    test(`step ${level - 12} at ${w} x ${h}: numbers only; the blocks come when she asks, and the bone stays hers`, async ({ page }) => {
      const errors = watch(page);
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`/#try=sums.${level}@5`);
      await expect(page.getByTestId('prompt')).toHaveText('16 − 9 = ?');
      await expect(page.locator('.tower')).toHaveCount(0);
      // The split is given in step 4 and not in step 5.
      if (level === 16) await expect(page.locator('.onecalc')).toHaveText('16 − 6− 3');
      else await expect(page.locator('.onecalc')).toHaveCount(0);
      await allVisible(page, 'think');
      await page.getByRole('button', { name: 'Show the blocks' }).click();
      await expect(page.getByTestId('stepsub')).toHaveText('Find out with the blocks. Oreo wants 9. Give the blue ones first.');
      await moves(page);
      await allVisible(page, 'left');
      await choice(page, 7).click();
      await expect(feedback(page)).toContainText('Woof!');
      await expect(page.locator('.dots .star')).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  }
}

test('step 3, a wrong answer: the blocks show it, she looks again, and it is a paw', async ({ page }) => {
  await page.goto('/#try=sums.15@5');
  const said = (await wrongChoice(page, 7).innerText()).trim();
  await wrongChoice(page, 7).click();
  await moves(page);
  await expect(feedback(page)).toHaveText(`You said ${said}. Look at what is left of the ten. How many are there?`);
  await choice(page, 7).click();
  await expect(page.locator('.dots .done')).toHaveCount(1);
});

test('steps 4 and 5, a wrong answer: the blocks come by themselves', async ({ page }) => {
  await page.goto('/#try=sums.16@5');
  await wrongChoice(page, 7).click();
  await expect(feedback(page)).toHaveText('Find out with the blocks.');
  await moves(page);
  await choice(page, 7).click();
  await expect(page.locator('.dots .done')).toHaveCount(1);
  await page.goto('/#try=sums.17@5');
  await page.reload();
  await page.getByTestId('numpad').getByRole('button', { name: '8', exact: true }).click();
  await page.getByRole('button', { name: 'That is my answer' }).click();
  await expect(feedback(page)).toHaveText('Find out with the blocks.');
  await expect(page.getByTestId('ow-ones')).toBeVisible();
});

test('a Stage 2 child who has learnt "Sums to 20" finds it as her next stone, plays a round, and the step asks for one more', async ({ page }) => {
  const s1 = ['s1-count', 's1-see', 's1-zero', 's1-estimate', 's1-names', 's1-teens', 's1-compare', 's1-ordinal', 's1-pattern', 's1-skip', 's1-oddeven', 's1-add', 's1-sub', 's1-ten', 's1-doubles', 's1-calc20', 's1-half', 's1-money', 's2-count'];
  await seed(page, { stage: 2, soundOff: true, bones: 160, doneOn: day(-1), lessons: { ...Object.fromEntries(s1.map((id) => [id, mastered()])), 's2-place': { ...mastered(), mastered: undefined, passedOn: [], step: 2, due: undefined } } });
  await page.goto('/');
  await expect(page.getByTestId('today-text')).toContainText('Taking away through ten');
  await playToday(page);
  for (let i = 0; i < 5; i++) await answerRight(page); // the warm-up
  await page.getByRole('button', { name: 'Keep going' }).click();
  const pick = page.getByTestId('choice');
  await page.locator('.card.game, [data-testid=choice]').first().waitFor();
  if (await pick.count()) await pick.locator('[data-lesson=s1-through]').click();
  await expect(page.locator('.card.game')).toHaveAttribute('data-lesson', 's1-through');
  await expect(page.getByTestId('title')).toHaveText('Taking away through ten');
  for (let i = 0; i < 6; i++) await answerRight(page);
  await expect(page.getByTestId('end')).toContainText('One more round like that, and this step is done.');
  const l = (await saved(page)).child.lessons;
  expect(l['s1-through']).toMatchObject({ step: 0, good: 1, back: true });
  expect(l['s1-calc20'].mastered).toBe(day(-4));
  await fitsTheScreen(page);
});
