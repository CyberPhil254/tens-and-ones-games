import { expect, test, type Page } from '@playwright/test';
import { TRY_STEPS } from '../src/tryout/steps';
import { cutOff, fitsTheScreen, hear, saved, seed, voiceQuiet, watch } from './helpers';

async function openParents(page: Page) {
  await page.getByRole('button', { name: 'For grown-ups' }).click();
  const m = /(\d+) × (\d+)/.exec(await page.getByTestId('gate-question').innerText())!;
  await page.getByLabel('Your answer').fill(String(Number(m[1]) * Number(m[2])));
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByTestId('parents')).toBeVisible();
}
/** The controls of a tried step: folded into one small button on a phone, open beside the game on a laptop. */
async function control(page: Page, id: string) {
  if (await page.getByTestId('try-open').isVisible() && !(await page.getByTestId(id).isVisible())) await page.getByTestId('try-open').click();
  await page.getByTestId(id).click();
}
const everyGame = async (page: Page) => {
  if (await page.getByTestId('try-open').isVisible()) await page.getByTestId('try-open').click();
  await page.getByRole('button', { name: '← Every game' }).click();
};
const card = (page: Page) => page.locator('.card.game[data-lesson]');
/** The reduced-motion setting makes the little animations of the games instant, so a sweep of every step stays short. */
test.use({ reducedMotion: 'reduce' });

test('the grown-ups’ area opens "Try every game": every lesson and step in path order, each opening that step', async ({ page }) => {
  const errors = watch(page);
  await seed(page);
  await page.goto('/');
  await openParents(page);
  await page.getByTestId('p-try').getByRole('button', { name: 'Try every game' }).click();
  const list = page.getByTestId('try-all');
  await expect(list).toContainText('Playing here counts for nothing');
  // Every step there is, in the order of the path, and nothing else.
  expect(await list.getByTestId('try-step').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.address))).toEqual(TRY_STEPS.map((s) => s.address));
  await fitsTheScreen(page);
  // No notes without "#review" in the address.
  await expect(list.getByTestId('try-copy')).toHaveCount(0);

  const third = TRY_STEPS[2]!;
  await list.getByTestId('try-step').nth(2).click();
  await expect(page.getByTestId('try-name')).toHaveText(`${third.lesson.title}, step ${third.step + 1} of ${third.lesson.steps.length}`);
  await expect(card(page)).toHaveAttribute('data-lesson', third.lesson.id);
  await expect(card(page)).toHaveAttribute('data-step', String(third.step));
  await expect(page.getByTestId('try-review')).toHaveCount(0);
  await fitsTheScreen(page);
  // The controls float over a corner: the game under them stands exactly where it stands for a child.
  const top = () => page.evaluate(() => { const r = document.querySelector('.card.game')!.getBoundingClientRect(); return Math.round(r.top + window.scrollY); });
  const withBar = await top();
  await control(page, 'try-wrong');
  await expect(card(page)).toHaveAttribute('data-fb', /wrong|note-hint/, { timeout: 20_000 });
  await page.goto('/#path');
  await page.goto(`/#try=${third.lesson.steps[third.step]!.from[0]!.game}.${third.lesson.steps[third.step]!.from[0]!.level}`);
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId('try-bar')).toHaveCount(0);
  expect(await top()).toBe(withBar);
  await page.goto(`/${third.address}`);
  // Back to the list, and from there back to the grown-ups' area.
  await everyGame(page);
  await expect(list).toBeVisible();
  await list.getByRole('button', { name: '← Back' }).click();
  await expect(page.getByTestId('parents')).toBeVisible();
  expect(errors).toEqual([]);
});

test('playing a tried step counts for nothing: a whole round changes nothing that is saved', async ({ page }) => {
  await seed(page, { bones: 7 });
  await page.goto('/');
  await expect(page.getByTestId('today-text')).toBeVisible();
  const before = await saved(page);
  await page.goto('/#try=s1-add.1');
  await page.reload();
  // A whole round, each question answered by the "right answer" control, then the end of the round.
  for (let i = 0; i < 40 && !(await page.getByTestId('end').count()); i++) {
    await control(page, 'try-right');
    await expect(card(page)).toHaveAttribute('data-fb', 'right', { timeout: 20_000 });
    await page.getByRole('button', { name: /^(Next|Finish)$/ }).click();
  }
  const end = page.getByTestId('end');
  await expect(end).toBeVisible();
  // The end says nothing about rewards, and nothing was saved: not an answer, a bone, a step or a review date.
  await expect(end.getByTestId('endgoal')).toHaveCount(0);
  expect(await saved(page)).toEqual(before);
  await end.getByRole('button', { name: 'Play again' }).click();
  await expect(card(page)).toBeVisible();
  expect(await saved(page)).toEqual(before);
});

test('with #review in the address each step has a note and a thumb, kept on the device, and all notes can be copied', async ({ page, context, baseURL }) => {
  // Everything the page asks for comes from the app's own address: nothing goes anywhere else.
  const requests: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(new URL(baseURL!).origin)) requests.push(r.url()); });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await seed(page);
  const [a, b] = [TRY_STEPS[0]!, TRY_STEPS[5]!];
  await page.goto(`/${a.address}#review`);
  const review = page.getByTestId('try-review');
  await review.getByTestId('try-down').click();
  await review.getByTestId('try-note').fill('The heap is too small on a phone.');
  await expect(review.getByTestId('try-down')).toHaveAttribute('aria-pressed', 'true');
  // The list keeps the review: its links carry it, and it shows which steps have a note.
  await everyGame(page);
  const list = page.getByTestId('try-all');
  await expect(list.getByTestId('try-step').first().getByTestId('try-noted')).toHaveText('👎 ✎');
  await list.getByTestId('try-step').nth(5).click();
  await expect(page).toHaveURL(new RegExp(`${b.address.replace('.', '\\.')}#review$`));
  await page.getByTestId('try-up').click();
  // Kept on the device: they are there after a reload.
  await page.reload();
  await expect(page.getByTestId('try-up')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('try-note')).toHaveValue('');
  await page.getByTestId('try-copy').click();
  const base = page.url().split('#')[0]!;
  const want = `Pawstep review notes\n\n${a.lesson.title}, step 1 of ${a.lesson.steps.length}\n${base}${a.address}\nThumb: down.\nThe heap is too small on a phone.\n\n${b.lesson.title}, step ${b.step + 1} of ${b.lesson.steps.length}\n${base}${b.address}\nThumb: up.\n`;
  const copied = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  // A browser that will not let the page use the clipboard shows the same text to be copied by hand.
  if (copied !== null && copied !== '') expect(copied).toBe(want);
  else await expect(page.getByTestId('try-copied')).toHaveValue(want);
  // The notes are in this browser's own store, apart from any child's data, and nothing was sent anywhere.
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('pawstep.review')!)))).toEqual([a.address, b.address]);
  expect(JSON.stringify(await saved(page))).not.toContain('heap is too small');
  expect(requests).toEqual([]);
  await fitsTheScreen(page);
});

// Every step of every lesson: each control shows what it says. One screen size is enough for what the controls do.
for (const s of TRY_STEPS) {
  test(`${s.address}: new question, after a right answer, after a wrong answer, the picture`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'the controls are swept at one screen size');
    const errors = watch(page);
    await seed(page, { soundOff: true });
    await page.goto(`/${s.address}`);
    await expect(card(page)).toHaveAttribute('data-lesson', s.lesson.id);
    await expect(card(page)).toHaveAttribute('data-step', String(s.step));

    await page.getByTestId('try-right').click();
    await expect(card(page)).toHaveAttribute('data-fb', 'right', { timeout: 30_000 });
    await expect(page.getByTestId('feedback')).toContainText('Woof!');

    // After a wrong answer: on a fresh question, and what is said explains (never a bare "wrong").
    await page.getByTestId('try-wrong').click();
    await expect(card(page)).toHaveAttribute('data-fb', /wrong|note-hint/, { timeout: 30_000 });
    expect((await page.getByTestId('feedback').innerText()).length).toBeGreaterThan(12);
    await expect(card(page)).not.toHaveAttribute('data-over', 'true');

    // A new question: nothing answered yet (a game may say how it goes; that is not an answer).
    await page.getByTestId('try-new').click();
    await expect(card(page)).not.toHaveAttribute('data-fb', /right|wrong/);
    await expect(page.locator('.dots .star, .dots .done')).toHaveCount(0);

    // The picture: the game's own picture button is tapped where the step has one, and the bar says so where it has none.
    const has = await card(page).locator('[data-auto="picture"]').count();
    await page.getByTestId('try-picture').click();
    if (has) await expect(card(page).locator('[data-auto="picture"]')).toHaveCount(0);
    else await expect(page.getByTestId('try-said')).toHaveText('This step has no picture button to tap at this point.');
    expect(errors).toEqual([]);
  });
}

// The rule for every game: an automatic move never cuts off a spoken sentence. Each step is played with the voice on,
// to a wrong answer and to a right one. The controls tap only when Oreo has finished speaking, as a child who listens
// would, so any sentence that is stopped before its end was stopped by a move the game made by itself.
for (const s of TRY_STEPS) {
  test(`${s.address}: with the voice on, nothing Oreo says is cut off by a move the game makes by itself`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'the voice is the same at every screen size');
    // Every sentence is heard to its end, so the whole sweep takes about half an hour: it has its own command,
    // `npm run e2e:voice`, which is part of `npm run check`. The plain browser run leaves it out.
    test.skip(!process.env.VOICE_SWEEP, 'run with npm run e2e:voice');
    test.setTimeout(180_000);
    await hear(page);
    await seed(page);
    await page.goto(`/${s.address}`);
    await expect(card(page)).toHaveAttribute('data-lesson', s.lesson.id);
    await voiceQuiet(page);
    await page.getByTestId('try-wrong').click();
    await expect(card(page)).toHaveAttribute('data-fb', /wrong|note-hint/, { timeout: 90_000 });
    await voiceQuiet(page);
    expect(await cutOff(page), 'after a wrong answer').toBe(0);
    await page.getByTestId('try-right').click();
    await expect(card(page)).toHaveAttribute('data-fb', 'right', { timeout: 90_000 });
    await voiceQuiet(page);
    expect(await cutOff(page), 'after a right answer').toBe(0);
  });
}
