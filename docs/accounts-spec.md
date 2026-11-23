# Accounts and sync

Status: decided by Philipp on 23 November 2026, for testing with other families. This reverses "no accounts in the full build" in `build-spec.md` section 8; everything else there stands.

## What it is for

A parent signs in once, and the child's progress follows her to any device and survives a cleared browser. Philipp can invite families to test with one link.

## What is stored on the server

| Stored | Why |
|---|---|
| The parent's email address | To sign in and to recover the account. Nothing is sent to it except sign-in emails (a code and a link) |
| For each child: nickname, animal picture, stage | To show the profile |
| For each child: progress | Lesson states, bones, rewards, the review schedule, and the recent answers the engine needs (skill, step, right or wrong, hint used, response time, date) |
| That the parent agreed, and when | Proof of consent |

Nothing else. No real name is asked for (the field says "nickname"), no birth date, no school, no photo, no location, no free text from a child, no analytics, no advertising identifiers. Do not log IP addresses or devices in our own tables.

## Signing in

- By email, no password: a six-digit code or a link. The parent types an email; the email carries both. She types the code into the app in the window where she started (this also works in the app on a phone's home screen), or opens the link, on that device or another one. The session stays signed in on that device.
- A sign-in without a family (the link opened in another window than the one where she started, or a sign-up left half way) is never treated as nothing: the app shows "Finish creating your account", with the invite code and the consent screen, and then makes the family.
- Only a parent signs in. A child never sees a sign-in screen: on a signed-in device she taps her picture, as now.
- Testing is by invitation: creating an account needs an invite code that Philipp hands out. Without a valid code the app still works on the device alone, as today.
- "Use without an account" stays possible and is the default path for anyone without a code.

## Consent, in the parent's words

Before the account is created, one screen, plain language, no pre-ticked box:

- what is stored (the table above, in two sentences), where, and why
- that the parent can see it, download it and delete it at any time
- "I am this child's parent or guardian and I agree" with a box to tick

A privacy page says the same in full and names who runs the app and how to reach them. It is linked from the sign-in screen and the parents' area. The legal wording is a draft until a lawyer has seen it; mark it so in `status.md`.

## In the parents' area

- Signed in as (email), sign out
- Download everything stored about this family, as a file
- Delete a child, or delete the account and everything in it. Deleting is real: the rows are removed, not hidden

## How sync works

- The device stays the place the app reads and writes. It must work offline exactly as now.
- When signed in and online, changes are sent to the server and fetched from it in the background. The child never waits for the network and never sees an error from it.
- Two devices changed the same child: merge by lesson, never whole-profile overwrite. For each lesson keep the state that is further along (mastered beats passed beats step number; for equal progress, the later date). Bones and rewards: keep everything earned on either device. Recent answers: the union, trimmed to the usual limit.
- A profile that exists only on the device when the parent first signs in: ask once, "Keep this progress in your account?", and attach it.
- Build this as a second implementation of the `DataStore` interface in `app/src/data/store.ts`. No lesson or screen may know which one is in use.

## The backend

- Supabase: its sign-in by emailed code or link, and Postgres.
- Tables: families (one per account), children, and one progress document per child with a version number and updated time. Keep it this simple; the progress is one JSON document, validated by the same reader the app already uses for saved data.
- Row-level security on every table: a signed-in parent can read and write only rows of their own family. Test this with two accounts: one must not be able to read, change or delete the other's rows, by any request.
- Invite codes are checked on the server, not in the app.
- The app uses only the public (anon) key. The service key is never in the repository, the app or the build.
- Keys come from the build environment (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Philipp enters them in Cloudflare himself. Without them the app builds and runs device-only, so previews and tests need no backend.
- Database changes are SQL files in the repository under `supabase/`, so the setup can be repeated.
- The project, the tables, the security rules and the invite check exist since 23 November 2026: see `docs/supabase-setup.md` for what is there and how the app calls it. Build against that; a change to the database is a new file in `supabase/migrations/`, flagged in `status.md` so it can be applied to the live project.

## Checks

- Everything in `build-spec.md` section 9 still passes with no account.
- Browser tests against a local Supabase: sign in, add a child, play, see the progress on a second browser profile; play offline on both, come online, merged as written above; delete the account and find nothing left.
- The two-account security test above.
- No request to any other third party, and no request at all before the parent chooses to sign in.

## Not in this step

Payments, teacher or class views, sharing between families, any message to parents other than the sign-in email.
