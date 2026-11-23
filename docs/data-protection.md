# Data protection: what the law asks and how the app meets it

Written in the planning chat on 23 November 2026, from the Kenya Data Protection Act 2019, its General and Registration Regulations 2021, and the Data Commissioner's guidance notes on children's data and on registration. Philipp decided not to have a lawyer read the wording. This file is the record of what was checked; keep it up to date when the data or the services change.

## Who is responsible

Philipp Straub, a private person in Nairobi, runs the app and decides what is stored: the "data controller". Supabase (database and sign-in), the email delivery service (sign-in emails) and Cloudflare (delivers the app's files) work for him: "data processors".

## The list

| What the law asks | How it is met | State |
|---|---|---|
| A parent or guardian consents before a child's data is processed, and the processing serves the child (Act, section 33) | Only a parent creates an account, behind the grown-ups' sum. Two unticked boxes. The data is used only to teach the child and show the parent how she gets on | Wording below |
| A way to tell that the person consenting is an adult and the parent (section 33) | The grown-ups' sum, plus the statement "I am an adult and this child's parent or guardian" | Wording below |
| Consent is free, specific, informed, can be withdrawn, and can be proved (section 32) | No account is needed to use the app. The consent screen says what, where and why. Deleting the account withdraws it. `families.consent_at` and `consent_version` are the proof | Done |
| Tell people before collecting: who you are, what and why, who receives it, their rights, what happens if they say no (section 29; General Regulations 4) | The consent screen in short, the privacy page in full | Wording below |
| Collect only what is needed, keep it only as long as needed (section 25) | Nickname, picture, stage, progress, parent's email. Kept while the account exists | Done |
| Rights: be informed, see the data, correct it, delete it, object, take it away (section 26, 38) | Parents' area: download, change name and picture, remove a child, delete the account | Done |
| Data leaves Kenya only with consent and safeguards (sections 48, 49; General Regulations 46) | A separate tick for storage in Germany and the email service in the United States. Safeguards: the EU's data protection law applies to the server; Supabase's data processing agreement | Wording below; Philipp accepts Supabase's agreement in its dashboard |
| Security (section 41) | Encrypted connections, row-level security tested with two accounts, no secret key in the app | Done |
| Tell the Data Commissioner within 72 hours, and the families, if data is exposed (section 43) | Promise in the privacy page; Philipp acts on it | Wording below |
| Register with the Data Commissioner (section 18; Registration Regulations) | Small controllers are exempt, except in listed fields. Education is one of the listed fields, so the exemption does not apply. An online form at odpc.go.ke and a fee (lowest band) | **Not done, by Philipp's decision of 23 November 2026:** the trial is a non-commercial hobby project for family and friends. To be looked at again before it goes beyond people he knows personally, before any school is involved, and before any payment |
| Think through the risks first when children's data is processed (section 31) | The assessment at the end of this file | Done |

Processing by a private person for purely personal or household purposes is outside the Act (section 51). Own family is clearly that; a trial among friends is at its edge. Everything else in the list is done regardless, so that nothing has to be rebuilt when the app grows.

## The consent screen (replaces the current one; consent version 2026-11-24)

Heading: **Before your account is made**

> We store your email address, so that you can sign in, and for each child the nickname, the animal picture, the stage and the progress in the lessons (which lessons, right or wrong, how long an answer took, and when). We use it only to teach your child and to show you how she is getting on.
>
> It is kept on a server in Frankfurt, Germany, so that the progress follows your child to any device. The sign-in email is delivered by a mail service in the United States, which is given your email address for that and nothing else. Nothing is used for advertising, and nothing is sold or passed on.
>
> You can see it, download it and delete it at any time, here in the grown-ups' area. Deleting your account takes back your agreement. Without an account the app works on this device alone.

Two boxes, both unticked, both needed before the button works:

- [ ] I am an adult and this child's parent or guardian, and I agree to this being stored for my child.
- [ ] I agree that it is kept outside Kenya, in Germany and, for the sign-in email, in the United States.

Button: **Send me the sign-in code**. Link below: **Privacy: what is stored and your rights**.

## The privacy page (replaces the current one)

**Privacy**

**Who is responsible**
Pawstep is run by Philipp Straub, a parent in Nairobi, Kenya. He decides what is stored and is responsible for it. For any question about your data, or to have it corrected or deleted: [contact address].

**Without an account**
Everything stays on the device: a nickname, an animal picture, the stage and how each child gets on. Nothing is sent anywhere.

**With an account: what is stored, and why**
(the table as it is now: your email address; nickname, animal picture, stage; progress; that you agreed, and when. The row for the email address reads: "To sign in and to get back into the account. Only sign-in emails are sent to it.")

Nothing else. We ask for a nickname, not a real name. We store no birth date, no school, no photo, no location and nothing a child types. There is no advertising and no tracking of how the app is used. Nothing is sold or passed on.

**Why we may store it**
Because you, the child's parent or guardian, agreed. Nothing is stored before you agree, and you can take your agreement back at any time by deleting the account. The app then works on the device alone. The data is used only to teach your child and to show you how she is getting on.

**Where it is kept, and who helps us**
- Supabase keeps the data for us on a server in Frankfurt, Germany, where the data protection law of the European Union applies. Only you, signed in, can read or change your family's data.
- A mail service in the United States (Resend) delivers the sign-in email. It is given your email address for that and nothing else.
- Cloudflare delivers the app to your device. It receives no account data.

Every connection is encrypted. Like any server, these see the internet address of a device that connects; we keep no record of addresses or devices ourselves. Because the data is kept outside Kenya, we ask for your agreement to that separately.

**How long**
For as long as your account exists. When you delete the account, your email address, every child and all progress are removed from the server at once: removed, not hidden.

**Your rights**
In the grown-ups' area, under "Your account", you can at any time:
- see what is stored and download all of it as a file
- correct a child's nickname, picture or stage
- remove one child, which deletes her from the server
- delete your account, which deletes everything

You can also write to us to ask what we hold, to have it corrected or deleted, or to object to how it is used. We answer within seven days. If you are unhappy with the answer, you can complain to the Office of the Data Protection Commissioner of Kenya (www.odpc.go.ke).

**Children**
Only a parent or guardian creates an account and signs in. A child never sees a sign-in screen and is never asked for an email address or a name.

**If something goes wrong**
If data in your account is ever exposed to someone who should not have it, we tell you by email without delay and report it to the Data Commissioner as the law requires.

**Changes**
If what we store or where we keep it changes, we ask for your agreement again before it applies to you.

Version of 24 November 2026.

## Risk assessment (short form)

- **What and whose:** nickname, animal picture, stage and learning progress of children aged about 5 to 8; the email address of one parent per family. No real names, birth dates, schools, photos, locations or free text. A pilot of some tens of families.
- **Why:** to keep a child's progress across devices and to let the engine choose what she practises next. No profiling beyond that, no advertising, no sharing.
- **Risks:** someone else reading a family's data (row-level security, tested; no secret key in the app); a parent's email leaking (held only in the sign-in tables; mail service gets it per email); a child identified from a nickname (nickname is not a real name, and is visible only to the family); data kept after it is wanted (real deletion by the parent at any time); loss of the server (the device keeps a full copy).
- **Result:** low risk once the measures above are in place. Look at this again before adding payments, teacher or class views, any new kind of data, or a new service.
