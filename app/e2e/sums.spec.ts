import { expect, test, type Page } from '@playwright/test';
import { bones, choice, cutOff, feedback, fitsTheScreen, hear, next, openGame, oreo, paws, voiceQuiet, watch, wrongChoice } from './helpers';

interface Sum { a: number; b: number; op: '+' | '−' | 'more'; ans: number }

/** Reads the sum on screen, as a child who can read would. */
async function sum(page: Page): Promise<Sum> {
  const t = (await page.getByTestId('prompt').innerText()).replace(/\s+/g, ' ');
  let m: RegExpExecArray | null;
  if ((m = /^(\d+) ([+−]) (\d+) = \?$/.exec(t))) {
    const a = Number(m[1]), b = Number(m[3]);
    return { a, b, op: m[2] as '+' | '−', ans: m[2] === '+' ? a + b : a - b };
  }
  if ((m = /Oreo has (\d+) bones\. She (finds|eats) (\d+)/.exec(t))) {
    const a = Number(m[1]), b = Number(m[3]);
    return m[2] === 'finds' ? { a, b, op: '+', ans: a + b } : { a, b, op: '−', ans: a - b };
  }
  if (t === 'How many more?') {
    const rows = page.locator('.rows2');
    const a = Number(await rows.getAttribute('data-top')), b = Number(await rows.getAttribute('data-bottom'));
    return { a, b, op: 'more', ans: a - b };
  }
  throw new Error(`a question the test cannot read: ${t}`);
}
const type = async (page: Page, n: number) => {
  for (const d of String(n)) await page.getByTestId('numpad').getByRole('button', { name: d, exact: true }).click();
  await expect(page.getByTestId('typed')).toHaveText(String(n));
  await page.getByRole('button', { name: 'That is my answer' }).click();
};
/** Adding goes through ten from the bigger number, whichever comes first. */
const through = (s: Sum) => (s.op === '+' ? Math.max(s.a, s.b) < 10 && s.ans > 10 : s.op === '−' && s.a > 10 && s.ans < 10);
/** The picture a sum gets: tens and ones blocks, with its own picture where it goes through ten (packing a ten, or unpacking one). */
const pictureOf = (s: Sum) => (!through(s) ? '.stage .blocks' : s.op === '−' ? '[data-testid=thru]' : '[data-testid=addthru]');
const hintFor = (s: Sum) =>
  through(s) ? (s.op === '+' ? 'Fill the ten first. Then add the rest.' : 'Go down to ten first. Then take away the rest.')
  : s.op === '+' ? 'Count on from the blue ones. The yellow ones come next.'
  : 'The crossed-out ones are gone. Count the ones that are left.';

test.describe('Adding', () => {
  test('step 1, see it: blue ones and the yellow ones that are added', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 1);
    await expect(page.getByTestId('title')).toHaveText('Adding');
    const s = await sum(page);
    // Blue ones, and the ones that are added in yellow on top of them: tens and ones blocks, not a ten frame.
    const frame = page.locator('.stage .blocks');
    await expect(frame.locator('.cube:not(.sun)')).toHaveCount(s.a);
    await expect(frame.locator('.cube.sun')).toHaveCount(s.b);
    await expect(page.locator('.stage .frame')).toHaveCount(0);
    await wrongChoice(page, s.ans).click();
    await expect(feedback(page)).toHaveText('Count on from the blue ones. The yellow ones come next.');
    await expect(oreo(page)).toHaveAttribute('data-pose', 'not-yet');
    await choice(page, s.ans).click();
    await expect(feedback(page)).toHaveText(`Woof! ${s.a} + ${s.b} = ${s.ans}.`);
    await expect(paws(page)).toHaveCount(1);
    await next(page);
    const s2 = await sum(page);
    await choice(page, s2.ans).click();
    await expect(bones(page)).toHaveCount(1);
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });

  test('step 2, count on: the start is a numeral; a miss brings the blocks back', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 2);
    const s = await sum(page);
    expect(s.b).toBeLessThanOrEqual(3);
    await expect(page.getByTestId('counton')).toContainText(String(s.a));
    await expect(page.getByTestId('counton').getByRole('img')).toHaveAttribute('aria-label', `${s.b} more`);
    await expect(page.locator('.stage .blocks')).toHaveCount(0);
    await wrongChoice(page, s.ans).click();
    await expect(feedback(page)).toHaveText(`Start at ${s.a} and count on ${s.b}.`);
    await expect(page.locator('.stage .blocks .cube:not(.sun)')).toHaveCount(s.a);
    await choice(page, s.ans).click();
    await expect(feedback(page)).toHaveText(`Woof! ${s.a} + ${s.b} = ${s.ans}.`);
    expect(errors).toEqual([]);
  });

  test('step 3, in her head: typed on the number pad; the picture only if she asks or misses', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 3);
    const s = await sum(page);
    await expect(page.locator('.stage .blocks')).toHaveCount(0);
    await expect(page.locator('.choices')).toHaveCount(0);
    // The tick does nothing until something is typed, and a digit can be rubbed out.
    await expect(page.getByRole('button', { name: 'That is my answer' })).toBeDisabled();
    await page.getByTestId('numpad').getByRole('button', { name: '7', exact: true }).click();
    await page.getByRole('button', { name: 'Rub out' }).click();
    await expect(page.getByTestId('typed')).toHaveAttribute('aria-label', 'Nothing typed yet');
    await type(page, s.ans + 1);
    await expect(feedback(page)).toHaveText('Count on from the blue ones. The yellow ones come next.');
    await expect(page.locator('.stage .blocks .cube.sun')).toHaveCount(s.b);
    await expect(page.getByTestId('typed')).toHaveAttribute('aria-label', 'Nothing typed yet'); // cleared for another go
    await type(page, s.ans);
    await expect(feedback(page)).toHaveText(`Woof! ${s.a} + ${s.b} = ${s.ans}.`);
    await expect(page.getByTestId('numpad').getByRole('button', { name: '1', exact: true })).toBeDisabled();
    await next(page);
    // Asking for the picture is allowed, and costs nothing.
    const s2 = await sum(page);
    await page.getByRole('button', { name: 'Show a picture' }).click();
    await expect(page.locator('.stage .blocks')).toBeVisible();
    await type(page, s2.ans);
    await expect(paws(page)).toHaveCount(1); // the miss
    await expect(bones(page)).toHaveCount(1);
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });
});

test.describe('Taking away', () => {
  test('step 1, see it: the ones taken away are crossed out', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 4);
    await expect(page.getByTestId('title')).toHaveText('Taking away');
    const s = await sum(page);
    expect(s.op).toBe('−');
    await expect(page.locator('.stage .blocks')).toHaveAttribute('data-gone', String(s.b));
    await expect(page.locator('.stage .blocks .cube.gone')).toHaveCount(s.b);
    await expect(page.locator('.stage .blocks .cube:not(.gone)')).toHaveCount(s.ans);
    await wrongChoice(page, s.ans).click();
    await expect(feedback(page)).toHaveText('The crossed-out ones are gone. Count the ones that are left.');
    await choice(page, s.ans).click();
    await expect(feedback(page)).toHaveText(`Woof! ${s.a} − ${s.b} = ${s.ans}.`);
    expect(errors).toEqual([]);
  });

  test('step 2, the difference: two rows; a miss marks the ones with no partner', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 5);
    const s = await sum(page);
    expect(s.op).toBe('more');
    await expect(page.locator('.rows2 .lone')).toHaveCount(0);
    await wrongChoice(page, s.ans).click();
    await expect(feedback(page)).toHaveText('Match them up, one to one. Count the ones with no partner.');
    await expect(page.locator('.rows2 .lone')).toHaveCount(s.ans);
    await choice(page, s.ans).click();
    await expect(feedback(page)).toHaveText(`Woof! ${s.a} − ${s.b} = ${s.ans}. ${s.ans} ${s.ans === 1 ? 'has' : 'have'} no partner.`);
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });

  test('step 3, in her head, on the number pad', async ({ page }) => {
    await openGame(page, 'sums', 6);
    const s = await sum(page);
    await expect(page.locator('.stage .blocks')).toHaveCount(0);
    await type(page, s.ans + 2);
    await expect(feedback(page)).toHaveText('The crossed-out ones are gone. Count the ones that are left.');
    await expect(page.locator('.stage .blocks')).toHaveAttribute('data-gone', String(s.b));
    await type(page, s.ans);
    await expect(feedback(page)).toHaveText(`Woof! ${s.a} − ${s.b} = ${s.ans}.`);
  });
});

test.describe('Doubles', () => {
  test('step 1, see it: two equal sides come together, the fives into a ten', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 7);
    await expect(page.getByTestId('title')).toHaveText('Doubles');
    const s = await sum(page);
    expect(s.a).toBe(s.b);
    await expect(page.locator('.card.game .sub')).toHaveText(`Double ${s.a}`);
    // The halving picture run backwards: two equal sides, each a red five and some blue ones (or only ones below five).
    const pic = page.getByTestId('halfpic'), T = Math.floor(s.ans / 10), o = s.ans % 10;
    const sides = () => pic.locator('.hside').evaluateAll((all) => all.map((x) => [x.querySelectorAll('.five').length, x.querySelectorAll('.hones i').length]));
    const lines = async () => (await page.getByTestId('halflines').locator('li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    await expect(pic).toHaveAttribute('data-n', String(s.ans));
    expect(await sides()).toEqual([[T, o / 2], [T, o / 2]]);
    await expect(page.locator('.rows2')).toHaveCount(0);
    expect(await lines()).toEqual([]);
    await wrongChoice(page, s.ans).click();
    await expect(feedback(page)).toHaveText(s.a >= 5 ? 'Put the two fives together first. Then the ones.' : 'Both sides are the same. Put them together.');
    // They have come together in the middle: the fives stand as a ten. The last little sum still asks.
    expect(await sides()).toEqual([[0, 0], [0, 0]]);
    await expect(pic.locator('.hmid .five')).toHaveCount(T * 2);
    await expect(pic.locator('.hmid .hones i')).toHaveCount(o);
    expect((await lines()).pop()).toMatch(/ make \?$/);
    await choice(page, s.ans).click();
    expect((await lines()).pop()).toMatch(new RegExp(` make ${s.ans}\\.$`));
    await expect(feedback(page)).toHaveText(`Woof! Double ${s.a} is ${s.ans}. ${s.a} + ${s.a} = ${s.ans}.`);
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });

  test('step 2, in her head: a two-digit answer is typed', async ({ page }) => {
    await openGame(page, 'sums', 8);
    // Play on until a double that needs two digits comes.
    for (let i = 0; i < 6; i++) {
      const s = await sum(page);
      await expect(page.getByTestId('halfpic')).toHaveCount(0);
      if (i === 0) {
        await type(page, s.ans === 2 ? 3 : s.ans - 1);
        await expect(feedback(page)).toHaveText(s.a >= 5 ? 'Put the two fives together first. Then the ones.' : 'Both sides are the same. Put them together.');
        await expect(page.getByTestId('halfpic')).toBeVisible();
      }
      await type(page, s.ans);
      await expect(feedback(page)).toHaveText(`Woof! Double ${s.a} is ${s.ans}. ${s.a} + ${s.a} = ${s.ans}.`);
      await next(page);
    }
    await expect(page.getByTestId('end')).toBeVisible();
  });
});

test.describe('Sums to 20', () => {
  test('step 1: adding through ten step by step, from the bigger number: she fills the ten, says how many are left to add, puts them beside the ten, and answers', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 9);
    await expect(page.getByTestId('title')).toHaveText('Sums to 20');
    const s = await sum(page);
    expect(through(s)).toBe(true);
    const big = Math.max(s.a, s.b), small = Math.min(s.a, s.b), first = 10 - big, rest = small - first;
    const pic = page.getByTestId('addthru'), has = page.getByTestId('addthru-has'), sub = page.getByTestId('stepsub');
    const ten = page.getByTestId('addthru-ten'), ones = page.getByTestId('addthru-ones');
    // Tens and ones as they usually stand: the bigger number as ones in one tall column of ten places, its empty places outlined.
    await expect(page.locator('.stage .blocks')).toHaveCount(0);
    await expect(pic).toHaveAttribute('data-stage', '0');
    await expect(ten.locator('i')).toHaveCount(10);
    await expect(ten.locator('i.dark, i.light')).toHaveCount(big);
    await expect(ten.locator('i.place')).toHaveCount(first);
    await expect(ones.locator('i.dark, i.light')).toHaveCount(small);
    expect(await ten.evaluate((e) => getComputedStyle(e).flexDirection)).toBe('column-reverse');
    await expect(page.getByTestId('steplines')).toHaveText('');
    // 1. A sentence says what to do, the thing to tap is marked, and nothing can be answered yet.
    await expect(sub).toHaveText('First fill the ten. Tap the blue ones.');
    await expect(ones).toHaveClass(/tap/);
    await expect(page.locator('.choice')).toHaveCount(0);
    await ones.click();
    await expect(pic).toHaveAttribute('data-stage', '1');
    await expect(has).toHaveAttribute('data-tens', '1');
    await expect(ten.locator('i.red')).toHaveCount(10);
    // The calculation is written once: the bigger number and what fills the ten, joined, and what is still to add.
    await expect(page.getByTestId('steplines')).toHaveText(`${big} + ${first}+ ${rest}`);
    // 2. How many are still left to add? A miss says where to look.
    await expect(sub).toHaveText('How many are still left to add?');
    await wrongChoice(page, rest).click();
    await expect(feedback(page)).toHaveText('Count the blue ones beside the ten.');
    await choice(page, rest).click();
    // 3. She puts them beside the ten.
    await expect(sub).toHaveText('Now put them beside the ten. Tap the blue ones.');
    await page.getByRole('button', { name: /beside the ten$/ }).click();
    await expect(pic).toHaveAttribute('data-stage', '2');
    await expect(ones.locator('i.dark, i.light')).toHaveCount(rest);
    // Under it the same calculation made simpler: the 10 stands under the joined pair. One calculation, not two sums.
    await expect(page.getByTestId('steplines')).toHaveText(`${big} + ${first}+ ${rest}10+ ${rest}= ?`);
    const top = (await page.getByTestId('calc-top').boundingBox())!, under = (await page.getByTestId('calc-ten').boundingBox())!;
    expect(under.y).toBeGreaterThan(top.y + top.height - 2);
    expect(Math.abs(under.x + under.width / 2 - (top.x + top.width / 2))).toBeLessThan(3);
    // 4. The answer is nowhere as a digit until she gives it.
    await expect(page.getByTestId('addthru-num')).toHaveCount(0);
    expect(await pic.innerText()).not.toMatch(new RegExp(`\\b${s.ans}\\b`));
    await choice(page, s.ans).click();
    await expect(feedback(page)).toHaveText(`Woof! ${big} + ${first} = 10. 10 + ${rest} = ${s.ans}. So ${s.a} + ${s.b} = ${s.ans}.`);
    await expect(page.getByTestId('addthru-num')).toHaveText(String(s.ans));
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });

  test('the example of 24 November: the story of 4 + 9 starts from the 9, plays itself when the picture is asked for, and its keys stay on a 375 x 667 screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/#try=s1-calc20.4@282');
    await expect(page.getByTestId('prompt')).toContainText('Oreo has 4 bones. She finds 9 more.');
    await page.getByRole('button', { name: 'Show a picture' }).click();
    const pic = page.getByTestId('addthru');
    // Nine ones as five and four with one empty place, and the four beside them. Then it plays by itself.
    await expect(pic).toHaveAttribute('data-stage', '0');
    await expect(page.getByTestId('addthru-ten').locator('i.dark')).toHaveCount(5);
    await expect(page.getByTestId('addthru-ten').locator('i.light')).toHaveCount(4);
    await expect(page.getByTestId('addthru-ten').locator('i.place')).toHaveCount(1);
    await expect(page.getByTestId('addthru-ones').locator('i.dark')).toHaveCount(4);
    // It waits until Oreo has read the story to its end, then makes its first move.
    await expect(pic).toHaveAttribute('data-stage', '1', { timeout: 30_000 });
    await expect(page.getByTestId('steplines')).toHaveText('9 + 1+ 3');
    await expect(pic).toHaveAttribute('data-stage', '2', { timeout: 30_000 });
    await expect(page.getByTestId('steplines')).toHaveText('9 + 1+ 310+ 3= ?');
    await expect(page.getByTestId('addthru-ones').locator('i.dark')).toHaveCount(3);
    // Everything she needs is on the screen at once: the picture and every key of the number pad.
    const keys = await page.getByTestId('numpad').boundingBox();
    expect(keys!.y + keys!.height).toBeLessThanOrEqual(667);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await type(page, 13);
    await expect(page.getByTestId('addthru-num')).toHaveText('13');
    await expect(page.getByTestId('addthru-num').locator('.t')).toHaveText('1');
    await expect(page.getByTestId('addthru-num').locator('.o')).toHaveText('3');
  });

  /** What the picture of taking away through ten shows now. */
  const thru = (page: Page) => page.getByTestId('thru').evaluate((el) => {
    const q = (sel: string) => [...el.querySelectorAll(sel)];
    const d = (sel: string) => (el.querySelector(sel) as HTMLElement).dataset;
    return {
      stage: Number((el as HTMLElement).dataset.stage),
      // What she has: the red ten as one tall rod, blue ones still there (loose, or of the broken ten), places that are empty now.
      redTen: q('[data-testid=thru-ten].ten').length, ones: q('.has i.dark, .has i.light').length, went: q('.has i.went').length,
      tall: getComputedStyle(el.querySelector('[data-testid=thru-ten]')!).flexDirection === 'column-reverse',
      // Oreo's bowl: places in rows of five, and how many are full.
      places: Number(d('[data-testid=thru-bowl]').places), full: q('.obowl i.in').length, empty: q('.obowl i.place').length,
      bowlRow: q('.obowl i').filter((i) => Math.abs(i.getBoundingClientRect().top - q('.obowl i')[0]!.getBoundingClientRect().top) < 1).length,
      // The calculation, written once and made simpler under it: its rows, read across.
      lines: ['.join, .join + .more', '.joined, .joined + .more, .is'].map((row) => q(`[data-testid=steplines] :is(${row})`).map((c) => c.textContent!.replace(/\s+/g, ' ').trim()).join(' ')).filter(Boolean),
      // Two areas and nothing else: no number line.
      areas: [!!el.querySelector('.has'), !!el.querySelector('.obowl'), !el.querySelector('.tline')],
    };
  });
  /** A sum of the exercise with the numbers looked for. */
  async function openSum(page: Page, level: number, want: (s: Awaited<ReturnType<typeof sum>>) => boolean) {
    for (let i = 0; i < 300; i++) {
      await page.goto(`/#try=sums.${level}`);
      await page.reload();
      await expect(page.locator('.card.game')).toBeVisible();
      const s = await sum(page);
      if (want(s)) return s;
    }
    throw new Error('the sum looked for never came');
  }

  for (const [A, B] of [[15, 8], [12, 5]] as const) {
    test(`step 2: ${A} − ${B} step by step: what she has and Oreo’s bowl stay on the screen the whole way, and the two steps are one calculation`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors = watch(page);
      const s = await openSum(page, 10, (x) => x.a === A && x.b === B);
      const first = A - 10, rest = B - first, left = 10 - rest;
      await expect(page.getByTestId('title')).toHaveText('Sums to 20');
      // The start: a red ten as two fives and the blue ones; the bowl is empty, with a place for each one to take away, in fives; a marker at the number.
      expect(await thru(page)).toEqual({
        stage: 0, redTen: 1, tall: true, ones: first, went: 0, places: B, full: 0, empty: B, bowlRow: Math.min(5, B), lines: [], areas: [true, true, true],
      });
      await expect(page.getByTestId('stepsub')).toHaveText('First take away the ones. Tap the blue ones.');
      await expect(page.locator('.choice')).toHaveCount(0);
      await fitsTheScreen(page);

      // Move 1, on her tap: the ones go into the bowl and stay there. The ten remains. One hop back to ten.
      await page.getByTestId('thru-ones').click();
      expect(await thru(page)).toMatchObject({ stage: 1, redTen: 1, tall: true, ones: 0, places: B, full: first, empty: rest, lines: [`${A} − ${first} − ${rest}`], areas: [true, true, true] });
      await expect(page.getByTestId('stepsub')).toHaveText('How many more do you still have to take away?');
      // How many more? A miss points at the empty places in the bowl.
      await wrongChoice(page, rest).click();
      await expect(feedback(page)).toHaveText("Look at Oreo's bowl. See how many places are still empty.");
      await choice(page, rest).click();
      await expect(page.getByTestId('stepsub')).toHaveText('Now take the rest from the ten. Tap the red ten.');
      expect((await thru(page)).stage).toBe(1); // the ten breaks on her tap, not by itself

      // Move 2, on her tap: the ten breaks into ten ones in two fives; the rest goes into the bowl. A second hop.
      await page.getByTestId('thru-ten').click();
      await expect(page.getByTestId('thru')).toHaveAttribute('data-stage', '2');
      await page.waitForTimeout(800); // the ones have arrived in the bowl
      expect(await thru(page)).toEqual({
        stage: 2, redTen: 0, tall: true, ones: left, went: rest, places: B, full: B, empty: 0, bowlRow: Math.min(5, B),
        lines: [`${A} − ${first} − ${rest}`, `10 − ${rest} = ?`], areas: [true, true, true],
      });
      // What is left stands as five and some more: the first five dark, the rest light.
      expect(await page.locator('.has i.dark, .has i.light').evaluateAll((all) => all.map((i) => i.className))).toEqual(Array.from({ length: left }, (_, i) => (i < 5 ? 'dark' : 'light')));
      // The answer is not on the screen as a digit until she gives it.
      await expect(page.getByTestId('prompt')).toHaveText(`${A} − ${B} = ?`);
      await page.waitForTimeout(1400); // not three quick wrong taps in a row
      await wrongChoice(page, s.ans).click();
      await expect(feedback(page)).toHaveText('Look at what is left of the ten. How many are there?');
      expect((await thru(page)).lines).toEqual([`${A} − ${first} − ${rest}`, `10 − ${rest} = ?`]);
      await fitsTheScreen(page);
      await choice(page, s.ans).click();
      await expect(feedback(page)).toHaveText(`Woof! ${A} − ${first} = 10. 10 − ${rest} = ${s.ans}. So ${A} − ${B} = ${s.ans}.`);
      // Nothing has disappeared: what is left, all that was taken, both hops, both little sums.
      expect(await thru(page)).toMatchObject({ stage: 2, ones: left, full: B, lines: [`${A} − ${first} − ${rest}`, `10 − ${rest} = ${s.ans}`], areas: [true, true, true] });
      await expect(paws(page)).toHaveCount(1); // two misses on the way: a paw, not a bone
      // "Show me again" replays both moves from the start, and ends where it was.
      await expect(page.locator('.cheer .oreoanim[data-anim-state=playing]')).toHaveCount(0, { timeout: 5000 }); // her wag for the answer is over
      await page.getByRole('button', { name: 'Show me again' }).click();
      await expect(page.getByTestId('thru')).toHaveAttribute('data-stage', '0');
      for (const stage of ['1', '2']) {
        await expect(page.getByTestId('thru')).toHaveAttribute('data-stage', stage, { timeout: 4000 });
        expect(await page.locator('.cheer .oreoanim[data-anim-state=playing]').count()).toBe(0); // Oreo is still during the moves
      }
      expect(errors).toEqual([]);
    });
  }

  test('the next one, without a miss, by the big buttons under the picture: a bone', async ({ page }) => {
    await openGame(page, 'sums', 10);
    const s = await sum(page), first = s.a - 10, rest = s.b - first;
    await page.getByRole('button', { name: first === 1 ? 'Take away the one' : `Take away the ${first} ones` }).click();
    await choice(page, rest).click();
    await page.getByRole('button', { name: `Take ${rest} from the ten` }).click();
    await expect(page.getByTestId('thru')).toHaveAttribute('data-stage', '2');
    await choice(page, s.ans).click();
    await expect(bones(page)).toHaveCount(1);
  });

  for (const level of [11, 12]) {
    test(`${level === 11 ? 'in her head' : 'a story'}, taking away through ten: after a miss the picture plays by itself, a sentence for each move, no sentence cut off, and the answer keys stay on a 375 x 667 screen`, async ({ page }) => {
      test.setTimeout(120_000);
      await hear(page);
      await page.setViewportSize({ width: 375, height: 667 });
      const s = await openSum(page, level, (x) => x.op === '−' && through(x));
      const first = s.a - 10, rest = s.b - first, left = 10 - rest;
      await expect(page.getByTestId('thru')).toHaveCount(0);
      // She answers when Oreo has read the question, so whatever is cut off after this was cut by the game itself.
      await voiceQuiet(page);
      await type(page, s.ans === 9 ? 8 : s.ans + 1);
      await expect(feedback(page)).toHaveText('Go down to ten first. Then take away the rest.');
      await expect(page.locator('.stage .blocks')).toHaveCount(0);
      // It starts from the beginning, and waits until Oreo has finished what she was saying.
      expect(await thru(page)).toMatchObject({ stage: 0, redTen: 1, tall: true, ones: first, full: 0, lines: [], areas: [true, true, true] });
      const keys = async () => page.evaluate(() => ({
        y: window.scrollY,
        bottom: Math.max(...[...document.querySelectorAll('[data-testid=numpad] button')].map((b) => b.getBoundingClientRect().bottom)),
        small: [...document.querySelectorAll('.card.game button')].filter((b) => (b as HTMLElement).offsetParent && !b.classList.contains('back')).map((b) => b.getBoundingClientRect()).filter((r) => r.width < 72 || r.height < 72).length,
      }));
      // Then it plays by itself, one move at a time; she is never asked to tap.
      for (const stage of [1, 2]) {
        expect(await keys(), `before move ${stage}`).toMatchObject({ y: 0, small: 0 });
        expect((await keys()).bottom, `the answer keys are on the screen before move ${stage}`).toBeLessThanOrEqual(667);
        await expect(page.getByTestId('thru')).toHaveAttribute('data-stage', String(stage), { timeout: 30_000 });
      }
      expect(await thru(page)).toMatchObject({ stage: 2, ones: left, full: s.b, lines: [`${s.a} − ${first} − ${rest}`, `10 − ${rest} = ?`] });
      expect((await keys()).bottom).toBeLessThanOrEqual(667);
      expect((await keys()).y).toBe(0);
      await expect(page.getByRole('button', { name: 'Show me again' })).toBeVisible({ timeout: 30_000 });
      await voiceQuiet(page);
      expect(await cutOff(page)).toBe(0); // no move cut a sentence off
      await type(page, s.ans);
      await expect(feedback(page)).toContainText('Woof!');
      expect((await thru(page)).lines).toEqual([`${s.a} − ${first} − ${rest}`, `10 − ${rest} = ${s.ans}`]);
    });
  }

  test('the step-by-step exercise fits a 375 x 667 screen at every move, with its answer buttons', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openGame(page, 'sums', 10);
    const s = await sum(page), first = s.a - 10, rest = s.b - first;
    const fits = async (what: string) => {
      const m = await page.evaluate(() => ({ y: window.scrollY, bottom: Math.max(...[...document.querySelectorAll('.card.game .answers button, .card.game .choice')].map((b) => b.getBoundingClientRect().bottom)) }));
      expect(m.y, what).toBe(0);
      expect(m.bottom, what).toBeLessThanOrEqual(667);
    };
    await fits('at the start');
    await page.getByTestId('thru-ones').click();
    await fits('how many more');
    await choice(page, rest).click();
    await fits('before the ten breaks');
    await page.getByTestId('thru-ten').click();
    await expect(page.getByTestId('thru')).toHaveAttribute('data-stage', '2');
    await fits('the last question');
    void first;
  });

  test('step 2, in her head: a whole round on the number pad, each miss told what fits that sum', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 11);
    for (let i = 0; i < 6; i++) {
      const s = await sum(page);
      await expect(page.locator('.stage .blocks, [data-testid=thru], [data-testid=addthru]')).toHaveCount(0);
      if (i % 2 === 0) {
        await type(page, s.ans === 20 ? 19 : s.ans + 1);
        await expect(feedback(page)).toHaveText(hintFor(s));
        // The picture comes back: tens and ones, with its own moves where the sum goes through ten.
        await expect(page.locator(pictureOf(s))).toBeVisible();
      }
      await type(page, s.ans);
      await expect(feedback(page)).toContainText('Woof!');
      await expect(page.getByTestId('prompt')).toContainText(String(s.ans));
      await next(page);
    }
    await expect(page.getByTestId('end')).toContainText('Oreo got 3 bones.');
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });

  test('step 3, use it: a story, answered on the number pad, with the number sentence at the end', async ({ page }) => {
    const errors = watch(page);
    await openGame(page, 'sums', 12);
    const s = await sum(page);
    await expect(page.getByTestId('prompt')).toContainText(s.op === '+' ? 'How many bones does she have now?' : 'How many bones are left?');
    await type(page, s.ans === 20 ? 19 : s.ans + 1);
    await expect(feedback(page)).toHaveText(hintFor(s));
    // The picture comes back: tens and ones, with its own moves where the sum goes through ten.
    await expect(page.locator(pictureOf(s))).toBeVisible();
    await type(page, s.ans);
    await expect(page.getByTestId('equation')).toHaveText(`${s.a} ${s.op} ${s.b} = ${s.ans}`);
    await fitsTheScreen(page);
    expect(errors).toEqual([]);
  });
});
