import { expect, test } from '@playwright/test';
import { answerRight } from '../e2e/helpers';
import { addChild, address, API, askForAccount, askToSignIn, codeFor, device, fits, inStep, invite, linkFor, mailsTo, openLink, openParents, passGate, savedChild, serverDoc, sql, stored } from './helpers';

/** One round of today's games, every answer right. Leaves her on the end card. */
async function playARound(page: import('@playwright/test').Page, pick?: string) {
  await page.getByRole('button', { name: /Play today’s games|Play again anyway/ }).click();
  if (await page.getByTestId('choice').count()) await page.getByTestId('choice').locator(pick ? `[data-lesson=${pick}]` : '[data-lesson]').first().click();
  const n = await page.locator('.dots > span').count();
  for (let i = 0; i < n; i++) await answerRight(page);
  await expect(page.getByTestId('end')).toBeVisible();
  return n;
}

test('a parent creates an account, the child’s progress goes to it, and it is there on a second device @both', async ({ browser }) => {
  test.setTimeout(180_000);
  const email = address(), code = invite();
  const phone = await device(browser, test.info().project.name === 'laptop' ? { width: 1280, height: 800 } : undefined);
  const page = phone.page;
  await page.goto('/');
  await addChild(page, 'Amani');
  const bones = await playARound(page, 's1-count');
  await page.getByTestId('end').getByRole('button', { name: /Keep going|Back to the start/ }).click();
  await page.getByRole('button', { name: '← Home' }).click().catch(() => {});

  // Until a parent chooses to sign in, the app has talked to nobody.
  await openParents(page);
  await expect(page.getByTestId('p-account')).toHaveAttribute('data-status', 'out');
  await expect(page.getByTestId('p-where')).toContainText('Saved on this device only');
  expect(phone.out).toEqual([]);

  // Creating an account: email and invite code, then one screen that says what is stored, with a box that is not ticked.
  const acc = page.getByTestId('p-account');
  await acc.getByRole('button', { name: 'Create an account' }).click();
  await expect(acc.getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.getByTestId('acc-email-in').fill(email);
  await page.getByTestId('acc-code').fill(code.toLowerCase()); // she may type it in small letters
  await acc.getByRole('button', { name: 'Next' }).click();
  // The wording is the one in docs/data-protection.md, word for word.
  const consent = page.getByTestId('acc-consent');
  await expect(consent.locator('h3')).toHaveText('Before your account is made');
  await expect(consent.locator('p').nth(0)).toHaveText('We store your email address, so that you can sign in, and for each child the nickname, the animal picture, the stage and the progress in the lessons (which lessons, right or wrong, how long an answer took, and when). We use it only to teach your child and to show you how she is getting on.');
  await expect(consent.locator('p').nth(1)).toHaveText('It is kept on a server in Frankfurt, Germany, so that the progress follows your child to any device. The sign-in email is delivered by a mail service in the United States, which is given your email address for that and nothing else. Nothing is used for advertising, and nothing is sold or passed on.');
  await expect(consent.locator('p').nth(2)).toHaveText('You can see it, download it and delete it at any time, here in the grown-ups’ area. Deleting your account takes back your agreement. Without an account the app works on this device alone.');
  await expect(consent.locator('label.agree')).toHaveText([
    'I am an adult and this child’s parent or guardian, and I agree to this being stored for my child.',
    'I agree that it is kept outside Kenya, in Germany and, for the sign-in email, in the United States.',
  ]);
  // Two boxes, neither ticked for her, and both needed.
  const send = acc.getByRole('button', { name: 'Send me the sign-in code' });
  await expect(page.getByTestId('acc-agree')).not.toBeChecked();
  await expect(page.getByTestId('acc-abroad')).not.toBeChecked();
  await expect(send).toBeDisabled();
  await page.getByTestId('acc-agree').check();
  await expect(send).toBeDisabled();
  await page.getByTestId('acc-agree').uncheck();
  await page.getByTestId('acc-abroad').check();
  await expect(send).toBeDisabled();
  await fits(page);
  expect(phone.out).toEqual([]); // still nothing: she has not agreed yet
  await page.getByTestId('acc-agree').check();
  await acc.getByRole('button', { name: 'Send me the sign-in code' }).click();
  await expect(page.getByTestId('acc-sent')).toContainText(`We sent an email to ${email}. Type the six-digit code from it here. You can also open the link in the email.`);
  // Only now, and only to the app's own server.
  expect(phone.out.length).toBeGreaterThan(0);
  expect(phone.out.every((u) => u.startsWith(API))).toBe(true);
  expect(stored(email)).toMatchObject({ families: 0, children: 0 }); // nothing about the family before the link is opened

  // She opens the link: signed in, the family is made with her code and her consent, and she is asked about the child on the device.
  await page.goto(await linkFor(email));
  await expect(page.getByTestId('account-screen')).toBeVisible();
  await expect(acc).toHaveAttribute('data-status', 'in', { timeout: 15_000 });
  await expect(page.getByTestId('acc-email')).toHaveText(`Signed in as ${email}.`);
  expect(sql(`select f.consent_version || '|' || f.invite_code from public.families f join auth.users u on u.id = f.id where u.email = '${email}'`)).toBe(`2026-11-24|${code}`);
  const ask = page.getByTestId('acc-ask');
  await expect(ask).toContainText('Amani is on this device only. Keep this progress in your account?');
  expect(stored(email)).toMatchObject({ families: 1, children: 0, progress: 0 }); // not sent before she says yes
  await fits(page);
  await ask.getByRole('button', { name: 'Yes, keep it in my account' }).click();
  await expect(ask).toHaveCount(0);
  await expect(page.getByTestId('acc-sync')).toHaveText('Your account is up to date with this device.');
  expect(stored(email)).toEqual({ users: 1, families: 1, children: 1, progress: 1 });
  expect(serverDoc(email, 'Amani').bones).toBe(bones);
  expect(phone.out.every((u) => u.startsWith(API))).toBe(true); // no other third party, ever

  // The child goes on as always: she taps nothing new and sees no sign-in.
  await page.getByRole('button', { name: /← Home/ }).click();
  await expect(page.getByTestId('today-text')).toBeVisible();
  await expect(page.getByTestId('store')).toHaveAttribute('aria-label', `${bones} bones`);

  // A second device, with nothing on it: the parent signs in from the first screen, and the child is there with her progress.
  const tablet = await device(browser);
  const t = tablet.page;
  await t.goto('/');
  expect(tablet.out).toEqual([]);
  await t.getByTestId('way-signin').click();
  await passGate(t);
  const sent = Date.now();
  await askToSignIn(t, email);
  await openLink(t, email, sent - 2000);
  await expect(t.getByTestId('acc-ask')).toHaveCount(0);
  await t.getByRole('button', { name: /← (Home|Back)/ }).click();
  await expect(t.getByTestId('today-text')).toBeVisible({ timeout: 15_000 });
  await expect(t.getByTestId('store')).toHaveAttribute('aria-label', `${bones} bones`);
  expect((await savedChild(t, 'Amani'))!.child.lessons['s1-count']!.step).toBeGreaterThan(0);

  // She plays a round on the tablet: the phone has it the next time it is looked at.
  const more = await playARound(t);
  await t.getByTestId('end').getByRole('button', { name: /Keep going|Back to the start/ }).click();
  await inStep(t);
  expect(serverDoc(email, 'Amani').bones).toBe(bones + more);
  await page.reload();
  await expect(page.getByTestId('store')).toHaveAttribute('aria-label', `${bones + more} bones`, { timeout: 15_000 });
  expect(phone.errors.concat(tablet.errors)).toEqual([]);
  expect(await mailsTo(email)).toBe(2); // the two sign-in links, and no other message
  await phone.ctx.close();
  await tablet.ctx.close();
});

/** A parent with an account and one child, signed in on a device. */
async function family(browser: import('@playwright/test').Browser, child = 'Amani') {
  const email = address(), d = await device(browser);
  await d.page.goto('/');
  await addChild(d.page, child);
  await openParents(d.page);
  await askForAccount(d.page, email, invite());
  await openLink(d.page, email);
  await d.page.getByTestId('acc-ask').getByRole('button', { name: 'Yes, keep it in my account' }).click();
  await expect(d.page.getByTestId('acc-ask')).toHaveCount(0);
  await inStep(d.page);
  await d.page.getByRole('button', { name: /← Home/ }).click();
  return { email, ...d };
}
/** The same parent on another device. */
async function secondDevice(browser: import('@playwright/test').Browser, email: string) {
  const d = await device(browser);
  await d.page.goto('/');
  await d.page.getByTestId('way-signin').click();
  await passGate(d.page);
  const sent = Date.now();
  await askToSignIn(d.page, email);
  await openLink(d.page, email, sent - 2000);
  await d.page.getByRole('button', { name: /← (Home|Back)/ }).click();
  await expect(d.page.getByTestId('today-text')).toBeVisible({ timeout: 15_000 });
  return d;
}
const bonesOf = async (page: import('@playwright/test').Page) => Number((await page.getByTestId('store').getAttribute('aria-label'))!.split(' ')[0]);

test('both devices play offline, then come online: merged by lesson, with the bones of both', async ({ browser }) => {
  test.setTimeout(240_000);
  const phone = await family(browser);
  const tablet = await secondDevice(browser, phone.email);

  // No network on either. The app goes on exactly as before: she plays, and nothing is said about the network.
  await phone.ctx.setOffline(true);
  await tablet.ctx.setOffline(true);
  const onPhone = await playARound(phone.page, 's1-count');
  await expect(phone.page.getByTestId('end')).not.toContainText(/connection|server|account/i);
  await phone.page.getByTestId('end').getByRole('button', { name: /Keep going|Back to the start/ }).click();
  await phone.page.getByRole('button', { name: '← Home' }).click().catch(() => {});
  const onTablet = await playARound(tablet.page, 's1-see');
  await tablet.page.getByTestId('end').getByRole('button', { name: /Keep going|Back to the start/ }).click();
  await tablet.page.getByRole('button', { name: '← Home' }).click().catch(() => {});
  expect(await bonesOf(phone.page)).toBe(onPhone);
  expect(await bonesOf(tablet.page)).toBe(onTablet);
  const lessonsPhone = Object.keys((await savedChild(phone.page, 'Amani'))!.child.lessons);
  const lessonsTablet = Object.keys((await savedChild(tablet.page, 'Amani'))!.child.lessons);
  expect(lessonsPhone).not.toEqual(lessonsTablet); // each played a lesson the other did not
  expect(serverDoc(phone.email, 'Amani').bones).toBe(0);
  // In the grown-ups' area it says so plainly; the child sees nothing of it.
  await openParents(phone.page);
  await expect(phone.page.getByTestId('acc-sync')).toContainText(/safe on this device|Saving to your account/);
  await phone.page.getByRole('button', { name: '← Home' }).click();

  // Online again: each sends its own and fetches the other's.
  await phone.ctx.setOffline(false);
  await phone.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await inStep(phone.page);
  await tablet.ctx.setOffline(false);
  await tablet.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await inStep(tablet.page);
  await expect.poll(() => bonesOf(tablet.page), { timeout: 15_000 }).toBe(onPhone + onTablet);
  await phone.page.reload();
  await expect(phone.page.getByTestId('store')).toHaveAttribute('aria-label', `${onPhone + onTablet} bones`, { timeout: 15_000 });
  const merged = serverDoc(phone.email, 'Amani');
  expect(merged.bones).toBe(onPhone + onTablet);
  expect(Object.keys(merged.child.lessons).sort()).toEqual([...new Set([...lessonsPhone, ...lessonsTablet])].sort());
  expect(merged.attempts).toHaveLength(onPhone + onTablet);
  for (const d of [phone, tablet]) {
    const s = (await savedChild(d.page, 'Amani'))!;
    expect(Object.keys(s.child.lessons).sort()).toEqual(Object.keys(merged.child.lessons).sort());
    expect(s.bones).toBe(onPhone + onTablet);
  }
  expect(phone.errors.concat(tablet.errors)).toEqual([]);
  await phone.ctx.close();
  await tablet.ctx.close();
});

test('deleting the account leaves nothing on the server; the app goes on, on the device alone', async ({ browser }) => {
  test.setTimeout(120_000);
  const d = await family(browser);
  const tablet = await secondDevice(browser, d.email);
  expect(stored(d.email)).toEqual({ users: 1, families: 1, children: 1, progress: 1 });
  await openParents(d.page);
  const acc = d.page.getByTestId('p-account');
  await acc.getByRole('button', { name: 'Delete my account' }).click();
  await expect(acc.getByRole('button', { name: 'Keep my account' })).toBeVisible(); // she is asked first
  await d.page.getByTestId('acc-delete-yes').click();
  await expect(acc).toHaveAttribute('data-status', 'out');
  await expect(d.page.getByTestId('acc-msg')).toContainText('Your account and everything in it are deleted.');
  expect(stored(d.email)).toEqual({ users: 0, families: 0, children: 0, progress: 0 });
  expect(Number(sql(`select count(*) from auth.identities i where i.email = '${d.email}'`))).toBe(0);
  // The device no longer holds her sign-in, and the child is still here to play, device-only.
  expect(await d.page.evaluate(() => [localStorage.getItem('tens-and-ones.auth'), localStorage.getItem('tens-and-ones.sync')])).toEqual([null, null]);
  await d.page.getByRole('button', { name: '← Home' }).click();
  await expect(d.page.getByTestId('today-text')).toBeVisible();
  const before = d.out.length;
  await playARound(d.page);
  await d.page.waitForTimeout(2500);
  expect(d.out.length).toBe(before); // and not one more request to the server
  // The other device, still signed in: it keeps the child (the account is gone, she was not "removed"), and stops syncing.
  await tablet.page.reload();
  await expect(tablet.page.getByTestId('today-text')).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => tablet.page.evaluate(() => localStorage.getItem('tens-and-ones.sync')), { timeout: 15_000 }).toBeNull();
  expect(await savedChild(tablet.page, 'Amani')).not.toBeNull();
  await playARound(tablet.page);
  await tablet.page.waitForTimeout(2500);
  expect(stored(d.email)).toEqual({ users: 0, families: 0, children: 0, progress: 0 });
  await tablet.ctx.close();
  await d.ctx.close();
});

test('removing a child deletes her on the server and on the other device', async ({ browser }) => {
  test.setTimeout(180_000);
  const phone = await family(browser);
  // A second child, added while signed in: she goes to the account without a question.
  await openParents(phone.page);
  await phone.page.getByTestId('p-children').getByRole('button', { name: 'Add a child' }).click();
  await addChild(phone.page, 'Baraka', 'lion');
  await inStep(phone.page);
  expect(stored(phone.email)).toMatchObject({ children: 2, progress: 2 });
  // The tablet signs in: with two children it asks who is playing.
  const tablet = await device(browser);
  await tablet.page.goto('/');
  await tablet.page.getByTestId('way-signin').click();
  await passGate(tablet.page);
  const sent = Date.now();
  await askToSignIn(tablet.page, phone.email);
  await openLink(tablet.page, phone.email, sent - 2000);
  await tablet.page.getByRole('button', { name: /← (Home|Back)/ }).click();
  await expect(tablet.page.getByRole('button', { name: /Amani/ })).toBeVisible({ timeout: 15_000 });
  await expect(tablet.page.getByRole('button', { name: /Baraka/ })).toBeVisible();

  // On the phone Baraka is the one playing: remove him.
  await openParents(phone.page);
  await expect(phone.page.getByTestId('p-where')).toContainText('Removing a child deletes her from your account too.');
  await phone.page.getByRole('button', { name: 'Remove Baraka' }).click();
  await phone.page.getByRole('button', { name: 'Yes, remove Baraka and everything saved' }).click();
  await inStep(phone.page);
  expect(stored(phone.email)).toMatchObject({ children: 1, progress: 1 });
  expect(sql(`select string_agg(c.nickname, ',') from public.children c join auth.users u on u.id = c.family_id where u.email = '${phone.email}'`)).toBe('Amani');
  // The tablet: the next time it looks, he is gone there too, and Amani is simply the one playing.
  await tablet.page.reload();
  await expect(tablet.page.getByTestId('today-text')).toBeVisible({ timeout: 15_000 });
  expect(await savedChild(tablet.page, 'Baraka')).toBeNull();
  expect(await savedChild(tablet.page, 'Amani')).not.toBeNull();
  await inStep(tablet.page);
  expect(stored(phone.email)).toMatchObject({ children: 1, progress: 1 }); // and he does not come back from the tablet
  await phone.ctx.close();
  await tablet.ctx.close();
});

test('a wrong or used-up invite code makes no family; the parent can go on without an account', async ({ browser }) => {
  test.setTimeout(120_000);
  const d = await device(browser), email = address();
  const used = invite(1);
  sql(`update private.invite_codes set used = 1 where code = '${used}'`);
  await d.page.goto('/');
  await addChild(d.page, 'Amani');
  await openParents(d.page);
  await askForAccount(d.page, email, used);
  await d.page.goto(await linkFor(email));
  // Signed in, but there is no family, so nothing can be stored for her.
  const acc = d.page.getByTestId('p-account');
  await expect(acc).toHaveAttribute('data-status', 'join', { timeout: 15_000 });
  await expect(d.page.getByTestId('acc-msg')).toHaveText('This invite code is not valid, or it has been used already. Check it, or ask the person who gave it to you for a new one.');
  expect(stored(email)).toMatchObject({ families: 0, children: 0, progress: 0 });
  // A made-up code: the same. The box has to be ticked again, and is not ticked for her.
  await expect(d.page.getByTestId('acc-agree')).not.toBeChecked();
  await expect(d.page.getByTestId('acc-abroad')).not.toBeChecked();
  await d.page.getByTestId('acc-code').fill('NOPE1234');
  await d.page.getByTestId('acc-agree').check();
  await expect(acc.getByRole('button', { name: 'Create my account' })).toBeDisabled(); // both boxes here too
  await d.page.getByTestId('acc-abroad').check();
  await acc.getByRole('button', { name: 'Create my account' }).click();
  await expect(d.page.getByTestId('acc-msg')).toHaveText('This invite code is not valid, or it has been used already. Check it, or ask the person who gave it to you for a new one.');
  expect(stored(email)).toMatchObject({ families: 0 });
  // A good code now: she is in.
  const good = invite();
  await d.page.getByTestId('acc-code').fill(good);
  await acc.getByRole('button', { name: 'Create my account' }).click();
  await expect(acc).toHaveAttribute('data-status', 'in', { timeout: 15_000 });
  expect(stored(email)).toMatchObject({ families: 1 });
  expect(sql(`select used from private.invite_codes where code = '${good}'`)).toBe('1');
  await d.ctx.close();

  // Another parent with a wrong code chooses to go on without an account: signed out, the child plays on the device.
  const e = await device(browser), email2 = address();
  await e.page.goto('/');
  await addChild(e.page, 'Zuri');
  await openParents(e.page);
  await askForAccount(e.page, email2, 'WRONG999');
  await e.page.goto(await linkFor(email2));
  await expect(e.page.getByTestId('p-account')).toHaveAttribute('data-status', 'join', { timeout: 15_000 });
  await e.page.getByTestId('p-account').getByRole('button', { name: 'Use without an account' }).click();
  // She is back where the app starts, signed out.
  await expect(e.page.getByTestId('today-text')).toBeVisible();
  await expect.poll(() => e.page.evaluate(() => localStorage.getItem('tens-and-ones.auth'))).toBeNull();
  await openParents(e.page);
  await expect(e.page.getByTestId('p-account')).toHaveAttribute('data-status', 'out');
  expect(stored(email2)).toMatchObject({ families: 0, children: 0 });
  await e.ctx.close();
});

test('“keep this progress?”: no leaves the child on this device only, and she is never sent', async ({ browser }) => {
  test.setTimeout(120_000);
  const d = await device(browser), email = address();
  await d.page.goto('/');
  await addChild(d.page, 'Amani');
  await openParents(d.page);
  await askForAccount(d.page, email, invite());
  await openLink(d.page, email);
  await d.page.getByTestId('acc-ask').getByRole('button', { name: 'Leave it on this device only' }).click();
  await expect(d.page.getByTestId('acc-ask')).toHaveCount(0);
  await d.page.getByRole('button', { name: /← Home/ }).click();
  await playARound(d.page);
  await d.page.waitForTimeout(2500);
  expect(stored(email)).toEqual({ users: 1, families: 1, children: 0, progress: 0 });
  await d.page.reload();
  await openParents(d.page);
  await expect(d.page.getByTestId('acc-ask')).toHaveCount(0); // asked once
  await expect(d.page.getByTestId('p-account')).toHaveAttribute('data-status', 'in');
  await d.ctx.close();
});

test('signed in: download everything stored, sign out, and the privacy page @both', async ({ browser }) => {
  test.setTimeout(120_000);
  const d = await family(browser);
  const other = await family(browser, 'Zuri'); // another family, to see that none of it is in the file
  await other.ctx.close();
  await openParents(d.page);
  const acc = d.page.getByTestId('p-account');
  const [file] = await Promise.all([d.page.waitForEvent('download'), acc.getByRole('button', { name: 'Download everything stored' }).click()]);
  expect(file.suggestedFilename()).toBe('pawstep-my-family.json');
  const stream = await file.createReadStream();
  let text = '';
  for await (const chunk of stream) text += chunk;
  const all = JSON.parse(text) as { email: string; family: { consent_at: string; consent_version: string }; children: { nickname: string }[]; progress: { doc: { profile: { nickname: string } } }[] };
  expect(all.email).toBe(d.email);
  expect(all.family.consent_version).toBe('2026-11-24');
  expect(text).toContain('Everything stored about your family in Pawstep');
  expect(Date.parse(all.family.consent_at)).toBeGreaterThan(Date.now() - 600_000);
  expect(all.children.map((c) => c.nickname)).toEqual(['Amani']);
  expect(all.progress.map((p) => p.doc.profile.nickname)).toEqual(['Amani']);
  expect(text).not.toContain('Zuri');
  expect(text).not.toContain(other.email);

  // The privacy page, from the account: the sections of docs/data-protection.md, in that order.
  await acc.getByRole('button', { name: 'Privacy: what is stored and your rights' }).click();
  const privacy = d.page.getByTestId('privacy');
  await expect(privacy.locator('h1')).toHaveText('Privacy');
  await expect(privacy.locator('h2')).toHaveText([
    'Who is responsible', 'Without an account', 'With an account: what is stored, and why', 'Why we may store it', 'Where it is kept, and who helps us',
    'How long', 'Your rights', 'Children', 'If something goes wrong', 'Changes',
  ]);
  for (const part of [
    'Pawstep is run by Philipp Straub, a parent in Nairobi, Kenya. He decides what is stored and is responsible for it.',
    'Nothing is sold or passed on.',
    'Because you, the child’s parent or guardian, agreed.',
    'A mail service in the United States (Resend) delivers the sign-in email.',
    'Because the data is kept outside Kenya, we ask for your agreement to that separately.',
    'removed, not hidden',
    'correct a child’s nickname, picture or stage',
    'We answer within seven days.',
    'Office of the Data Protection Commissioner of Kenya (www.odpc.go.ke)',
    'we tell you by email without delay and report it to the Data Commissioner as the law requires',
    'we ask for your agreement again before it applies to you',
    'Version of 24 November 2026.',
  ]) await expect(privacy).toContainText(part);
  await expect(privacy).not.toContainText(/lawyer|draft|Tens and Ones/i);
  await fits(d.page);
  await privacy.getByRole('button', { name: '← Back' }).click();
  await expect(d.page.getByTestId('parents')).toBeVisible();

  // Signing out: only this device forgets her; the server keeps the family, and the child stays on the device.
  await d.page.getByTestId('p-account').getByRole('button', { name: 'Sign out' }).click();
  await expect(d.page.getByTestId('p-account')).toHaveAttribute('data-status', 'out');
  expect(await d.page.evaluate(() => localStorage.getItem('tens-and-ones.auth'))).toBeNull();
  expect(stored(d.email)).toEqual({ users: 1, families: 1, children: 1, progress: 1 });
  expect(await savedChild(d.page, 'Amani')).not.toBeNull();
  await fits(d.page);
  // The privacy page is also reached before signing in, and by its own address.
  await d.page.getByTestId('p-account').getByRole('button', { name: 'Sign in' }).click();
  await d.page.getByTestId('p-account').getByRole('button', { name: 'Privacy: what is stored and your rights' }).click();
  await expect(d.page.getByTestId('privacy')).toBeVisible();
  await d.page.goto('/#privacy');
  await expect(d.page.getByTestId('privacy')).toContainText('Your rights');
  await d.ctx.close();
});

test('one parent cannot reach another’s rows by any request, with her own sign-in', async ({ browser }) => {
  test.setTimeout(180_000);
  const a = await family(browser, 'Amani');
  const b = await family(browser, 'Zuri');
  const idA = sql(`select id from auth.users where email = '${a.email}'`), idB = sql(`select id from auth.users where email = '${b.email}'`);
  const childA = (await savedChild(a.page, 'Amani'))!.profile.id;
  // B's own sign-in and the app's public key, straight at the server's API: everything the app could ever send, and more.
  const result = await b.page.evaluate(async ({ api, idA, idB, childA }) => {
    const key = [...document.querySelectorAll('script[src]')].length ? '' : '';
    void key;
    const session = JSON.parse(localStorage.getItem('tens-and-ones.auth')!) as { access_token: string };
    const apikey = (window as unknown as { __key?: string }).__key ?? '';
    const call = async (method: string, path: string, body?: unknown, token = session.access_token) => {
      const r = await fetch(`${api}/rest/v1/${path}`, { method, headers: { apikey: apikey || token, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body === undefined ? undefined : JSON.stringify(body) });
      let json: unknown = null;
      try { json = await r.json(); } catch { /* no body */ }
      return { status: r.status, rows: Array.isArray(json) ? json.length : -1 };
    };
    return {
      readChildren: await call('GET', `children?family_id=eq.${idA}&select=*`),
      readAll: await call('GET', 'children?select=*'),
      readProgress: await call('GET', `progress?family_id=eq.${idA}&select=*`),
      readFamilies: await call('GET', 'families?select=*'),
      rename: await call('PATCH', `children?family_id=eq.${idA}`, { nickname: 'Hacked' }),
      overwrite: await call('PATCH', `progress?family_id=eq.${idA}`, { doc: {} }),
      remove: await call('DELETE', `children?family_id=eq.${idA}`),
      removeProgress: await call('DELETE', `progress?family_id=eq.${idA}`),
      addTo: await call('POST', 'children', { family_id: idA, id: 'intruder', nickname: 'Bad', picture: 'owl', stage: 1 }),
      addProgress: await call('POST', 'progress', { family_id: idA, child_id: childA, doc: {} }),
      move: await call('PATCH', `children?family_id=eq.${idB}`, { family_id: idA }),
      makeFamily: await call('POST', 'families', { id: idA, consent_version: 'x' }),
      codes: await call('GET', 'invite_codes?select=*'),
    };
  }, { api: API, idA, idB, childA });
  expect(result.readChildren).toEqual({ status: 200, rows: 0 });
  expect(result.readAll).toEqual({ status: 200, rows: 1 }); // her own child, and only hers
  expect(result.readProgress).toEqual({ status: 200, rows: 0 });
  expect(result.readFamilies).toEqual({ status: 200, rows: 1 });
  for (const k of ['rename', 'overwrite', 'remove', 'removeProgress'] as const) expect(result[k], k).toEqual({ status: 200, rows: 0 });
  for (const k of ['addTo', 'addProgress', 'move', 'makeFamily', 'codes'] as const) expect(result[k].status, k).toBeGreaterThanOrEqual(400);
  // And A's rows are exactly as they were.
  expect(stored(a.email)).toEqual({ users: 1, families: 1, children: 1, progress: 1 });
  expect(sql(`select nickname from public.children where family_id = '${idA}'`)).toBe('Amani');
  expect(serverDoc(a.email, 'Amani')).toHaveProperty('profile');
  // Someone not signed in reaches nothing at all.
  const anon = await b.page.evaluate(async (api) => (await fetch(`${api}/rest/v1/children?select=*`)).status, API);
  expect(anon).toBeGreaterThanOrEqual(400);
  await a.ctx.close();
  await b.ctx.close();
});

test('a link that is too old or was used before says so, and a new one can be asked for', async ({ browser }) => {
  const d = await device(browser), email = address();
  await d.page.goto('/');
  await addChild(d.page, 'Amani');
  await openParents(d.page);
  await askForAccount(d.page, email, invite());
  const link = await linkFor(email);
  // The link is opened somewhere else first (a mail program that looks at links, say), then by her.
  await (await device(browser)).page.goto(link);
  await d.page.goto(link);
  await expect(d.page.getByTestId('acc-sent')).toContainText('That link could not be used');
  await d.page.getByRole('button', { name: 'Start again with another address' }).click();
  await expect(d.page.getByTestId('p-account')).toHaveAttribute('data-status', 'out');
  await d.ctx.close();
});

test('the welcome: a grown-up chooses how to start; with an invite code she creates her account, then adds her first child', async ({ browser }) => {
  test.setTimeout(120_000);
  const d = await device(browser), page = d.page, email = address(), code = invite();
  await page.goto('/');
  // Before any nickname is asked: Oreo, the name, one line, and three ways on of equal weight, in this order.
  const welcome = page.getByTestId('welcome');
  await expect(welcome.locator('h1')).toHaveText('Pawstep');
  await expect(welcome.locator('.pup, img').first()).toBeVisible();
  await expect(page.getByTestId('welcome-line')).not.toBeEmpty();
  await expect(page.getByLabel('A nickname')).toHaveCount(0);
  const ways = welcome.locator('.waybtn');
  await expect(ways.locator('strong')).toHaveText(['Create an account', 'Sign in', 'Start without an account']);
  await expect(ways.locator('span')).toHaveText(['I have an invite code', 'I already have an account', 'Everything stays on this device']);
  const boxes = await ways.evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(), c = getComputedStyle(b); return { w: Math.round(r.width), h: Math.round(r.height), y: r.top, bg: c.backgroundColor, size: getComputedStyle(b.querySelector('strong')!).fontSize }; }));
  expect(new Set(boxes.map((b) => `${b.w} ${b.h} ${b.bg} ${b.size}`)).size).toBe(1); // equal weight
  expect(boxes[0]!.h).toBeGreaterThanOrEqual(72);
  expect(boxes[0]!.y).toBeLessThan(boxes[1]!.y);
  expect(boxes[1]!.y).toBeLessThan(boxes[2]!.y);
  await fits(page);
  expect(d.out).toEqual([]);
  // "Start without an account" goes straight to "who is going to play?", with no links to an account under the card; "Back" returns.
  await page.getByTestId('way-start').click();
  await expect(page.getByRole('heading', { name: 'For a grown-up: who is going to play?' })).toBeVisible();
  await expect(page.getByTestId('add-where')).toContainText('There is no account and no email.');
  await expect(page.locator('.haveaccount, [data-testid=have-account], [data-testid=have-invite]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(welcome).toBeVisible();
  // "Sign in" is behind the grown-ups' sum and opens the sign-in form; "Back" leads to the welcome again.
  await page.getByTestId('way-signin').click();
  await expect(page.getByTestId('gate')).toBeVisible();
  await page.getByTestId('gate').getByRole('button', { name: 'Back to the game' }).click();
  await expect(welcome).toBeVisible();
  await page.getByTestId('way-signin').click();
  await passGate(page);
  await expect(page.getByTestId('acc-signin').locator('h3')).toHaveText('Sign in');
  await page.getByRole('button', { name: '← Back' }).click();
  await expect(welcome).toBeVisible();
  // "Create an account": the same sum, then the same create flow as in the grown-ups' area.
  await page.getByTestId('way-create').click();
  await passGate(page);
  const acc = page.getByTestId('p-account');
  await expect(page.getByTestId('acc-create').locator('h3')).toHaveText('Create an account');
  expect(d.out).toEqual([]); // still nobody has been talked to
  await page.getByTestId('acc-email-in').fill(email);
  await page.getByTestId('acc-code').fill(code);
  await acc.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByTestId('acc-consent').locator('h3')).toHaveText('Before your account is made');
  await expect(page.getByTestId('acc-agree')).not.toBeChecked();
  await expect(page.getByTestId('acc-abroad')).not.toBeChecked();
  await page.getByTestId('acc-agree').check();
  await page.getByTestId('acc-abroad').check();
  await acc.getByRole('button', { name: 'Send me the sign-in code' }).click();
  await expect(page.getByTestId('acc-sent')).toBeVisible();
  // The emailed link, opened on this device, which has no child yet: on to "who is going to play?", without the welcome.
  await page.goto(await linkFor(email));
  await expect(page.getByTestId('add-signed-in')).toHaveText('You are signed in. Now add your first child.', { timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'For a grown-up: who is going to play?' })).toBeVisible();
  await expect(page.getByTestId('add-where')).toContainText('on this device and in your account');
  await expect(welcome).toHaveCount(0);
  await fits(page);
  expect(stored(email)).toMatchObject({ families: 1, children: 0 });
  await addChild(page, 'Amani');
  await expect.poll(() => stored(email).children, { timeout: 15_000 }).toBe(1);
  expect(d.errors).toEqual([]);
});

const INVITE_WORDS = 'This invite code is not valid, or it has been used already. Check it, or ask the person who gave it to you for a new one.';
const OFFLINE_WORDS = 'There is no connection to the server just now. Check your internet connection, then try again.';

test('sign-up by the six-digit code typed into the app, in the window where she started', async ({ browser }) => {
  test.setTimeout(120_000);
  const d = await device(browser), page = d.page, email = address(), code = invite();
  await page.goto('/');
  await page.getByTestId('way-create').click();
  await passGate(page);
  const acc = page.getByTestId('p-account');
  const t0 = Date.now() - 2000;
  // Opened from the welcome, the create form is already there.
  await page.getByTestId('acc-email-in').fill(email);
  await page.getByTestId('acc-code').fill(code);
  await acc.getByRole('button', { name: 'Next' }).click();
  await page.getByTestId('acc-agree').check();
  await page.getByTestId('acc-abroad').check();
  await acc.getByRole('button', { name: 'Send me the sign-in code' }).click();
  // The same screen now has a field for the code from the email.
  const sent = page.getByTestId('acc-sent');
  await expect(sent.locator('h3')).toHaveText('Check your email');
  await expect(sent).toContainText(`We sent an email to ${email}. Type the six-digit code from it here.`);
  const field = page.getByTestId('acc-otp'), signIn = sent.getByRole('button', { name: 'Sign in' });
  await expect(field).toBeVisible();
  await expect(signIn).toBeDisabled();
  await expect(field).toHaveAttribute('inputmode', 'numeric');
  await expect(field).toHaveAttribute('autocomplete', 'one-time-code');
  const real = await codeFor(email, t0);
  expect(real).toMatch(/^\d{6}$/);
  // A wrong code: told in words what to do, and she is still signed out.
  await field.fill(real === '000000' ? '111111' : '000000');
  await signIn.click();
  await expect(page.getByTestId('acc-msg')).toHaveText('That code is not right, or it is more than an hour old. Check the newest email from us, or send it again.');
  await expect(acc).toHaveAttribute('data-status', 'sent');
  expect(stored(email)).toMatchObject({ families: 0 });
  // "Send it again" waits for a pause, then sends a new email with a new code.
  const again = page.getByTestId('acc-resend');
  await expect(again).toBeEnabled({ timeout: 10_000 });
  const t1 = Date.now() - 500;
  await again.click();
  await expect(page.getByTestId('acc-msg')).toHaveText('We sent a new email. Use the code from the newest one.');
  await expect(again).toBeDisabled();
  expect(await mailsTo(email)).toBe(2);
  const newest = await codeFor(email, t1);
  // No connection: said in words, and nothing is lost.
  await d.ctx.setOffline(true);
  await field.fill(newest);
  await signIn.click();
  await expect(page.getByTestId('acc-msg')).toHaveText(OFFLINE_WORDS);
  await d.ctx.setOffline(false);
  // The right code, typed with a space as it may be read from the email: signed in, the family is made with the
  // invite code and the agreement she gave before, and she goes on to her first child. No link was opened.
  await field.fill(`${newest.slice(0, 3)} ${newest.slice(3)}`);
  await signIn.click();
  await expect(page.getByTestId('add-signed-in')).toHaveText('You are signed in. Now add your first child.', { timeout: 15_000 });
  expect(stored(email)).toMatchObject({ users: 1, families: 1, children: 0 });
  expect(sql(`select used from private.invite_codes where code = '${code}'`).trim()).toBe('1');
  await addChild(page, 'Amani');
  await expect.poll(() => stored(email).children, { timeout: 15_000 }).toBe(1);
  expect(d.errors.filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|fetch/i.test(e))).toEqual([]);
  await d.ctx.close();
});

test('the link opened in another browser, where nothing of the sign-up is saved: she finishes her account there', async ({ browser }) => {
  test.setTimeout(120_000);
  const first = await device(browser), email = address(), code = invite(), used = invite(1);
  sql(`update private.invite_codes set used = 1 where code = '${used}'`);
  await first.page.goto('/');
  await first.page.getByTestId('way-create').click();
  await passGate(first.page);
  await first.page.getByTestId('acc-email-in').fill(email);
  await first.page.getByTestId('acc-code').fill(code);
  await first.page.getByTestId('p-account').getByRole('button', { name: 'Next' }).click();
  await first.page.getByTestId('acc-agree').check();
  await first.page.getByTestId('acc-abroad').check();
  await first.page.getByTestId('p-account').getByRole('button', { name: 'Send me the sign-in code' }).click();
  await expect(first.page.getByTestId('acc-sent')).toBeVisible();
  const link = await linkFor(email);

  // Another browser (her phone, say): the link signs her in there. There is no family yet, and nothing was saved here.
  const other = await device(browser), page = other.page;
  await page.goto(link);
  const join = page.getByTestId('acc-join');
  await expect(join.locator('h3')).toHaveText('Finish creating your account', { timeout: 15_000 });
  await expect(join).toContainText(`You are signed in as ${email}. One step is left: your invite code and your agreement.`);
  // Not the welcome, not home, as if nothing had happened.
  await expect(page.getByTestId('welcome')).toHaveCount(0);
  await expect(page.getByTestId('home')).toHaveCount(0);
  await expect(page.getByTestId('acc-code')).toHaveValue('');
  await expect(page.getByTestId('acc-agree')).not.toBeChecked();
  await expect(page.getByTestId('acc-abroad')).not.toBeChecked();
  expect(stored(email)).toMatchObject({ users: 1, families: 0 });
  expect(sql(`select used from private.invite_codes where code = '${code}'`).trim()).toBe('0');
  // It is still so when the app is opened again later.
  await page.goto('/');
  await expect(page.getByTestId('acc-join').locator('h3')).toHaveText('Finish creating your account', { timeout: 15_000 });
  await expect(page.getByTestId('welcome')).toHaveCount(0);
  const create = page.getByRole('button', { name: 'Create my account' });
  await expect(create).toBeDisabled();
  // A used-up invite code: said in words that say what to do.
  await page.getByTestId('acc-code').fill(used);
  await page.getByTestId('acc-agree').check();
  await expect(create).toBeDisabled(); // both boxes are needed
  await page.getByTestId('acc-abroad').check();
  await create.click();
  await expect(page.getByTestId('acc-msg')).toHaveText(INVITE_WORDS);
  expect(stored(email)).toMatchObject({ families: 0 });
  // No connection: said too.
  await page.getByTestId('acc-code').fill(code);
  await other.ctx.setOffline(true);
  await create.click();
  await expect(page.getByTestId('acc-msg')).toHaveText(OFFLINE_WORDS);
  await other.ctx.setOffline(false);
  // The right code: the family is made, and she goes on to her first child.
  await create.click();
  await expect(page.getByTestId('add-signed-in')).toHaveText('You are signed in. Now add your first child.', { timeout: 15_000 });
  expect(stored(email)).toMatchObject({ users: 1, families: 1 });
  expect(sql(`select used from private.invite_codes where code = '${code}'`).trim()).toBe('1');
  await first.ctx.close();
  await other.ctx.close();
});

test('a sign-in with no family, left half way on a device with a child: finished later, or left for good', async ({ browser }) => {
  test.setTimeout(120_000);
  const d = await device(browser), page = d.page, email = address(), code = invite();
  await page.goto('/');
  await addChild(page, 'Amani');
  await openParents(page);
  await askForAccount(page, email, code);
  // She signs in, but what she had given is gone (the browser's data was cleared in between, say): no family is made.
  await page.evaluate(() => localStorage.removeItem('tens-and-ones.account.pending'));
  await page.goto(await linkFor(email));
  await expect(page.getByTestId('acc-join').locator('h3')).toHaveText('Finish creating your account', { timeout: 15_000 });
  expect(stored(email)).toMatchObject({ users: 1, families: 0, children: 0 });
  // Days later the app is opened again: it does not show home as if nothing had happened.
  await page.goto('/');
  await expect(page.getByTestId('acc-join').locator('h3')).toHaveText('Finish creating your account', { timeout: 15_000 });
  await expect(page.getByTestId('home')).toHaveCount(0);
  // She finishes it now: the invite code and both boxes.
  await page.getByTestId('acc-code').fill(code);
  await page.getByTestId('acc-agree').check();
  await page.getByTestId('acc-abroad').check();
  await page.getByRole('button', { name: 'Create my account' }).click();
  await expect(page.getByTestId('p-account')).toHaveAttribute('data-status', 'in', { timeout: 15_000 });
  expect(stored(email)).toMatchObject({ users: 1, families: 1 });
  // The child who was on the device is asked about, as for every new account.
  await expect(page.getByTestId('acc-ask')).toHaveCount(1);
  await d.ctx.close();

  // Another parent leaves it for good: "Use without an account" signs her out, and the app is as it was.
  const e = await device(browser), email2 = address();
  await e.page.goto('/');
  await addChild(e.page, 'Baraka');
  await openParents(e.page);
  await askForAccount(e.page, email2, invite());
  await e.page.evaluate(() => localStorage.removeItem('tens-and-ones.account.pending'));
  await e.page.goto(await linkFor(email2));
  await expect(e.page.getByTestId('acc-join')).toBeVisible({ timeout: 15_000 });
  await e.page.getByRole('button', { name: 'Use without an account' }).click();
  await expect(e.page.getByTestId('home')).toBeVisible();
  await e.page.goto('/');
  await expect(e.page.getByTestId('home')).toBeVisible();
  await expect(e.page.getByTestId('acc-join')).toHaveCount(0);
  expect(stored(email2)).toMatchObject({ families: 0, children: 0 });
  await e.ctx.close();
});
