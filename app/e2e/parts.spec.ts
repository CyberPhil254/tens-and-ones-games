import { expect, test, type Page } from '@playwright/test';
import { cutOff, hear, voiceQuiet } from './helpers';
import { choice, feedback, fitsTheScreen, next, openGame, paws, watch, wrongChoice } from './helpers';

const type = async (page: Page, n: number) => {
  for (const d of String(n)) await page.getByTestId('numpad').getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: 'That is my answer' }).click();
};
const FRAC: Record<string, number> = { 'Half of': 1 / 2, 'A quarter of': 1 / 4, 'Three quarters of': 3 / 4 };
async function ofSet(page: Page) {
  const m = /^(Half of|A quarter of|Three quarters of) (\d+) = \?$/.exec((await page.getByTestId('prompt').innerText()).replace(/\s+/g, ' '))!;
  return { words: m[1]!, n: Number(m[2]), ans: Number(m[2]) * FRAC[m[1]!]! };
}

for (const [level, title, what, hint, said] of [
  [1, 'Halves', 'in half', 'Halves are two parts of the same size.', 'Two parts of the same size. Two halves make a whole.'],
  [4, 'Quarters', 'in quarters', 'Quarters are four parts of the same size.', 'Four parts of the same size. Four quarters make a whole.'],
] as const) {
  test(`${title}: which shape is cut ${what}; a miss lays the parts over each other`, async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'parts', level);
    await expect(page.getByTestId('title')).toHaveText(title);
    await expect(page.getByTestId('prompt')).toHaveText(`Which one is cut ${what}?`);
    const shapes = page.getByTestId('cuts').locator('.cutbtn');
    await expect(shapes).toHaveCount(3);
    await expect(page.locator('.laid')).toHaveCount(0);
    // Find the fair one as the test of the maker does: tap until right, the first tap wrong on purpose if possible.
    await shapes.nth(0).click();
    if ((await feedback(page).innerText()).startsWith('Woof!')) {
      await expect(feedback(page)).toHaveText(`Woof! ${said}`);
    } else {
      await expect(feedback(page)).toHaveText(hint);
      await expect(page.locator('.laid')).toHaveCount(3); // every shape now shows its parts laid over each other
      // The fair one is the one whose laid bars all have the same length, and as many as asked for.
      const fair = await shapes.evaluateAll((all, into) => all.findIndex((b) => {
        const w = [...b.querySelectorAll('.laid i')].map((i) => Math.round(i.getBoundingClientRect().width));
        return w.length === into && w.every((x) => Math.abs(x - w[0]!) <= 1);
      }), level === 1 ? 2 : 4);
      expect(fair).toBeGreaterThan(0);
      await shapes.nth(fair).click();
      await expect(feedback(page)).toHaveText(`Woof! ${said}`);
      await expect(paws(page)).toHaveCount(1);
    }
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });
}

/** Opens a level until the question is the kind looked for. */
async function openUntil(page: Page, level: number, want: (q: { words: string; n: number; ans: number }) => boolean) {
  for (let i = 0; i < 80; i++) {
    await page.goto(`/#try=parts.${level}`);
    await page.reload();
    await expect(page.locator('.card.game')).toBeVisible();
    const q = await ofSet(page);
    if (want(q)) return q;
  }
  throw new Error('the question looked for never came');
}
const pic = (page: Page) => page.getByTestId('halfpic');
const played = (page: Page) => page.getByTestId('halfplay');
const lines = async (page: Page) => (await page.getByTestId('halflines').locator('li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
/** What the picture shows on each side: red fives and blue ones. */
const sides = (page: Page) => pic(page).locator('.hside').evaluateAll((all) => all.map((s) => [s.querySelectorAll('.five').length, s.querySelectorAll('.hones i').length]));

test('half of 14, step by step: she parts the ten, shares the ones, gives the two small halves, then the whole', async ({ page }) => {
  const errors = watch(page);
  const q = await openUntil(page, 2, (x) => x.n >= 12 && x.n <= 18);
  const o = q.n - 10, k = o / 2, steps = page.getByTestId('halfsteps'), sub = page.getByTestId('stepsub');
  // The number stands as a red ten, as two fives, and blue ones. No pairs, no counters.
  await expect(steps).toHaveAttribute('data-step', '0');
  await expect(pic(page)).toHaveAttribute('data-tens', 'whole');
  await expect(pic(page).locator('.hmid .tenpair .five')).toHaveCount(2);
  await expect(pic(page).locator('.hmid .five i')).toHaveCount(10);
  await expect(pic(page).locator('.hmid .hones i')).toHaveCount(o);
  await expect(page.locator('.setshare, .frame')).toHaveCount(0);
  expect(await pic(page).locator('.five i').first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(229, 72, 77)'); // the ten is red
  expect(await pic(page).locator('.hones i').first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(43, 109, 232)'); // the ones are blue
  expect(await sides(page)).toEqual([[0, 0], [0, 0]]);
  expect(await lines(page)).toEqual([]);
  // A sentence says what to do, and the thing to tap is marked: the line between the two fives of the ten.
  await expect(sub).toHaveText('Tap the line to cut the ten in half.');
  await expect(pic(page).getByTestId('half-cut')).toBeVisible();
  await expect(page.locator('.choice')).toHaveCount(0);
  // 1. She parts the ten: one five to each side.
  await pic(page).getByTestId('half-tens').click();
  await expect(steps).toHaveAttribute('data-step', '1');
  expect(await sides(page)).toEqual([[1, 0], [1, 0]]);
  await expect(sub).toHaveText('Now share the ones. Tap the blue ones.');
  // 2. She shares the ones: half to each side.
  await pic(page).getByTestId('half-ones').click();
  await expect(steps).toHaveAttribute('data-step', '2');
  expect(await sides(page)).toEqual([[1, k], [1, k]]); // each half is five and some more
  // 3. The two small halves. Nothing on the screen says an answer as a digit before she has given it.
  await expect(sub).toHaveText('What is half of 10?');
  expect(await lines(page)).toEqual(['Half of 10 is ?']);
  await wrongChoice(page, 5).click();
  await expect(feedback(page)).toHaveText('A ten is two fives. Half of ten is one five.');
  await choice(page, 5).click();
  await expect(steps).toHaveAttribute('data-step', '3');
  await expect(sub).toHaveText(`What is half of ${o}?`);
  expect(await lines(page)).toEqual(['Half of 10 is 5.', `Half of ${o} is ?`]);
  await wrongChoice(page, k).click();
  await expect(feedback(page)).toHaveText('Look at one side. See how many blue ones it has.');
  await choice(page, k).click();
  // 4. The whole.
  await expect(steps).toHaveAttribute('data-step', '4');
  await expect(sub).toHaveText(`Now put them together. What is half of ${q.n}?`);
  expect(await lines(page)).toEqual(['Half of 10 is 5.', `Half of ${o} is ${k}.`, `5 and ${k} make ?`]);
  await expect(page.getByTestId('prompt')).toHaveText(`Half of ${q.n} = ?`);
  await page.waitForTimeout(1400); // three quick wrong taps in a row would be taken for guessing
  await wrongChoice(page, q.ans).click();
  await expect(feedback(page)).toHaveText('Put the five and the ones of one side together.');
  expect(await lines(page)).toEqual(['Half of 10 is 5.', `Half of ${o} is ${k}.`, `5 and ${k} make ?`]);
  await choice(page, q.ans).click();
  await expect(feedback(page)).toHaveText(`Woof! Half of 10 is 5, half of ${o} is ${k}. 5 and ${k} make ${q.ans}.`);
  expect(await lines(page)).toEqual(['Half of 10 is 5.', `Half of ${o} is ${k}.`, `5 and ${k} make ${q.ans}.`]);
  await expect(paws(page)).toHaveCount(1); // the misses cost the bone, not the question
  await fitsTheScreen(page);
  expect(errors).toEqual([]);
});

test('the big buttons under the picture do the same as tapping the ten and the ones', async ({ page }) => {
  const q = await openUntil(page, 2, (x) => x.n >= 12 && x.n <= 18);
  await page.getByRole('button', { name: 'Cut the ten in two' }).click();
  await page.getByRole('button', { name: `Share the ${q.n - 10} ones` }).click();
  await expect(page.getByTestId('halfsteps')).toHaveAttribute('data-step', '2');
  for (const b of await page.locator('.choice').all()) { const r = (await b.boundingBox())!; expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(72); }
});

test('half of a number under ten, of ten and of twenty: only the ones are shared, or only the tens are parted', async ({ page }) => {
  const errors = watch(page);
  for (const want of ['ones', 'ten', 'twenty'] as const) {
    const q = await openUntil(page, 2, (x) => (want === 'ones' ? x.n < 10 : want === 'ten' ? x.n === 10 : x.n === 20));
    const T = Math.floor(q.n / 10), o = q.n % 10;
    await expect(page.getByTestId('halfsteps')).toHaveCount(0);
    await expect(pic(page)).toHaveAttribute('data-tens', 'whole');
    await expect(pic(page).locator('.hmid .five')).toHaveCount(T * 2);
    await expect(pic(page).locator('.hmid .hones i')).toHaveCount(o);
    expect(await lines(page)).toEqual([]);
    // A miss: the picture plays by itself. The number is parted to its two sides, with the sentence that still asks.
    await wrongChoice(page, q.ans).click();
    await expect(feedback(page)).toHaveText('Share them into two equal groups.');
    await expect(played(page)).toHaveAttribute('data-at', '1', { timeout: 15_000 });
    expect(await sides(page)).toEqual([[T, o / 2], [T, o / 2]]);
    expect(await lines(page)).toEqual([`Half of ${T ? T * 10 : o} is ?`]);
    await expect(page.getByRole('button', { name: 'Show me again' })).toBeVisible({ timeout: 15_000 });
    await choice(page, q.ans).click();
    await expect(feedback(page)).toHaveText(`Woof! Half of ${q.n} is ${q.ans}.`);
    // It has played in this question already: the answer is written into its sentence, and it does not play again.
    expect(await lines(page)).toEqual([`Half of ${T ? T * 10 : o} is ${q.ans}.`]);
    await fitsTheScreen(page);
  }
  expect(errors).toEqual([]);
});

test('a quarter of a set: a miss shares the counters into 4 groups', async ({ page }) => {
  const errors = watch(page);
  await openGame(page, 'parts', 5);
  const q = await ofSet(page);
  const set = page.getByTestId('set');
  await expect(set.locator('i')).toHaveCount(q.n);
  await expect(set).not.toHaveClass(/shared/);
  await wrongChoice(page, q.ans).click();
  await expect(feedback(page)).toContainText('Share them into four equal groups.');
  await expect(set).toHaveAttribute('aria-label', `${q.n} counters shared into 4 groups of ${q.n / 4}`);
  await expect(set.locator('.sgroup.take i')).toHaveCount(q.ans); // the groups that are the answer are marked
  await choice(page, q.ans).click();
  await expect(feedback(page)).toHaveText(`Woof! ${q.words} ${q.n} is ${q.ans}.`);
  await fitsTheScreen(page);
  expect(errors).toEqual([]);
});

for (const level of [3, 7]) {
  test(`${level === 3 ? 'half' : 'quarters'} of a number in her head: typed; the picture after a miss`, async ({ page }) => {
    await openGame(page, 'parts', level);
    const q = await ofSet(page);
    await expect(page.getByTestId('set')).toHaveCount(0);
    await expect(pic(page)).toHaveCount(0);
    await type(page, q.ans + 1);
    await expect(feedback(page)).toContainText('Share them into');
    if (q.words === 'Half of') {
      // Half of a number is always shown in tens and ones, parted to two sides, and the last little sum still asks.
      const T = Math.floor(q.n / 10), o = q.n % 10;
      await expect(page.getByRole('button', { name: 'Show me again' })).toBeVisible({ timeout: 30_000 }); // it has played to its end
      expect(await sides(page)).toEqual([[T, o / 2], [T, o / 2]]);
      expect((await lines(page)).pop()).toMatch(/ \?$/);
      await expect(page.getByTestId('set')).toHaveCount(0);
    } else await expect(page.getByTestId('set')).toHaveClass(/shared/);
    await type(page, q.ans);
    await expect(feedback(page)).toHaveText(`Woof! ${q.words} ${q.n} is ${q.ans}.`);
  });
}

test('the bar from 0 to 1: tap a quarter, a half or three quarters; say how much is yellow', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watch(page);
  await openGame(page, 'parts', 6);
  await expect(page.getByTestId('title')).toHaveText('Quarters');
  const seen = new Set<string>();
  const Q: Record<string, number> = { 'a quarter': 1, 'one half': 2, 'three quarters': 3 };
  for (let round = 0; round < 4 && seen.size < 2; round++) {
    for (let i = 0; i < 6; i++) {
      const t = await page.getByTestId('prompt').innerText();
      const bar = page.getByTestId('bar');
      await expect(bar.locator('.fcells i')).toHaveCount(4);
      if (t.startsWith('Tap ')) {
        const k = Q[t.slice(4)]!;
        if (!seen.has('bar')) {
          await bar.locator('.fpoint').nth(k === 1 ? 1 : 0).click(); // a wrong cut
          await expect(feedback(page)).toHaveText('The bar is cut into four equal parts. Count the parts from the start.');
          await expect(bar.locator('.fpoint').nth(1)).toHaveText('½'); // the cuts are now named
          const box = (await bar.locator('.fpoint').first().boundingBox())!;
          expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(72);
        }
        await bar.locator('.fpoint').nth(k - 1).click();
        await expect(feedback(page)).toHaveText(`Woof! That is ${t.slice(4)}.`);
        seen.add('bar');
      } else {
        expect(t).toBe('How much is yellow?');
        const k = await bar.locator('.fcells i.on').count();
        const word = Object.keys(Q).find((w) => Q[w] === k)!;
        if (!seen.has('shade')) {
          await page.locator('.wordbtn').filter({ hasNotText: word }).first().click();
          await expect(feedback(page)).toHaveText('The bar is cut into four equal parts. Count the yellow parts.');
        }
        await page.getByRole('button', { name: word, exact: true }).click();
        await expect(feedback(page)).toHaveText(k === 2 ? 'Woof! Two quarters are the same as one half.' : `Woof! That is ${word}.`);
        seen.add('shade');
      }
      await fitsTheScreen(page);
      await next(page);
    }
    await page.getByRole('button', { name: 'Play again' }).click();
  }
  expect([...seen].sort()).toEqual(['bar', 'shade']);
  expect(errors).toEqual([]);
});

test('the example of 24 November, half of 16: "Show a picture" plays by itself, one move and one sentence at a time, and no sentence is cut off', async ({ page }) => {
  await hear(page);
  await page.goto('/#try=s1-half.3@2');
  await expect(page.getByTestId('prompt')).toHaveText('Half of 16 = ?');
  await voiceQuiet(page);
  await page.getByRole('button', { name: 'Show a picture' }).click();
  // Move by move, each with its sentence under the picture; the next move waits for the sentence to end.
  await expect(played(page)).toHaveAttribute('data-at', '1', { timeout: 15_000 });
  expect(await lines(page)).toEqual(['Half of 10 is 5.']);
  expect(await sides(page)).toEqual([[1, 0], [1, 0]]);
  await expect(played(page)).toHaveAttribute('data-at', '2', { timeout: 15_000 });
  expect(await lines(page)).toEqual(['Half of 10 is 5.', 'Half of 6 is 3.']);
  expect(await sides(page)).toEqual([[1, 3], [1, 3]]);
  await expect(played(page)).toHaveAttribute('data-at', '3', { timeout: 15_000 });
  // She has not answered yet: the last sentence asks, and the answer is nowhere as a digit.
  expect(await lines(page)).toEqual(['Half of 10 is 5.', 'Half of 6 is 3.', '5 and 3 make ?']);
  const again = page.getByRole('button', { name: 'Show me again' });
  await expect(again).toBeVisible({ timeout: 15_000 });
  // "Show me again" replays it from the start.
  await again.click();
  await expect(played(page)).toHaveAttribute('data-at', '0');
  await expect(again).toBeVisible({ timeout: 40_000 });
  await voiceQuiet(page);
  for (const d of '8') await page.getByTestId('numpad').getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: 'That is my answer' }).click();
  await expect(page.getByTestId('halflines').locator('li').last()).toHaveText('5 and 3 make 8.');
  await voiceQuiet(page);
  expect(await cutOff(page)).toBe(0);
});

test('half of 16 answered right at once: the same picture plays once, with the answer in its last sentence', async ({ page }) => {
  await page.goto('/#try=s1-half.3@2');
  for (const d of '8') await page.getByTestId('numpad').getByRole('button', { name: d, exact: true }).click();
  await page.getByRole('button', { name: 'That is my answer' }).click();
  await expect(played(page)).toHaveAttribute('data-at', '3', { timeout: 30_000 });
  expect(await lines(page)).toEqual(['Half of 10 is 5.', 'Half of 6 is 3.', '5 and 3 make 8.']);
});
