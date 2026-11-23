# The Supabase backend: what exists

Set up on 23 November 2026 from the planning chat, through the Supabase connector. The app side (sign-in, consent, sync) is still to build: see `docs/accounts-spec.md`.

## The project

- Name `tens-and-ones`, organization "Philipp Projects", free plan, region Frankfurt (eu-central-1).
- Address: `https://wbwlqyjombntcdbrqmga.supabase.co`
- The app needs two values, both public: `VITE_SUPABASE_URL` (the address above) and `VITE_SUPABASE_ANON_KEY` (the publishable key, `sb_publishable_...`, from the dashboard under Settings, API keys). Philipp enters them in Cloudflare (Workers, `tens-and-ones-app`, Settings, Build, Variables). Without them the app runs device-only.
- The secret key is never needed by the app and is in no file.

## The database

Everything is in `supabase/migrations/`. The live database has exactly these migrations applied; change it only by adding a migration file here and applying the same SQL.

| Thing | What it is |
|---|---|
| `public.families` | One row per account. `id` is the signed-in parent's id. Holds when the parent agreed (`consent_at`), which wording (`consent_version`) and which invite code was used. The app can read its own row and nothing else; it cannot write here |
| `public.children` | `family_id`, `id` (the profile id the app made on the device), `nickname` (1 to 24 characters), `picture` (the animal's name), `stage` (1 or 2). At most 8 per family |
| `public.progress` | One row per child: `doc` (the saved profile as JSON, under 500 kB), `version`, `updated_at` |
| `private.invite_codes` | `code`, `note`, `max_uses`, `used`, `expires_at`. Not reachable through the API at all |
| `public.join_family(invite_code, consent_version)` | The only way a family row is made. Call it once after the parent has signed in and ticked the consent box. Wrong, used-up or expired code: error "This invite code is not valid". Calling it again for a family that exists does nothing |
| `public.delete_account()` | Removes the signed-in parent's sign-in row; the family, children and progress go with it. Sign out on the device straight after |

Rules the app can rely on:

- Row-level security on every table: a signed-in parent reads and writes only rows where `family_id` is their own id. Someone not signed in reaches nothing.
- `updated_at` is set by the server on every write. `progress.version` starts at 1 and goes up by one on every update, whatever the app sends. To write safely: `update ... where version = <the version read>`; if no row comes back, another device wrote first, so fetch, merge by lesson as the spec says, and write again.
- "Download everything" needs no server call of its own: select the family row, the children and the progress rows.
- Deleting a child deletes its progress row with it.

## Checks done

- `supabase/tests/two_accounts.sql`: 21 of 21 pass (one parent cannot read, change, delete or add to another's rows; no family without a valid code; a code cannot be used past its limit; deleting an account leaves nothing).
- Supabase's security check: nothing to fix. It notes that `private.invite_codes` has row-level security and no policy, which is intended: nobody but the owner reaches it.

## Invite codes

Made in the SQL editor of the dashboard. Capital letters and digits, 6 to 20 long.

```sql
-- one code a whole class can use, 30 times, until the end of January
insert into private.invite_codes (code, note, max_uses, expires_at)
values ('CLASS2B26', 'Class 2B pilot', 30, '2027-02-01');

-- who has joined with which code
select code, note, used, max_uses from private.invite_codes;
```

## Still to do by hand, in the Supabase dashboard

1. Authentication, URL Configuration: set "Site URL" to the app's address and add the same address to "Redirect URLs". Until the final name and domain are chosen this is `https://tens-and-ones-app.philipp-79a.workers.dev`. Changing the address later means changing it here too. Preview builds have other addresses and cannot sign in unless added.
2. Before anyone but Philipp can sign in: connect an email sender (Authentication, Emails, SMTP settings). Supabase's built-in sender delivers only to the email addresses of the organization's own members (so today: Philipp's Supabase login address), a few an hour, and its wording cannot be changed on the free plan. Any sender with SMTP works; it needs an address to send from on a domain Philipp owns, so this follows the choice of the app's domain. The sender's password is typed into the dashboard by Philipp, nowhere else.

## Signing in: by code or by link

The app asks Supabase for a one-time sign-in (`signInWithOtp`) and the email carries both:

- **A six-digit code**, which the parent types into the app. The app sends it with `verifyOtp` (the email address, the code, type `email`). This completes in the window where she started, and in the app installed on a phone's home screen, where a link from the mail program would open the browser instead.
- **The link**, which signs her in wherever it is opened. If that is another window or another device, nothing of her sign-up is saved there: the app finds a sign-in with no row in `families` and shows "Finish creating your account" (invite code and consent), then calls `join_family`. The same happens when a sign-up was left half way.

What this needs in the dashboard (Authentication, Emails, Templates): the "Magic Link" and the "Confirm signup" templates must both contain the code, `{{ .Token }}`, and the link, `{{ .ConfirmationURL }}`. The templates of the live project carry both since 24 November 2026. The local Supabase used by the tests has the same in `supabase/templates/sign_in.html`, set in `supabase/config.toml`. Code length is 6 and it is valid for one hour (Authentication, Providers, Email: "Email OTP Length" and "Email OTP Expiration"); the app's wording says six digits and one hour.

A new email to the same address can be asked for after a minute (Supabase's limit); the app's "Send it again" waits that long.

## Decided while setting up, to confirm

- An invite code is checked after she has signed in (by the code or the link from the email), not before the email is sent. So an email address can exist in Supabase's sign-in table for someone who never had a valid code; nothing else can be stored for them. Checking before the email is sent needs a sign-in hook that is switched on in the dashboard; add it if stray sign-ups become a nuisance.
- A free project is paused after a week without any request. Daily use by one family prevents that.
