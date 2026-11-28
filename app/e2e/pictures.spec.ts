import { expect, test, type Page } from '@playwright/test';

const LEVELS: Record<string, number> = { sums: 12, plus: 3, bonds: 4, teens: 3, regroup: 2, hear: 3, dots: 2, more: 8, skip: 9, groups: 5, share: 3, parts: 7, money: 5, count: 7, five: 3, pack: 3, look: 3, names: 3, walk: 3, friends: 3, jump: 4, fill: 4, take: 4, mystery: 3, story: 3 };

async function open(page: Page, at: string, want?: (page: Page) => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 80; i++) {
    await page.goto(`/#try=${at}`);
    await page.reload();
    await expect(page.locator('.card.game')).toBeVisible();
    if (!want || await want(page)) return;
  }
  throw new Error(`${at}: the question looked for never came`);
}
const promptText = async (page: Page) => (await page.getByTestId('prompt').innerText()).replace(/\s+/g, ' ').trim();

/**
 * Rows and columns of ten or more like things in the pictures of a game, without a clear gap after every fifth.
 * Not looked at: what is not a picture of things to count (the number pad, the hundred square, a number line,
 * the progress dots, the answers), the bar on Oreo's number line, which is drawn to scale, and the inside of a rod of ten, which is one thing.
 */
const longRuns = () => {
  const out: string[] = [];
  const skip = '.numpad, .hsq, .dots, .choices, .answers, .ml-axis, .nl-axis, .nl-bar, .rod, .seqchips, .cheer';
  for (const parent of document.querySelectorAll('.card.game *')) {
    if (parent.closest(skip)) continue;
    const boxes = [...parent.children].map((k) => k.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
    if (boxes.length < 10) continue;
    for (const [axis, cross] of [['left', 'top'], ['top', 'left']] as const) {
      const lines = new Map<number, number[]>();
      for (const b of boxes) { const key = Math.round(b[cross] / 3); lines.set(key, [...(lines.get(key) ?? []), b[axis]]); }
      for (const xs of lines.values()) {
        if (xs.length < 10) continue;
        xs.sort((a, b) => a - b);
        const d = xs.slice(1).map((x, i) => x - xs[i]!), usual = [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)]!;
        // Counted from either end: a column may be built from the bottom.
        const fromStart = d.some((g, i) => i % 5 === 4 && g < usual + 3), fromEnd = d.some((g, i) => (d.length - 1 - i) % 5 === 4 && g < usual + 3);
        if (fromStart && fromEnd) out.push(`${(parent as HTMLElement).className || parent.tagName}: a ${axis === 'left' ? 'row' : 'column'} of ${xs.length}`);
      }
    }
  }
  return [...new Set(out)];
};

test('in every game, ten or more things in a row or a column stand in fives', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'one run looks at both widths');
  test.setTimeout(600_000);
  await page.addInitScript(() => localStorage.setItem('tens-and-ones.settings', JSON.stringify({ soundOff: true })));
  const found: string[] = [];
  const look = async (at: string, when: string) => {
    for (const width of [400, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const f of await page.evaluate(longRuns)) found.push(`${at} ${when}, ${width} px wide: ${f}`);
    }
    await page.setViewportSize({ width: 400, height: 800 });
  };
  for (const [game, n] of Object.entries(LEVELS)) {
    for (let level = 1; level <= n; level++) {
      const at = `${game}.${level}`;
      await open(page, at);
      // Oreo's turn first, where she shows how it goes.
      if (await page.getByTestId('demo').count()) {
        await expect(page.getByRole('button', { name: 'Now you' })).toBeEnabled({ timeout: 12_000 });
        await look(at, 'when Oreo has shown it');
        await page.getByRole('button', { name: 'Now you' }).click();
      }
      await look(at, 'at the start');
      for (const b of await page.locator('.ghostbtn').all()) await b.click().catch(() => {});
      if (await page.getByTestId('numpad').count()) {
        await page.getByTestId('numpad').getByRole('button', { name: '1', exact: true }).click();
        await page.getByRole('button', { name: 'That is my answer' }).click();
      } else if (await page.locator('.choice:not([disabled])').count()) await page.locator('.choice:not([disabled])').first().click();
      await page.waitForTimeout(1300);
      await look(at, 'after an answer');
    }
  }
  expect(found).toEqual([]);
});

test('“About how many?”: the bones pack into tens that stand in fives, with a gap after the fifth bone', async ({ page }) => {
  test.setTimeout(90_000);
  for (const level of [6, 7]) {
    await open(page, `count.${level}`);
    if (await page.getByTestId('demo').count()) {
      await expect(page.getByRole('button', { name: 'Now you' })).toBeEnabled({ timeout: 12_000 });
      await page.getByRole('button', { name: 'Now you' }).click();
    }
    await page.locator('.choice').first().click();
    const heap = page.getByTestId('heap');
    await expect(heap).toHaveAttribute('data-packed', 'true');
    await page.waitForTimeout(1200); // the bones have moved
    const n = Number(await heap.getAttribute('data-n'));
    const columns = await heap.locator('.hbone').evaluateAll((all) => {
      const cols = new Map<number, number[]>();
      for (const b of all) { const r = b.getBoundingClientRect(); cols.set(Math.round(r.left), [...(cols.get(Math.round(r.left)) ?? []), r.top]); }
      return [...cols.values()].map((tops) => tops.sort((a, b) => b - a)); // from the bottom up
    });
    expect(columns.length).toBe(Math.ceil(n / 10));
    for (const tops of columns) {
      const steps = tops.slice(1).map((t, i) => tops[i]! - t);
      steps.forEach((s, i) => {
        if (i === 4) expect(s, 'the gap after the fifth bone').toBeGreaterThan(steps[0]! * 1.6);
        else expect(Math.abs(s - steps[0]!)).toBeLessThan(1.5);
      });
    }
    // Every full ten has its red frame, and all of its bones are inside it.
    await expect(heap.locator('.tenbox')).toHaveCount(Math.floor(n / 10));
  }
});

test('the rule of the pictures: numbers to 20 on ten frames, bigger numbers and tens-and-ones questions as red tens and blue ones', async ({ page }) => {
  test.setTimeout(120_000);
  // See how many (to 10): a ten frame at every step, never the tower of ones.
  for (const level of [1, 2, 3]) {
    await open(page, `five.${level}`);
    // Steps 1 and 2: the ten frame. Step 3: the frame, the hands or a row of ones, all as five and some more.
    await expect(page.locator(level < 3 ? '.stage .frame' : '.stage .frame, .stage .flash .hands, .stage .onesrow')).toHaveCount(1);
    await expect(page.locator('.stage .blocks')).toHaveCount(0);
  }
  // Which is more, to 20: each number on its ten frames, with its empty places.
  await open(page, 'more.1');
  const two = page.getByTestId('twonums');
  const nums = (await page.locator('.choice').allInnerTexts()).map(Number);
  expect(Math.max(...nums)).toBeLessThanOrEqual(20);
  await expect(two.locator('.blocks')).toHaveCount(0);
  for (const [i, n] of nums.entries()) {
    const f = two.locator('.frames').nth(i);
    await expect(f).toHaveAttribute('data-blue', String(n));
    await expect(f.locator('.frame')).toHaveCount(n > 10 ? 2 : 1);
    await expect(f.locator('.cell')).toHaveCount(n > 10 ? 20 : 10); // the empty places are there to see
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // Which is more, to 100: red tens and blue ones.
  await open(page, 'more.3');
  await expect(page.getByTestId('twonums').locator('.blocks')).toHaveCount(2);
  await expect(page.getByTestId('twonums').locator('.frame')).toHaveCount(0);
  // A story about a number below ten and its friend: a ten frame. A story about tens: the blocks.
  await open(page, 'story.1', async (p) => /wants 10 bones/.test(await promptText(p)));
  await page.getByRole('button', { name: 'Show a picture' }).click();
  await expect(page.locator('.stage .frame')).toHaveCount(1);
  await expect(page.locator('.stage .blocks')).toHaveCount(0);
  await open(page, 'story.1', async (p) => !/wants 10 bones/.test(await promptText(p)));
  await page.getByRole('button', { name: 'Show the blocks' }).click();
  await expect(page.locator('.stage .blocks')).toHaveCount(1);
  // Sums to 20 stand on ten frames; taking away through ten keeps the blocks, as decided.
  await open(page, 'sums.1');
  await expect(page.locator('.stage .frame')).not.toHaveCount(0);
  await expect(page.locator('.stage .blocks')).toHaveCount(0);
  await open(page, 'sums.10');
  await expect(page.getByTestId('thru').locator('.has .tower.ten')).toHaveCount(1); // a red ten and blue ones, not ten frames
  await expect(page.locator('.stage .frame')).toHaveCount(0);
});

test('a sum with zero shows what happened: all the counters crossed out, or nothing added', async ({ page }) => {
  test.setTimeout(120_000);
  const sum = async (p: Page) => /^(\d+) ([+−]) (\d+) = \?$/.exec(await promptText(p));
  // 5 − 5: the counters, then every one of them crossed out and still in its place.
  for (const how of ['asked', 'missed'] as const) {
    await open(page, 'count.5', async (p) => { const m = await sum(p); return !!m && m[2] === '−'; });
    const n = Number((await sum(page))![1]);
    if (how === 'asked') await page.getByRole('button', { name: 'Show a picture' }).click();
    else {
      await page.getByTestId('numpad').getByRole('button', { name: '1', exact: true }).click();
      await page.getByRole('button', { name: 'That is my answer' }).click();
      await expect(page.getByTestId('feedback')).toHaveText('Take them all away and none are left. None is zero.');
    }
    const z = page.getByTestId('zerosum');
    await expect(z).toHaveAttribute('data-kind', 'take');
    await expect(page.getByTestId('plate')).toHaveCount(0); // an empty plate explains nothing
    // First the counters are all there, whole.
    await expect(z.locator('.dot')).toHaveCount(n);
    await expect(z).toHaveAttribute('data-gone', '0');
    await expect(z.locator('.dot.gone')).toHaveCount(0);
    // Then all of them are crossed out, and it says so.
    await expect(z).toHaveAttribute('data-gone', String(n), { timeout: 4000 });
    await expect(z.locator('.dot.gone')).toHaveCount(n);
    await expect(z.locator('.dot:not(.gone)')).toHaveCount(0);
    await expect(page.getByTestId('zeronote')).toHaveText(`All ${n} taken away.`);
    await expect(z.locator('[role=img]')).toHaveAttribute('aria-label', new RegExp(`${n} crossed out`));
  }
  // 5 + 0 and 0 + 5: the counters, and an empty place for the nothing.
  for (const first of [true, false]) {
    await open(page, 'count.5', async (p) => { const m = await sum(p); return !!m && m[2] === '+' && (first ? m[3] === '0' : m[1] === '0'); });
    const m = (await sum(page))!, n = Number(first ? m[1] : m[3]);
    await page.getByRole('button', { name: 'Show a picture' }).click();
    const z = page.getByTestId('zerosum');
    await expect(z).toHaveAttribute('data-kind', 'add');
    await expect(z.locator('.dot')).toHaveCount(n);
    await expect(z.locator('.nonebox')).toHaveCount(1);
    await expect(z.locator('.nonebox')).toHaveText('0');
    // In the order of the sum: the nothing stands where the zero stands.
    const box = (await z.locator('.nonebox').boundingBox())!, frame = (await z.locator('.frame').boundingBox())!;
    if (frame.y < box.y + box.height && box.y < frame.y + frame.height) expect(box.x > frame.x).toBe(first);
    else expect(box.y > frame.y).toBe(first);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('taking away on ten frames keeps every counter that went, crossed out in its place', async ({ page }) => {
  // Sums to 20, taking away with the picture: what is taken is crossed out, never removed.
  await open(page, 'sums.4');
  const m = /^(\d+) − (\d+) = \?$/.exec(await promptText(page))!;
  const f = page.locator('.stage .frames');
  await expect(f).toHaveAttribute('data-blue', m[1]!);
  await expect(f).toHaveAttribute('data-gone', m[2]!);
  await expect(f.locator('.dot')).toHaveCount(Number(m[1]));
  await expect(f.locator('.dot.gone')).toHaveCount(Number(m[2]));
});

test('See how many: every picture shows five and some more, and the hands beside it show the same two parts', async ({ page }) => {
  test.setTimeout(600_000);
  const parts = (sel: string) => page.locator(sel).evaluate((e) => [Number((e as HTMLElement).dataset.top), Number((e as HTMLElement).dataset.bottom)]);
  const seen = new Set<string>();
  for (const level of [1, 2, 3]) {
    // Step 3 picks its picture by chance: look at 30 questions, and go on (up to 150) until each of the three has come.
    const all = () => ['frame', 'hands', 'row'].every((k) => seen.has(`3 ${k}`));
    for (let i = 0; i < (level === 3 ? 150 : 4) && !(level === 3 && i >= 30 && all()); i++) {
      await open(page, `five.${level}`);
      const row = page.getByTestId('fiverow'), picture = (await row.getAttribute('data-picture'))!;
      seen.add(`${level} ${picture}`);
      if (level < 3) expect(picture).toBe('frame');
      const sel = picture === 'frame' ? '.fiverow .frame' : picture === 'hands' ? '.fiverow .flash .hands' : '.fiverow .onesrow';
      const n = Number(await page.locator(sel).getAttribute('data-n'));
      // Five first, then the rest: never another split.
      expect(await parts(sel), `step ${level}, ${picture}, ${n}`).toEqual([Math.min(n, 5), Math.max(0, n - 5)]);
      if (picture === 'frame') {
        // The frame fills along the top row first.
        const filled = await page.locator('.fiverow .frame .cell').evaluateAll((cells) => cells.map((c) => !!c.querySelector('.dot')));
        expect(filled).toEqual(Array.from({ length: 10 }, (_, k) => k < n));
      }
      if (picture === 'row') {
        const row = await page.locator('.fiverow .onesrow i').evaluateAll((all) => all.map((c) => c.className));
        expect(row).toEqual(Array.from({ length: n }, (_, k) => (k < 5 ? 'dark' : 'light')));
      }
      // The answer: the hands come back beside the picture, with the same two parts; the praise names five and the rest.
      await page.locator('.choice').filter({ hasText: new RegExp(`^${n}$`) }).click();
      const hands = page.locator('.fiverow .hands').first();
      await expect(hands).toBeVisible();
      expect(await hands.evaluate((e) => [Number((e as HTMLElement).dataset.top), Number((e as HTMLElement).dataset.bottom)])).toEqual(await parts(sel));
      await expect(page.getByTestId('feedback')).toHaveText(
        n < 5 ? `Woof! ${n}. You just saw it!` : n === 5 ? 'Woof! 5. One whole hand!' : n === 10 ? 'Woof! 5 and 5 make 10. Two whole hands!' : `Woof! 5 and ${n - 5} make ${n}.`);
    }
  }
  // Step 3 mixes the three pictures.
  expect([...seen].filter((s) => s.startsWith('3 ')).sort()).toEqual(['3 frame', '3 hands', '3 row']);
});

test('See how many: the picture is seen for a moment at every step, with one peek, and after a miss the top row is lit as one block', async ({ page }) => {
  test.setTimeout(120_000);
  for (const level of [1, 2, 3]) {
    await open(page, `five.${level}`, async (p) => (await p.getByTestId('fiverow').getAttribute('data-picture')) === 'frame' && Number(await p.locator('.fiverow .frame').getAttribute('data-n')) > 5);
    const flash = page.getByTestId('flash'), frame = page.locator('.fiverow .frame');
    await expect(flash).toHaveAttribute('data-ms', '2000'); // about two seconds to begin with
    await expect(flash).not.toHaveClass(/covered/);
    await expect(page.locator('.card.game')).not.toContainText(/second|timer/i); // she sees no timer
    await expect(flash).toHaveClass(/covered/, { timeout: 4000 });
    // One peek, then the button is gone.
    await page.getByRole('button', { name: 'Peek again' }).click();
    await expect(flash).not.toHaveClass(/covered/);
    await expect(page.getByRole('button', { name: 'Peek again' })).toHaveCount(0);
    await expect(flash).toHaveClass(/covered/, { timeout: 4000 });
    await expect(frame).not.toHaveAttribute('data-lit', 'true');
    // A miss: the frame is uncovered with the top row lit as one block, and the hint names the five first.
    const n = Number(await frame.getAttribute('data-n'));
    await page.locator('.choice').filter({ hasNotText: new RegExp(`^${n}$`) }).first().click();
    await expect(flash).not.toHaveClass(/covered/);
    await expect(frame).toHaveAttribute('data-lit', 'true');
    const lit = await frame.evaluate((f) => { const a = getComputedStyle(f, '::after'), r = f.getBoundingClientRect(); return { h: parseFloat(a.height) / r.height, w: parseFloat(a.width) / r.width, border: parseFloat(a.borderTopWidth) }; });
    expect(lit.w).toBeGreaterThan(0.95); // one block over the whole top row
    expect(Math.abs(lit.h - 0.5)).toBeLessThan(0.06);
    expect(lit.border).toBeGreaterThanOrEqual(3);
    const said = await page.getByTestId('feedback').innerText();
    expect(said).toBe('The top row is 5. How many more are there?');
    expect(said).not.toMatch(/count/i); // it does not invite counting from one
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
