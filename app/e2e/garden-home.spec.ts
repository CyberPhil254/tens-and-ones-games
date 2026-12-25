import { expect, test, type Page } from '@playwright/test';
import { UNITS } from '../src/engine/curriculum';
import { backHome, day, mastered, openPath, openThings, question, seed, watch } from './helpers';

/** The three screens the design is checked on: a small phone, a tall phone, a laptop. */
const SIZES = [{ width: 375, height: 667 }, { width: 375, height: 812 }, { width: 1280, height: 800 }];
const LEVELS: Record<string, number> = { sums: 17, plus: 3, bonds: 4, teens: 3, regroup: 2, hear: 3, dots: 2, more: 8, skip: 9, groups: 5, share: 3, parts: 7, money: 5, count: 7, five: 3, pack: 3, look: 3, names: 3, walk: 3, friends: 3, jump: 4, fill: 4, take: 4, mystery: 3, story: 3 };

/** What the child can tap on the screen, by its name. */
const controls = (page: Page) => page.locator('button').evaluateAll((all) => all.filter((b) => (b as HTMLElement).offsetParent).map((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim()));
/** The page is one screen: nothing to scroll, down or sideways. */
const oneScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight && document.documentElement.scrollWidth <= window.innerWidth);

test('home is one screen: the garden, Oreo large in the middle, one big button, the paws, and small corner controls', async ({ page }) => {
  const errors = watch(page);
  await seed(page);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto('/');
    const home = page.getByTestId('home');
    await expect(home).toBeVisible();
    await expect(home).not.toHaveAttribute('data-done', 'true');
    const what = `${size.width} x ${size.height}`;
    expect(await oneScreen(page), `no scrolling at ${what}`).toBe(true);
    // The garden fills the screen edge to edge.
    const m = await home.evaluate((el) => {
      const r = el.getBoundingClientRect(), o = el.querySelector('.bigpup')!.getBoundingClientRect(), b = el.querySelector('.next.big')!.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, scene: getComputedStyle(el).backgroundImage, oreo: o.height / window.innerHeight, mid: (o.left + o.right) / 2 / window.innerWidth, bw: b.width, bh: b.height, below: b.top >= o.bottom - 24 };
    });
    expect([m.x, m.y, m.w, m.h], what).toEqual([0, 0, size.width, size.height]);
    expect(m.scene, what).toContain('scene');
    // Oreo: about a third of the screen's height, in the middle.
    expect(m.oreo, `Oreo's height at ${what}`).toBeGreaterThan(0.27);
    expect(m.oreo, `Oreo's height at ${what}`).toBeLessThan(0.42);
    expect(Math.abs(m.mid - 0.5), what).toBeLessThan(0.03);
    expect(m.bh, what).toBeGreaterThanOrEqual(72);
    expect(m.bw, what).toBeGreaterThanOrEqual(220);
    // And nothing else to tap.
    expect((await controls(page)).map((c) => c.replace(/^Amani.*/, 'who').replace(/^\d+ of \d+.*|.*paws?.*|.*Oreo.*/s, 'paws')).sort(), what).toEqual(
      ['For grown-ups: progress, settings, and why the app teaches this way', 'Play today’s games', 'Sound on', 'The path. Counting, stone 1 of 4', 'paws', 'who'].sort());
    await expect(page.getByTestId('garden')).toHaveCount(0);
    await expect(page.locator('.machine, .station, .stone, .whylink')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('when today’s games are done, the same screen offers playing together, and the path as always', async ({ page }) => {
  await seed(page, { doneOn: day(), lessons: { 's1-see': mastered() }, rewards: { treasures: {}, tricks: {}, awards: {}, lastOn: day() } });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(page.getByTestId('home')).toHaveAttribute('data-done', 'true');
    expect(await oneScreen(page), `${size.width} x ${size.height}`).toBe(true);
    await expect(page.getByTestId('home-path')).toBeVisible();
    for (const name of ['Play together', 'Play again anyway']) {
      const b = (await page.getByRole('button', { name, exact: true }).boundingBox())!;
      expect(b.y + b.height, `${name} at ${size.width} x ${size.height}`).toBeLessThanOrEqual(size.height);
      expect(b.height).toBeGreaterThanOrEqual(72);
    }
    await expect(page.getByRole('button', { name: 'Play today’s games' })).toHaveCount(0);
  }
  await page.getByTestId('home-path').click();
  await expect(page.getByTestId('garden')).toBeVisible();
  await backHome(page);
  await page.getByRole('button', { name: 'Play together' }).click();
  await expect(page.getByTestId('together')).toBeVisible();
});

test('the path shows the part she is in; the other parts are one line each and open on a tap', async ({ page }) => {
  // Stage 2, in the middle of its first part: one stone done, on the second.
  await seed(page, { stage: 2, lessons: { 's2-count': mastered() } });
  await page.setViewportSize(SIZES[0]!);
  await page.goto('/');
  await openPath(page, false);
  const garden = page.getByTestId('garden');
  const here = garden.locator('.plot[data-here=true]');
  await expect(here).toHaveCount(1);
  await expect(here).toHaveAttribute('open', '');
  // Her part: the stone done, the one she is on with Oreo on it, and the next ones.
  await expect(here.locator('.stone[data-status=mastered]')).toHaveCount(1);
  await expect(here.locator('.stone[data-next]')).toHaveCount(1);
  await expect(here.locator('.stone[data-next] .pup, .stone[data-next] img')).not.toHaveCount(0);
  const stones = await here.locator('.stone').count();
  expect(stones).toBeGreaterThanOrEqual(3);
  expect(stones).toBeLessThanOrEqual(6);
  // Every other part is folded to one line that says how many stones it has. No wall of padlocks.
  const others = garden.locator('.plot:not([data-here=true])');
  expect(await others.count()).toBeGreaterThan(3);
  expect(await others.evaluateAll((all) => all.filter((d) => (d as HTMLDetailsElement).open).length)).toBe(0);
  for (const line of await garden.locator('.plot:not([data-here=true]) > summary').allTextContents()) expect(line.trim()).toMatch(/^.+: \d+ stones?\s*[▾▴]?$/);
  expect(await garden.locator('.stone').evaluateAll((all) => all.filter((s) => s.checkVisibility()).length)).toBe(stones);
  expect(await garden.locator('.ic.lock').evaluateAll((all) => all.filter((s) => s.checkVisibility()).length)).toBeLessThanOrEqual(stones);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(1600);
  // A tap opens a part further along, and a tap closes it again.
  const later = page.locator('[data-testid=garden] > .plot:not([data-here=true]):not([data-finished=true])').first();
  await later.locator(':scope > summary').click();
  await expect(later.locator('.stone').first()).toBeVisible();
  await later.locator(':scope > summary').click();
  await expect(later.locator('.stone').first()).toBeHidden();
});

test('a part she has finished is folded to one line too, and opens on a tap', async ({ page }) => {
  await page.setViewportSize(SIZES[0]!);
  const first = UNITS.find((u) => u.stage === 1)!;
  await seed(page, { stage: 1, lessons: Object.fromEntries(first.lessons.map((l) => [l.id, mastered()])) });
  await page.goto('/');
  await openPath(page, false);
  const done = page.getByTestId('garden').locator(`.plot[data-unit=${first.id}]`);
  await expect(done).toHaveAttribute('data-finished', 'true');
  expect(await done.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(false);
  await done.locator(':scope > summary').click();
  await expect(done.locator('.stone').first()).toBeVisible();
});

test('Oreo’s things show what she has and the next of each as a shape with what earns it, not a grid of empty places', async ({ page }) => {
  await seed(page, { rewards: { treasures: { welcome: 'bowl', t1: 'ball' }, tricks: {}, awards: {} } });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto('/');
    await openThings(page);
    const things = page.getByTestId('things');
    await expect(things.locator('.thing:not(.not):not(.badge):not(.award)')).toHaveCount(2);
    for (const next of ['treasure', 'trick', 'badge', 'award']) await expect(things.locator(`[data-next=${next}]`)).toHaveCount(1);
    await expect(things.locator('.thing.not, .trickbtn.not')).toHaveCount(4);
    for (const line of ['line-treasure', 'line-trick', 'line-badge', 'line-award']) await expect(things.getByTestId(line)).not.toBeEmpty();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

/** Oreo stands beside what she says; in "Oreo wants 9" she sits in the scene. */
const OREO = '.cheer .pup, .owdog .pup';

test('in every game, after a wrong answer Oreo and what she says are above the answers and fully on a 375 x 667 screen', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize(SIZES[0]!);
  await page.addInitScript(() => localStorage.setItem('tens-and-ones.settings', JSON.stringify({ soundOff: true })));
  let seen = 0;
  for (const [game, n] of Object.entries(LEVELS)) {
    for (let level = 1; level <= n; level++) {
      await page.goto(`/#try=${game}.${level}`);
      await page.reload();
      await expect(page.locator('.card.game')).toBeVisible();
      if (await page.getByTestId('demo').count()) continue;
      let wrong = false;
      if (await page.getByTestId('numpad').count()) {
        // The question, as the screen was given it: any number that is not its answer is a wrong one.
        const q = await question(page) as { ans?: number; n?: number } | null;
        const ans = Number(q?.ans ?? q?.n ?? 0);
        await page.getByTestId('numpad').getByRole('button', { name: ans === 1 ? '2' : '1', exact: true }).click();
        await page.getByRole('button', { name: 'That is my answer' }).click();
        wrong = true;
      } else {
        for (let t = 0; t < 2 && (await page.locator('.choice:not([disabled])').count()) > 0; t++) {
          await page.locator('.choice:not([disabled])').first().click();
          await page.waitForTimeout(250);
          if ((await page.locator(OREO).getAttribute('data-pose', { timeout: 2000 }).catch(() => null)) === 'not-yet') { wrong = true; break; }
          if (await page.getByRole('button', { name: /^(Next|Finish)$/ }).count()) break;
          await page.waitForTimeout(800);
        }
      }
      if (!wrong) continue;
      seen++;
      await page.waitForTimeout(1200); // the explanation has been built up
      const m = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)?.getBoundingClientRect();
        const fb = box('[data-testid=feedback]')!, pup = box('.cheer .pup, .owdog .pup')!, ans = box('.card.game > .answers');
        return { fbTop: fb.top, fbBottom: fb.bottom, pupTop: pup.top, pupBottom: pup.bottom, ansTop: ans && ans.height ? ans.top : null, scrolled: window.scrollY, over: document.documentElement.scrollWidth - window.innerWidth };
      });
      const at = `${game}.${level}`;
      expect(m.scrolled, `${at}: the page has not been scrolled`).toBe(0);
      expect(m.fbTop, at).toBeGreaterThanOrEqual(0);
      expect(m.pupTop, at).toBeGreaterThanOrEqual(0);
      expect(m.fbBottom, `${at}: what Oreo says ends on the screen`).toBeLessThanOrEqual(667);
      expect(m.pupBottom, `${at}: Oreo is on the screen`).toBeLessThanOrEqual(667);
      if (m.ansTop !== null) expect(m.ansTop, `${at}: the answers are under what Oreo says`).toBeGreaterThanOrEqual(m.fbBottom - 1);
      expect(m.over, at).toBeLessThanOrEqual(0);
    }
  }
  expect(seen).toBeGreaterThan(60);
});

test('a question with no picture leaves no gap above the answers', async ({ page }) => {
  await page.setViewportSize(SIZES[0]!);
  for (const at of ['sums.3', 'more.6', 'hear.2']) {
    await page.goto(`/#try=${at}`);
    await page.reload();
    await expect(page.locator('.card.game')).toBeVisible();
    const empty = await page.locator('.card.game .stage').evaluateAll((all) => all.filter((s) => !s.children.length && !s.textContent!.trim()).map((s) => s.getBoundingClientRect().height));
    for (const h of empty) expect(h, at).toBe(0);
  }
});

test('the child’s screens have no squared paper and no dark outline round a card', async ({ page }) => {
  await seed(page, { doneOn: day(), rewards: { treasures: { welcome: 'bowl' }, tricks: {}, awards: {}, lastOn: day() } });
  const INK = 'rgb(27, 42, 74)';
  const look = () => page.evaluate((ink) => ({
    paper: getComputedStyle(document.body).backgroundImage,
    outlined: [...document.querySelectorAll('.card, .today, .machine, .station, .goalchip, .plot > summary, .thing, .trickbtn, .store, .stone')]
      .filter((e) => (e as HTMLElement).offsetParent)
      .filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderTopWidth) > 0 && c.borderTopColor === ink; })
      .map((e) => e.className),
  }), INK);
  await page.goto('/');
  expect(await look()).toEqual({ paper: 'none', outlined: [] });
  await openThings(page);
  expect(await look()).toEqual({ paper: 'none', outlined: [] });
  await backHome(page);
  await openPath(page);
  expect(await look()).toEqual({ paper: 'none', outlined: [] });
  await backHome(page);
  await page.getByRole('button', { name: 'Play together' }).click();
  expect(await look()).toEqual({ paper: 'none', outlined: [] });
  await page.goto('/#try=sums.1');
  await page.reload();
  await expect(page.locator('.card.game')).toBeVisible();
  expect(await look()).toEqual({ paper: 'none', outlined: [] });
});

test('setting up: the pictures and the stage cards fill the width in an even grid', async ({ page }) => {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');
    await expect(page.locator('.setup .friends')).toBeVisible();
    for (const grid of ['.friends', '.stages']) {
      const m = await page.locator(`.setup ${grid}`).evaluate((el) => {
        const r = el.getBoundingClientRect(), kids = [...el.children].map((k) => k.getBoundingClientRect());
        const rows = new Map<number, DOMRect[]>();
        for (const k of kids) rows.set(Math.round(k.top), [...(rows.get(Math.round(k.top)) ?? []), k]);
        const lines = [...rows.values()];
        return { left: r.left, right: r.right, rows: lines.map((l) => ({ n: l.length, left: Math.min(...l.map((k) => k.left)), right: Math.max(...l.map((k) => k.right)) })), widths: [...new Set(kids.map((k) => Math.round(k.width)))] };
      });
      const what = `${grid} at ${size.width} px`;
      expect(m.widths.length, `${what}: every card is the same width`).toBe(1);
      // Every row starts at the left edge; every full row ends at the right edge.
      const full = Math.max(...m.rows.map((r) => r.n));
      for (const r of m.rows) {
        expect(Math.abs(r.left - m.left), what).toBeLessThan(1);
        if (r.n === full) expect(Math.abs(r.right - m.right), what).toBeLessThan(1);
      }
      expect(m.rows.filter((r) => r.n !== full).length, `${what}: at most the last row is short`).toBeLessThanOrEqual(1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('home always shows where she is on the path: her stone with Oreo’s paw, the next two, the part and how far along', async ({ page }) => {
  // Stage 2, in the middle of a part: one stone done, on the second of four.
  await seed(page, { stage: 2, lessons: { 's2-count': mastered() } });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto('/');
    const what = `${size.width} x ${size.height}`;
    const strip = page.getByTestId('home-path');
    await expect(strip).toBeVisible();
    await expect(strip).toHaveAccessibleName('The path. Tens and ones, stone 2 of 4');
    await expect(strip.locator('.pathwhere strong')).toHaveText('Tens and ones');
    await expect(strip.locator('.pathwhere span')).toHaveText('stone 2 of 4');
    // Every stone of her part, in order: the one she has finished with a tick, hers with the paw, the two ahead pale.
    await expect(strip.locator('.mini')).toHaveCount(4);
    expect(await strip.locator('.mini').evaluateAll((all) => all.map((m) => (m as HTMLElement).dataset.kind))).toEqual(['done', 'here', 'ahead', 'ahead']);
    await expect(strip.locator('.mini.here .ic')).toHaveCount(1);
    await expect(strip.locator('.mini.done .ic.tick')).toHaveCount(1);
    await expect(strip.locator('.mini.ahead .ic')).toHaveCount(0);
    await expect.poll(() => strip.locator('img').evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
    const m = await strip.evaluate((el) => { const r = el.getBoundingClientRect(), h = el.querySelector('.mini.here')!.getBoundingClientRect(), o = el.querySelector('.mini.ahead')!.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, here: h.width, other: o.width }; });
    expect(m.here, what).toBeGreaterThan(m.other); // her stone is the big one
    expect(m.top, what).toBeGreaterThanOrEqual(0);
    expect(m.bottom, what).toBeLessThanOrEqual(size.height);
    expect(m.left, what).toBeGreaterThanOrEqual(0);
    expect(m.right, what).toBeLessThanOrEqual(size.width);
    expect(m.h, what).toBeGreaterThanOrEqual(56);
    // It covers neither Oreo nor the button, and home is still one screen.
    const over = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const s = box('[data-testid=home-path]'), hit = (b: DOMRect) => !(b.left >= s.right || b.right <= s.left || b.top >= s.bottom || b.bottom <= s.top);
      return [hit(box('.bigpup')), hit(box('.next.big')), hit(box('.hometop .whoami')), hit(box('[data-testid=home-goal]'))];
    });
    expect(over, what).toEqual([false, false, false, false]);
    expect(await oneScreen(page), what).toBe(true);
  }
  // A tap opens the path, before today's games are done: it can be looked at, and nothing on it can be played yet.
  await page.getByTestId('home-path').click();
  const garden = page.getByTestId('garden');
  await expect(garden).toBeVisible();
  await expect(garden.locator('.plot[data-here=true] > summary')).toContainText('Tens and ones: 4 stones');
  await expect(garden.locator('.plot[data-here=true] .stone[data-next]')).toHaveCount(1);
  expect(await garden.locator('.plot[data-here=true] .stone').evaluateAll((all) => all.filter((s) => !(s as HTMLButtonElement).disabled && !(s as HTMLElement).dataset.locked).length)).toBe(0);
  await backHome(page);
});

test('the strip at the end of a part shows every stone of it, and after today’s games it is still there', async ({ page }) => {
  const first = UNITS.find((u) => u.stage === 1)!;
  // On the last stone of the first part: no stone of this part comes after it.
  await seed(page, { doneOn: day(), lessons: Object.fromEntries(first.lessons.slice(0, -1).map((l) => [l.id, mastered()])), rewards: { treasures: { welcome: 'bowl' }, tricks: {}, awards: {}, lastOn: day() } });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(page.getByTestId('home')).toHaveAttribute('data-done', 'true');
    const strip = page.getByTestId('home-path'), n = first.lessons.length;
    await expect(strip.locator('.pathwhere span')).toHaveText(`stone ${n} of ${n}`);
    await expect(strip.locator('.pathwhere strong')).toHaveText(first.title);
    // Every stone of the part is drawn: the finished ones and hers, the last.
    await expect(strip.locator('.mini')).toHaveCount(n);
    await expect(strip.locator('.mini.done')).toHaveCount(n - 1);
    await expect(strip.locator('.mini').last()).toHaveClass(/here/);
    expect(await oneScreen(page), `${size.width} x ${size.height}`).toBe(true);
  }
  // After today's games the stones she has passed can be played from the path.
  await page.getByTestId('home-path').click();
  await expect(page.getByTestId('garden').locator(`[data-lesson=${first.lessons[0]!.id}]`)).toBeEnabled();
});

test('who is going to play: the animal pictures are at least 88 px at every width, in a grid that fills the card', async ({ page }) => {
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');
    const grid = page.locator('.setup .friends');
    await expect(grid.locator('.friendbtn')).toHaveCount(9);
    await expect.poll(() => grid.locator('img').evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
    const m = await grid.evaluate((el) => {
      const r = el.getBoundingClientRect(), card = el.closest('form')!.getBoundingClientRect();
      const pics = [...el.querySelectorAll('img')].map((i) => i.getBoundingClientRect()), btns = [...el.querySelectorAll('.friendbtn')].map((b) => b.getBoundingClientRect());
      const first = btns.filter((b) => Math.abs(b.top - btns[0]!.top) < 1);
      return { pics: pics.map((p) => [p.width, p.height]), across: first.length, left: first[0]!.left - r.left, right: r.right - first[first.length - 1]!.right, gridW: r.width, cardW: card.width, inside: btns.every((b, i) => pics[i]!.left >= b.left - 0.5 && pics[i]!.right <= b.right + 0.5 && pics[i]!.top >= b.top - 0.5 && pics[i]!.bottom <= b.bottom + 0.5) };
    });
    for (const [w, h] of m.pics) {
      expect(w, `picture width at ${width} px`).toBeGreaterThanOrEqual(88);
      expect(h, `picture height at ${width} px`).toBeGreaterThanOrEqual(88);
    }
    expect(m.inside, `each picture inside its button at ${width} px`).toBe(true);
    // The grid fills the card from edge to edge: three across on a phone, more on a wider screen, never more than nine.
    expect(m.across, `across at ${width} px`).toBe(width < 560 ? 3 : 5);
    expect(m.left).toBeLessThan(1);
    expect(m.right).toBeLessThan(1);
    expect(m.gridW).toBeGreaterThan(m.cardW - 48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('on a laptop the setup and starting-check cards are centred and no wider than about 560 px; Start is the big button, the skip a small one under it', async ({ page }) => {
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(() => localStorage.setItem('tens-and-ones.settings', JSON.stringify({ soundOff: true })));
    await page.goto('/');
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k !== 'tens-and-ones.settings') localStorage.removeItem(k); });
    await page.goto('/');
    const card = page.locator('.setup form');
    const c = (await card.boundingBox())!;
    expect(c.width, `card at ${width} px`).toBeLessThanOrEqual(580);
    if (width > 600) expect(c.width).toBeGreaterThan(500);
    expect(Math.abs(c.x + c.width / 2 - width / 2), `centred at ${width} px`).toBeLessThan(2);
    // The nickname field and the stage cards fill the card.
    const inner = await card.evaluate((el) => { const s = getComputedStyle(el); return el.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth); });
    expect(Math.abs((await page.getByLabel('A nickname').boundingBox())!.width - inner)).toBeLessThan(2);
    expect(Math.abs((await page.locator('.setup .stages').boundingBox())!.width - inner)).toBeLessThan(2);
    const stages = await page.locator('.stagebtn').evaluateAll((all) => all.map((b) => b.getBoundingClientRect()).map((r) => [Math.round(r.width), Math.round(r.top)]));
    expect(stages[0]).toEqual(stages[1]); // two equal cards side by side
    // The starting check.
    await page.getByLabel('A nickname').fill('Amani');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    const check = page.getByTestId('startcheck');
    await expect(check).toBeVisible();
    const k = (await check.boundingBox())!;
    expect(k.width, `starting check at ${width} px`).toBeLessThanOrEqual(580);
    expect(Math.abs(k.x + k.width / 2 - width / 2)).toBeLessThan(2);
    const start = (await check.getByRole('button', { name: 'Start', exact: true }).boundingBox())!, skip = (await check.getByRole('button', { name: /skip/ }).boundingBox())!;
    expect(start.height).toBeGreaterThanOrEqual(72);
    expect(start.width).toBeGreaterThan(skip.width * 0.9);
    expect(start.height).toBeGreaterThan(skip.height * 1.5); // the big one
    expect(skip.y, 'the skip is under Start, not beside it').toBeGreaterThanOrEqual(start.y + start.height);
    expect(Math.abs(start.x + start.width / 2 - (skip.x + skip.width / 2))).toBeLessThan(2);
    const sizes = await check.locator('.checkgo button').evaluateAll((all) => all.map((b) => parseFloat(getComputedStyle(b).fontSize)));
    expect(sizes[0]!).toBeGreaterThan(sizes[1]! * 1.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await check.getByRole('button', { name: /skip/ }).click();
    await expect(page.getByTestId('home')).toBeVisible();
  }
});

test('the path strip draws every stone of her part: as many as its text says, for every part, and all of them fit at 375 px', async ({ browser }, info) => {
  test.setTimeout(240_000);
  // For each stage a child starts in: she stands in each part of her path in turn, on its first, a middle and its last stone.
  const seen = new Map<string, number>();
  for (const stage of [1, 2] as const) {
    const parts = UNITS.filter((u) => (stage === 1 ? true : u.stage === 2 || u.stretch) && u.lessons.length > 0);
    const before: string[] = stage === 2 ? UNITS.filter((u) => u.stage === 1 && !u.stretch).flatMap((u) => u.lessons.map((l) => l.id)) : [];
    for (const unit of parts) {
      for (const k of [...new Set([0, Math.floor(unit.lessons.length / 2), unit.lessons.length - 1])]) {
        const page = await (await browser.newContext({ viewport: { width: 375, height: 667 }, baseURL: info.project.use.baseURL })).newPage();
        // Everything else on her path is mastered, so that her next stone is in this part, whatever the order of the path.
        const done = [...before, ...parts.filter((u) => u !== unit).flatMap((u) => u.lessons.map((l) => l.id)), ...unit.lessons.slice(0, k).map((l) => l.id)];
        await seed(page, { stage, soundOff: true, lessons: Object.fromEntries(done.map((id) => [id, mastered()])) });
        await page.goto('/');
        const strip = page.getByTestId('home-path');
        await expect(strip).toBeVisible();
        const m = await strip.evaluate((el) => {
          const minis = [...el.querySelectorAll('.mini')], r = el.getBoundingClientRect(), text = el.querySelector('.pathwhere span')!.textContent!;
          const boxes = minis.map((x) => x.getBoundingClientRect());
          return {
            part: (el as HTMLElement).dataset.part!, text, kinds: minis.map((x) => (x as HTMLElement).dataset.kind), ids: minis.map((x) => (x as HTMLElement).dataset.stone),
            inside: boxes.every((b) => b.left >= r.left - 0.5 && b.right <= r.right + 0.5 && b.top >= r.top - 0.5 && b.bottom <= r.bottom + 0.5),
            smallest: Math.min(...boxes.map((b) => b.width)), apart: boxes.every((b, i) => i === 0 || b.left >= boxes[i - 1]!.right - 0.5),
            here: boxes[minis.findIndex((x) => x.classList.contains('here'))]?.width ?? 0, other: Math.max(0, ...boxes.filter((_, i) => !minis[i]!.classList.contains('here')).map((b) => b.width)),
            name: el.querySelector('.pathwhere strong')!.getBoundingClientRect().width, stripRight: r.right, page: document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight,
          };
        });
        const t = /^stone (\d+) of (\d+)$/.exec(m.text)!;
        const what = `stage ${stage}, ${unit.id}, after ${k} of its stones: ${m.part} "${m.text}"`;
        const part = UNITS.find((u) => u.id === m.part)!;
        // The stones drawn are as many as the text says, and they are the stones of that part, in order.
        expect(m.kinds.length, what).toBe(Number(t[2]));
        expect(m.ids, what).toEqual(part.lessons.filter((l) => m.ids.includes(l.id)).map((l) => l.id));
        expect(m.ids.length, what).toBe(new Set(m.ids).size);
        // Finished stones, then hers, then the ones ahead; hers is the one the text counts to.
        expect(m.kinds.indexOf('here'), what).toBe(Number(t[1]) - 1);
        expect(m.kinds.filter((x) => x === 'here'), what).toHaveLength(1);
        expect(m.kinds.slice(0, Number(t[1]) - 1).every((x) => x === 'done'), what).toBe(true);
        expect(m.kinds.slice(Number(t[1])).every((x) => x === 'ahead'), what).toBe(true);
        // All of them fit on a 375 px phone: shrunk if need be, none left out, none on top of another, hers the largest.
        expect(m.inside, what).toBe(true);
        expect(m.apart, what).toBe(true);
        expect(m.smallest, what).toBeGreaterThanOrEqual(12);
        if (m.kinds.length > 1) expect(m.here, what).toBeGreaterThan(m.other);
        expect(m.name, what).toBeGreaterThan(60); // the name of the part is still there to read
        expect(m.stripRight, what).toBeLessThanOrEqual(375);
        expect(m.page, what).toBe(true); // home is still one screen
        seen.set(`${stage} ${m.part}`, Number(t[2]));
        await page.context().close();
      }
    }
    // Every part of her path has been stood in.
    expect([...seen.keys()].filter((x) => x.startsWith(`${stage} `)).length, `parts seen for a stage ${stage} child`).toBe(parts.length);
  }
  // The longest part is long enough to need smaller stones.
  expect(Math.max(...seen.values())).toBeGreaterThanOrEqual(5);
});
