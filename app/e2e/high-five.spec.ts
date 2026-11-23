import { expect, test, type Page } from '@playwright/test';
import { answerRight, backHome, collect, day, mastered, openPath, openThings, openTogether, playToday, saved, seed, pastDemo } from './helpers';

/** Fails the test on any console error: a sentence without a recording is reported there too. */
function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** How many are shown, read from the picture's own description, as a screen reader would. */
async function shown(page: Page): Promise<number> {
  await pastDemo(page);
  const label = await page.locator('.fiverow [role=img]').last().getAttribute('aria-label');
  const m = /(\d+) (?:fingers|ones?|counters)/.exec(label ?? '');
  if (!m) throw new Error(`cannot read the picture: ${label}`);
  return Number(m[1]);
}
const choice = (page: Page, n: number) => page.locator('.choice').filter({ hasText: new RegExp(`^${n}$`) });
const explains = (n: number) =>
  n < 5 ? `${n}. You just saw it!` : n === 5 ? '5. One whole hand!' : n === 10 ? '5 and 5 make 10. Two whole hands!' : `5 and ${n - 5} make ${n}.`;

/** Answers the question on screen; with `missFirst`, taps a wrong number first. Returns the number shown. */
async function answer(page: Page, missFirst = false): Promise<number> {
  const n = await shown(page);
  if (missFirst) {
    const wrong = page.locator('.choice').filter({ hasNotText: new RegExp(`^${n}$`) }).first();
    await wrong.click();
    await expect(wrong).toBeDisabled();
  }
  await choice(page, n).click();
  await expect(page.getByTestId('feedback')).toHaveText(`Woof! ${explains(n)}`);
  return n;
}
/** What a wrong answer is told: the five first, then the rest. It depends on the picture and on whether there is a full five. */
const hint = (n: number, picture: string) =>
  picture !== 'frame' ? 'First see the five. Then see how many more.'
  : n > 5 ? 'The top row is 5. How many more are there?'
  : n === 5 ? 'A full row is five.' : 'A full row is five. See how many places are empty.';
const next = (page: Page) => page.getByRole('button', { name: /^(Next|Finish)$/ }).click();
const game = (page: Page) => page.locator('.card.game');
const tryLevel = async (page: Page, l: number) => {
  await page.goto(`/#try=five.${l}`);
  await expect(game(page)).toBeVisible();
};

test('a grown-up adds a child: a nickname, a picture and the stage, and nothing else', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'For a grown-up: who is going to play?' })).toBeVisible();
  const start = page.getByRole('button', { name: 'Start' });
  await expect(start).toBeDisabled();
  await expect(page.locator('input')).toHaveCount(1); // the nickname is the only thing anyone types
  await page.getByLabel('A nickname').fill('  Amani <b>! ');
  await page.getByRole('button', { name: 'owl' }).click();
  await expect(page.getByRole('button', { name: 'Stage 2' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await start.click();
  // First the offer of a short check; a grown-up may skip it.
  await expect(page.getByTestId('startcheck')).toContainText('questions for Amani b.');
  await page.getByRole('button', { name: /skip/ }).click();
  await expect(page.locator('.whoami')).toHaveText('Amani b');
  await expect(page.locator('.whoami img')).toHaveAttribute('alt', 'owl');
  await page.reload();
  await expect(page.locator('.whoami')).toHaveText('Amani b');
  // What is on the device: the profile and nothing about the grown-up or the device.
  const keys = await page.evaluate(() => Object.keys(localStorage).sort());
  expect(keys.filter((k) => k.startsWith('tens-and-ones.')).length).toBe(3);
});

test("today's games for a new child: two rounds of See how many, a step up, bones, and it is all kept", async ({ page }) => {
  const errors = watch(page);
  await seed(page);
  await page.goto('/');
  await expect(page.getByTestId('today-text')).toHaveText('Two rounds of Count to 20. About ten minutes.');
  await expect(page.locator('.bigpup')).toHaveAttribute('data-pose', 'hello');
  // Until today's games are done there is one thing to do. The strip shows where she is on the path; playing together is not offered yet.
  await expect(page.getByTestId('home-path')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play together' })).toHaveCount(0);
  await expect(page.getByTestId('machine')).toHaveCount(0);
  await page.getByRole('button', { name: 'Play today’s games' }).click();
  // Two lessons are open, so she chooses which one today. Both are things the app wants.
  const card = page.getByTestId('choice');
  await expect(card).toHaveAttribute('data-choice', 'stone');
  await expect(page.getByTestId('prompt')).toHaveText('Which one would you like first? You will do both.');
  await expect(card.locator('.choosecard')).toHaveCount(2);
  await card.locator('[data-lesson=s1-see]').click();

  // Round 1, step 1: Oreo has shown how to look; the ten frame is seen for a moment. All right first time.
  await expect(page.getByTestId('title')).toHaveText('See how many');
  await expect(game(page)).toHaveAttribute('data-step', '0');
  // Before her first question Oreo shows how to look. She only watches: nothing can be tapped but "Now you", at the end.
  await expect(page.getByTestId('prompt')).toHaveText('Watch Oreo first');
  const demo = page.getByTestId('fivedemo'), frame = demo.locator('.frame');
  await expect(page.locator('.choice')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Now you' })).toBeDisabled();
  for (const [example, n] of [[0, 6], [1, 8]] as const) {
    // An empty frame; then the whole top row at once, lit as one block: a full row is five.
    await expect(demo).toHaveAttribute('data-example', String(example), { timeout: 10_000 });
    await expect(demo).toHaveAttribute('data-n', '5', { timeout: 10_000 });
    await expect(frame.locator('.dot')).toHaveCount(5);
    await expect(frame).toHaveAttribute('data-lit', 'true');
    await expect(page.getByTestId('feedback')).toHaveText('A full row is five.');
    // Then the rest underneath, and the two parts and the whole are said.
    await expect(demo).toHaveAttribute('data-n', String(n), { timeout: 10_000 });
    await expect(frame.locator('.dot')).toHaveCount(n);
    await expect(page.getByTestId('feedback')).toHaveText(`5 and ${n - 5} make ${n}.`);
  }
  await expect(page.getByRole('button', { name: 'Now you' })).toBeEnabled({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Now you' }).click();
  await expect(page.getByTestId('prompt')).toHaveText('How many?');
  await expect(page.getByTestId('fivedemo')).toHaveCount(0); // once
  for (let i = 0; i < 6; i++) {
    await pastDemo(page);
    await expect(page.locator('.fiverow .frame')).toBeVisible();
    await expect(page.locator('.fiverow .hands')).toHaveCount(0); // the fingers come back with the answer
    await expect(page.locator('.fiverow .blocks')).toHaveCount(0); // a number to ten stands on a ten frame
    await expect(page.locator('.choice')).toHaveCount(4);
    await answer(page);
    await expect(page.locator('.cheer .pup[data-pose=happy]')).toBeVisible();
    await expect(page.locator('.dots .star')).toHaveCount(i + 1);
    await next(page);
  }
  const end = page.getByTestId('end');
  await expect(end).toContainText('Brilliant!');
  // Every one right first time: she jumps over the middle step.
  await expect(end).toContainText('Oreo got 6 bones. Every one right first time! You jump ahead a step. Ready for the next one?');
  // Leaving now keeps the round that is finished.
  expect((await saved(page)).child.lessons['s1-see'].step).toBe(2);
  // The stone is shown changing: two steps filled in. The line says what brings Oreo her first treasure.
  await expect(end.getByTestId('endstone')).toHaveAttribute('data-lesson', 's1-see');
  await expect(end.getByTestId('endstone')).toHaveAttribute('data-before', '0');
  await expect(end.getByTestId('endstone')).toHaveAttribute('data-after', '2');
  await expect(end.getByTestId('endstone').locator('.pips i.on.new')).toHaveCount(2);
  await expect(end.getByTestId('endgoal')).toHaveText('Finish today’s games and Oreo gets a treasure.');
  await end.getByRole('button', { name: 'Keep going' }).click();
  // Nothing is handed over in the middle of today's games.
  expect(await collect(page)).toEqual([]);

  // Round 2, the last step: five and some more in different pictures, seen for a moment. One miss, so five bones and a paw: passed.
  await expect(game(page)).toHaveAttribute('data-step', '2');
  for (let i = 0; i < 6; i++) {
    await expect(page.locator('.fiverow .frame, .fiverow .hands, .fiverow .onesrow').first()).toBeVisible();
    await answer(page, i === 2);
    await next(page);
  }
  await expect(page.locator('.dots .done')).toHaveCount(1);
  await expect(end).toContainText('All done for today!');
  await expect(end).toContainText('Oreo got 5 bones. You did the last step! Do it once more on another day, and this lesson is yours. Time to stop. See you tomorrow!');
  await end.getByRole('button', { name: 'Back to the start' }).click();
  // Today's games finished for the first time: the welcome treasure, and nothing else on the same day.
  expect(await collect(page)).toEqual(['treasure welcome']);

  // Home: today is done, 11 bones packed as a box of ten and one loose, the lesson rests until another day, and free play is open.
  const home = async () => {
    await expect(page.getByTestId('today-text')).toHaveText('Today’s games are done. Well done! See you tomorrow.');
    await expect(page.getByTestId('store')).toHaveAttribute('aria-label', '11 bones');
    await expect(page.locator('.bigpup')).toHaveAttribute('data-pose', 'sleeping');
    await openThings(page);
    await expect(page.locator('.storecap')).toHaveText('1 box of ten and 1 bone. That is 11 bones!');
    await backHome(page);
    await openPath(page);
    await expect(page.locator('[data-lesson=s1-see]')).toContainText('Last step done today. Once more on another day.');
    await expect(page.locator('[data-lesson=s1-see]')).toBeEnabled();
    // The path has not moved past the other lesson she could have chosen: it is the next stone, and all further on is locked.
    await expect(page.locator('[data-lesson=s1-count]')).toContainText('Next. Step 1 of 3.');
    await expect(page.locator('[data-lesson=s1-count]')).toBeDisabled(); // not for free play: it is still ahead of her
    await expect(page.locator('[data-lesson=s1-ten]')).toHaveAttribute('data-status', 'locked');
    await expect(page.locator('[data-lesson=s2-place]')).toContainText('Further along the path.');
    await expect(page.locator('[data-status=open]')).toHaveCount(1);
    await expect(page.locator('[data-status=coming]')).toHaveCount(0); // every lesson is built
    await backHome(page);
    await openTogether(page);
    await expect(page.getByTestId('machine')).toBeVisible();
    await backHome(page);
  };
  await home();
  await page.reload();
  await home();
  expect((await saved(page)).attempts).toHaveLength(12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('the last step passed today, and again on another day: the lesson is mastered, and its stone gets a paw', async ({ page }) => {
  // She has five paws: two steps of "Count to 20" and all three of "See how many", passed yesterday. Mastering it is the sixth.
  await seed(page, { doneOn: day(-1), lessons: { 's1-count': { step: 2, rating: 1, answers: 12 }, 's1-see': { step: 2, passedOn: [day(-1)], rating: 2, answers: 18 } }, soundOff: true });
  await page.goto('/');
  const before = (await saved(page)).rewards.treasures;
  expect(Object.keys(before).sort()).toEqual(['welcome']);
  await playToday(page, 's1-see');
  await expect(game(page)).toHaveAttribute('data-step', '2');
  for (let i = 0; i < 6; i++) {
    await answer(page);
    await next(page);
  }
  const end = page.getByTestId('end');
  await expect(end).toContainText('You know this now! Oreo is proud of you.');
  const s = await saved(page);
  expect(s.child.lessons['s1-see'].mastered).toBe(day());
  // The stone is shown changing: the paw of a lesson mastered, and Oreo jumps.
  await expect(end.getByTestId('endstone')).toHaveAttribute('data-mastered', 'true');
  await expect(end.getByTestId('endstone').locator('.ic.paw')).toHaveCount(1);
  await expect(end.locator('.oreoanim')).toHaveAttribute('data-anim', 'hop-celebrating');
  // The sixth paw earns Oreo a treasure: the row of paws is full, and it comes when today's games are finished.
  await expect(end.getByTestId('endgoal')).toHaveText(/Finish today’s games and Oreo gets a treasure\.|Oreo has something for you!/);
  if ((await end.getByRole('button', { name: 'Keep going' }).count()) > 0) {
    await expect(end.getByTestId('pawrow')).toHaveAttribute('data-done', '6');
    await expect(end.getByTestId('pawrow')).toHaveAttribute('data-of', '6');
    await end.getByRole('button', { name: 'Keep going' }).click();
    await expect(page.getByTestId('reward')).toHaveCount(0); // not in the middle of today's games
    for (let round = 0; round < 4 && !(await page.getByTestId('reward').count()); round++) {
      if (await page.getByTestId('choice').count()) await page.getByTestId('choice').locator('[data-lesson]').first().click();
      const n = await page.locator('.dots > span').count();
      for (let i = 0; i < n; i++) await answerRight(page);
      await page.getByTestId('end').getByRole('button', { name: /Keep going|Back to the start/ }).click();
      await page.locator('.card.game, [data-testid=choice], [data-testid=reward]').first().waitFor();
    }
  } else await end.getByRole('button', { name: 'Back to the start' }).click();

  // She picks one of two; both are real, and the pick is honoured.
  const reward = page.getByTestId('reward');
  await expect(reward).toHaveAttribute('data-reward', 'treasure');
  await expect(reward).toHaveAttribute('data-slot', 't1');
  await expect(reward.getByTestId('prompt')).toHaveText('Oreo gets a treasure. Which one shall she have?');
  await expect(reward.locator('.treasurecard')).toHaveCount(2);
  await expect(reward.getByRole('button', { name: 'Next' })).toHaveCount(0); // no way past without choosing
  const box = (await reward.locator('.treasurecard').first().boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(72);
  // The two on offer are kinds she does not have yet; she takes the second.
  const offered = await reward.locator('.treasurecard').evaluateAll((all) => all.map((e) => e.getAttribute('data-treasure')!));
  expect(offered.filter((t) => Object.values(before).includes(t))).toEqual([]);
  const name = await reward.locator('.treasurecard').nth(1).getAttribute('aria-label');
  await reward.locator('.treasurecard').nth(1).click();
  await expect(reward.getByTestId('prompt')).toHaveText('Oreo loves it. Thank you!');
  await expect(reward.getByAltText(`Oreo with ${name}`)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await reward.getByRole('button', { name: 'Next' }).click();
  // Today's games are done: home.
  await expect(reward).toHaveCount(0);
  await expect(page.getByTestId('today-text')).toBeVisible();
  expect((await saved(page)).rewards.treasures).toEqual({ ...before, t1: offered[1] });
  expect((await saved(page)).rewards.lastOn).toBe(day());
  // The treasure is among Oreo's things, and the stone has its paw.
  await openThings(page);
  await expect(page.getByTestId('things-treasures').locator(`[data-treasure=${offered[1]}]`)).toHaveAttribute('data-count', '1');
  await backHome(page);
  await openPath(page);
  await expect(page.locator('.stone[data-lesson=s1-see] .mark .ic.paw')).toHaveCount(1);
});

test('leaving a round early counts for nothing', async ({ page }) => {
  await seed(page, { soundOff: true });
  await page.goto('/');
  await playToday(page, 's1-see');
  for (let i = 0; i < 4; i++) {
    await answer(page);
    await next(page);
  }
  await page.getByRole('button', { name: '← Home' }).click();
  await expect(page.getByTestId('store')).toHaveAttribute('aria-label', '0 bones');
  const s = await saved(page);
  expect(s.child.lessons).toEqual({});
  expect(s.attempts).toEqual([]);
});

test('a weak round moves down a step, and the picture is back', async ({ page }) => {
  await seed(page, { lessons: { 's1-see': { step: 1, rating: 0.5, answers: 6 } }, soundOff: true });
  await page.goto('/');
  await playToday(page, 's1-see');
  await expect(game(page)).toHaveAttribute('data-step', '1');
  for (let i = 0; i < 6; i++) {
    await answer(page, i < 4); // two bones, four paws
    await next(page);
  }
  const end = page.getByTestId('end');
  await expect(end).toContainText('Good trying!');
  await expect(end.locator('.pup')).toHaveAttribute('data-pose', 'proud');
  await expect(end).toContainText('Oreo got 2 bones. That was hard. Next time the picture will help you.');
  await end.getByRole('button', { name: 'Keep going' }).click();
  await expect(game(page)).toHaveAttribute('data-step', '0');
  await expect(page.locator('.dots .star, .dots .done')).toHaveCount(0);
});

test('free play after today’s games: a lesson at her step, and it changes neither the step nor the day', async ({ page }) => {
  // Free play is for a lesson she has passed at least once; this one she passed yesterday and is at its second step.
  await seed(page, { lessons: { 's1-see': { step: 1, rating: 1, answers: 12, passedOn: [day(-1)] } }, doneOn: day(), soundOff: true });
  await page.goto('/');
  await openPath(page);
  await page.locator('[data-lesson=s1-see]').click();
  await expect(game(page)).toHaveAttribute('data-step', '1');
  for (let i = 0; i < 6; i++) {
    await answer(page);
    await next(page);
  }
  const end = page.getByTestId('end');
  await expect(end).toContainText('Oreo got 6 bones.');
  await expect(end).not.toContainText('step');
  const s = await saved(page);
  expect(s.child.lessons['s1-see'].step).toBe(1);
  expect(s.child.lessons['s1-see'].passedOn).toEqual([day(-1)]); // free play is not a good day towards mastery
  expect(s.child.lessons['s1-see'].mastered).toBeUndefined();
  expect(s.bones).toBe(6);
  await end.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('.dots .star, .dots .done')).toHaveCount(0);
});

test('two children on one device: each has her own bones, and they choose by picture', async ({ page }) => {
  await seed(page, { bones: 7 });
  await page.goto('/');
  await expect(page.locator('.whoami')).toBeDisabled();
  await page.evaluate(() => {
    const other = JSON.parse(localStorage.getItem('tens-and-ones.profile.child-test')!);
    other.profile = { ...other.profile, id: 'child-two', nickname: 'Zuri', picture: 'lion' };
    other.bones = 23;
    localStorage.setItem('tens-and-ones.profile.child-two', JSON.stringify(other));
    localStorage.setItem('tens-and-ones.profiles', JSON.stringify(['child-test', 'child-two']));
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Who is playing?' })).toBeVisible();
  await page.getByRole('button', { name: /Zuri/ }).click();
  await expect(page.getByTestId('store')).toHaveAttribute('aria-label', '23 bones');
  await page.reload();
  await expect(page.locator('.whoami')).toContainText('Zuri'); // the last one who played
  await page.locator('.whoami').click();
  await page.getByRole('button', { name: /Amani/ }).click();
  await expect(page.getByTestId('store')).toHaveAttribute('aria-label', '7 bones');
});

test('every step, right and wrong: the picture, the hint', async ({ page }) => {
  const errors = watch(page);
  await tryLevel(page, 1);

  // Step 1: a wrong tap gets a hint that says what to look for, and costs the bone, not the question.
  const n1 = await shown(page);
  await page.locator('.choice').filter({ hasNotText: new RegExp(`^${n1}$`) }).first().click();
  await expect(page.getByTestId('feedback')).toHaveText(hint(n1, 'frame'));
  await expect(page.getByRole('button', { name: /^(Next|Finish)$/ })).toHaveCount(0);
  await answer(page);
  await expect(page.locator('.dots .done')).toHaveCount(1);
  await expect(page.locator('.dots .star')).toHaveCount(0);

  // Step 2: the ten frame is covered after a moment; "Peek again" shows it again, once; it stays once answered.
  await tryLevel(page, 2);
  await expect(page.locator('.dots .done')).toHaveCount(0); // a fresh round
  const flash = page.getByTestId('flash');
  await expect(flash.locator('.frame')).toBeVisible();
  await expect(page.locator('.fiverow .hands')).toHaveCount(0);
  await expect(flash).toHaveClass(/covered/, { timeout: 4000 });
  await page.getByRole('button', { name: 'Peek again' }).click();
  await expect(flash).not.toHaveClass(/covered/);
  await expect(page.getByRole('button', { name: 'Peek again' })).toHaveCount(0); // one peek for a question
  await expect(flash).toHaveClass(/covered/, { timeout: 4000 });
  const n2 = await answer(page, true);
  expect(n2).toBeGreaterThanOrEqual(3);
  await expect(flash).not.toHaveClass(/covered/);
  await expect(page.getByRole('button', { name: 'Peek again' })).toHaveCount(0);
  await expect(page.locator('.fiverow .hands')).toBeVisible();

  // Step 3: five and some more in one of three pictures, and the hint that goes with it.
  await tryLevel(page, 3);
  const picture = (await page.getByTestId('fiverow').getAttribute('data-picture'))!;
  expect(['frame', 'hands', 'row']).toContain(picture);
  const n3 = await shown(page);
  await page.locator('.choice').filter({ hasNotText: new RegExp(`^${n3}$`) }).first().click();
  await expect(page.getByTestId('feedback')).toHaveText(hint(n3, picture));
  await expect(page.locator('.cheer .pup[data-pose=not-yet]')).toBeVisible();
  await answer(page);
  await expect(page.locator('.fiverow .hands')).toBeVisible(); // the fingers come back with the answer

  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: '← Home' }).click();
  expect(errors).toEqual([]);
});

test('without the voice pack the game is silent, playable, and offers to try again', async ({ page }) => {
  await page.route('**/voice/*.mp3', (r) => r.abort());
  await tryLevel(page, 1);
  await expect(page.getByText('The voice did not load.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read it to me' })).toBeHidden();
  await answer(page);

  await page.unroute('**/voice/*.mp3');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('The voice did not load.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Read it to me' })).toBeVisible();
});

test('Oreo listens while the question is read, then thinks, and reacts only to answers', async ({ page }) => {
  // A lesson she has passed, so it is open for free play. Oreo has shown her how to look before: the question comes at once.
  await seed(page, { doneOn: day(), lessons: { 's1-see': { step: 0, rating: 1, answers: 12, passedOn: [day(-1)], shown: true } } });
  await page.goto('/');
  await expect(page.locator('.bigpup')).toHaveAttribute('data-pose', 'sleeping'); // today's games are done
  await openPath(page);
  await page.locator('[data-lesson=s1-see]').click();
  const oreo = page.locator('.cheer .pup');

  // The voice reads the question: she listens. When it has finished she thinks, and stays so.
  await expect(oreo).toHaveAttribute('data-pose', 'listening');
  await expect(oreo).toHaveAttribute('data-pose', 'thinking', { timeout: 15000 });
  const still = await oreo.evaluate((e) => getComputedStyle(e).animationName);
  expect(still).toBe('none');

  // A wrong answer: "not yet", with the explanation beside her, and no movement.
  const n = await shown(page);
  await page.locator('.choice').filter({ hasNotText: new RegExp(`^${n}$`) }).first().click();
  await expect(oreo).toHaveAttribute('data-pose', 'not-yet');
  expect(await oreo.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await expect(page.getByTestId('feedback')).not.toBeEmpty();
  // She does not go back to listening while the hint is read out.
  await page.waitForTimeout(600);
  await expect(oreo).toHaveAttribute('data-pose', 'not-yet');

  // The right answer: happy, and her tail wags once.
  await choice(page, n).click();
  await expect(oreo).toHaveAttribute('data-pose', 'happy');
  await expect(oreo).toHaveAttribute('data-anim', 'wag-happy');

  // Her pictures are loaded and shown whole.
  const img = oreo.locator('img.oa-body');
  // The picture of a new pose arrives a moment after the pose changes.
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 100)).toBe(true);
});

test('with the sound off Oreo goes straight to thinking', async ({ page }) => {
  // A lesson she has passed, so it is open for free play. Oreo has shown her how to look before: the question comes at once.
  await seed(page, { doneOn: day(), lessons: { 's1-see': { step: 0, rating: 1, answers: 12, passedOn: [day(-1)], shown: true } } });
  await page.goto('/');
  await page.getByRole('button', { name: 'Sound on' }).click();
  await openPath(page);
  await page.locator('[data-lesson=s1-see]').click();
  await expect(page.locator('.cheer .pup')).toHaveAttribute('data-pose', 'thinking');
});

test('the end of a round: celebrating after a good one', async ({ page }) => {
  await tryLevel(page, 1);
  for (let i = 0; i < 6; i++) {
    await answer(page);
    await next(page);
  }
  await expect(page.getByTestId('end').locator('.pup')).toHaveAttribute('data-pose', 'celebrating');
});

test('sound off is remembered', async ({ page }) => {
  await seed(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Sound on' }).click();
  await expect(page.getByRole('button', { name: 'Sound off' })).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sound off' })).toBeVisible();
});

test('a child already past step 1 sees Oreo’s demonstration once, the next time the lesson comes up, also in a warm-up', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  // See how many is mastered and due for review today: it comes back in the warm-up. She has never seen the demonstration.
  await seed(page, { soundOff: true, lessons: { 's1-see': { ...mastered(), due: day(0) } } });
  await page.goto('/');
  await page.getByRole('button', { name: 'Play today’s games' }).click();
  if (await page.getByTestId('choice').count()) await page.getByTestId('choice').locator('[data-lesson]').first().click();
  await expect(page.getByTestId('title')).toHaveText('Warm-up: a mix of what you know');
  let demos = 0;
  for (let i = 0; i < 6; i++) {
    await expect(game(page).locator('.prompt')).toBeVisible();
    if (await page.getByTestId('fivedemo').count()) {
      demos++;
      expect(await game(page).getAttribute('data-lesson')).toBe('s1-see');
    }
    await answer(page);
    await next(page);
    if (await page.getByTestId('end').count()) break;
  }
  expect(demos).toBe(1); // once, although the lesson asked more than once
  // It is kept: she is where she was, and Oreo does not show it again.
  const see = (await saved(page)).child.lessons['s1-see'];
  expect(see.shown).toBe(true);
  expect(see.mastered).toBeTruthy();
  expect(see.look).toBeLessThan(2000); // right first time: a little shorter next time
  expect(see.look).toBeGreaterThanOrEqual(1000);
  expect(errors).toEqual([]);
});

test('the time the frame is seen gets shorter with answers right first time and longer after misses, between one and two seconds', async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page, { soundOff: true, doneOn: day(), lessons: { 's1-count': mastered(), 's1-see': { step: 2, rating: 2, answers: 20, passedOn: [day(-1)], shown: true } }, rewards: { treasures: { welcome: 'ball' }, tricks: {}, awards: {}, lastOn: day() } });
  await page.goto('/');
  await openPath(page);
  await page.locator('[data-lesson=s1-see]').click();
  const ms = async () => Number(await page.getByTestId('flash').getAttribute('data-ms'));
  const seen: number[] = [];
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId('fivedemo')).toHaveCount(0); // she has seen it
    seen.push(await ms());
    await answer(page, i === 3); // one miss, at the fourth
    await next(page);
  }
  expect(seen).toEqual([2000, 1850, 1700, 1550, 1850, 1700]);
  expect((await saved(page)).child.lessons['s1-see'].look).toBe(1550);
});
