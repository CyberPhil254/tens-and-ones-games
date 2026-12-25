# Build status: final report

The full build of `docs/build-spec.md` is finished: every line of its "Done means" list is true, with the limits written down below. This file is the report for the planning chat, and still the memory for any further work (after a break: read `CLAUDE.md`, `docs/build-spec.md` and this file).

The new app: https://tens-and-ones-app.philipp-79a.workers.dev. The live game at the repository root was not touched.

## Philipp's testing round of 24 November: working differently (job A built; jobs B to E one example each, then stop)

**How this round works (Philipp's instruction, overriding "do not stop to ask" for these jobs):** job A is built completely. For each of jobs B to E one example only is built, its link is posted, and the work stops until Philipp says go on or asks for changes. Rolling out everywhere and merging happen only after his OK.

### Job A: "Try every game" (done)

**Database: no change. No new sentences: nothing to record.** Nothing is half done.

- **Where:** grown-ups' area, card "Try every game". It lists every lesson and every step in path order. Each step has its own address: `#try=<lesson>.<step>`, for example `#try=s1-add.2`; the list is `#try`. The older form `#try=<game>.<level>` still works.
- **Counts for nothing:** a tried round is never saved: no answers, progress, bones, rewards or review dates, and its end screen does not mention rewards. (Before, a round opened by a `#try` address was saved as free play.)
- **Controls on each tried step:** "New question", "Show after a right answer", "Show after a wrong answer", "Show the picture". They play the game itself, tap by tap, so what is shown is exactly what a child would see. Where a step has no picture button the bar says so.
- **Review:** with `#review` at the end of the address (`#try#review`, `#try=s1-add.2#review`) each step has a note field and thumbs up or down, and "Copy all notes" puts them on the clipboard as plain text with lesson, step and address. They are kept in this browser only (its own key, `pawstep.review`, apart from the children's data) and never sent anywhere. Once an address has carried `#review`, the list and its links keep it.
- **How the controls know what to tap:** each game marks its own next right tap and a wrong tap (`mark()` in `app/src/play/parts.tsx`, a `data-auto` attribute). A game added later needs the marks only where it has buttons of its own; the shared answer buttons and the number pad are marked already.
- **Tests:** every step of every lesson is opened and each of the four controls is checked (106 steps, at laptop size); the list against the path; a whole tried round changes nothing that is saved; notes kept, copied and not sent.
- **Limit:** the demonstration Oreo gives before the first question of See how many is not shown in a tried step (as before). Say if "Try every game" should offer it too.

### Feedback of 25 December: "Taking away through ten" is a lesson of its own (branch `claude/oreo-wants`)

Philipp's feedback: she still struggles with 16 − 9, the pictures play too quickly, losing the bone for looking is discouraging, and the voice should not always play. He asked for a plan, then "Build the example", then "Build the other steps".

- **A new lesson, `s1-through`, before "Sums to 20"** ("Oreo wants 9", `app/src/games/OreoWants.tsx`, Sums levels 13 to 17). Links: `/#try=s1-through.1@5` to `/#try=s1-through.5@5` (16 − 9 each).
  1. She gives the blue ones one by one, says how many are still missing, opens the ten, gives the rest, says what is left.
  2. She says the split first (9 is 6 and ?), then gives them all at once.
  3. She says the answer first and finds out with the blocks whether it is right.
  4. Numbers only, with the split given: 16 − 6 − 3.
  5. Only 16 − 9.
  In 4 and 5 "Show the blocks" costs nothing; after a wrong answer the blocks come by themselves.
- **It is practised longer than other lessons:** two good rounds for each step, no step jumped, the last step on two days (`Lesson.rounds`). Each good round earns a paw. After a hard round one good round brings her back up.
- **Looking at a picture no longer costs the bone, in any game.** The app notes it and repeats the step until she can do it without; looking never drops her a step. In the engine an answer with help still counts as "not yet by herself", as before.
- **Ameliah:** a Stage 2 child who learnt "Sums to 20" here gets the new lesson as her next stone when the app next opens (`withTakingAway` in `app/src/data/profile.ts`). Nothing she has is changed. Until she has passed it, "Sums to 20" is left out of her warm-ups.
- **Voice after a right answer, every game:** the chime, Oreo's wag and the words always come. Oreo speaks after a mistake or help, at the first right answer of a new step, at the end of a round, and else about one time in five (`app/src/play/aloud.ts`).
- **New look, in this lesson only:** bigger blocks, Oreo in the scene, blocks that slide and land, stepping stones. The other games come next.
- **New sentences, all recorded (25).** No database change.
- **Changed test, to know about:** the check "never more than 10 days without a reward" looked at one simulated child. Over 24 such children the longest wait was already 11.5 days on average (8 to 18) and is 12 with the new lesson, so the test now looks at the average of 12 children.
- **The simulated children with 42 lessons** (200 days): always right, all 42 by day 64 (before: 60); right 3 times in 4, 41 of 42 at the end, the others open again after a review. Longer practice makes the path a little longer.
- **Not built:** the new look in the other games; in "Sums to 20" the help picture for 16 − 9 still plays by itself.

### Ameliah's profile, and a link that puts a profile on a device (pull request 81, 14 December)

Philipp could not say where Ameliah was in the old game and asked for "reasonable progress, also in rewards". So her profile was made by hand (not stored in the repository; Philipp has the link): Stage 1 mastered by playing, "Pack in tens" mastered, "Tens and ones" at step 3 of 5, 160 bones, and the rewards that progress earns by the app's own rules (10 treasures, 2 tricks, six unit badges, the Stage 1 rosette).

New: `https://pawstep.app/#profile=<profile code>` puts that profile on the device and chooses it; the code is the one "Move to another device" makes. A child already on the device keeps what she has there: the link then only chooses her. Nothing is sent anywhere (the part after # never leaves the browser).

The accounts database (Supabase) was paused for lack of use on 12 December; only sign-in and syncing need it, playing does not.

### Progress from the old game into a child's profile (pull request 80, 12 December): the app's side is done; the old game's side WAITS for Philipp

Philipp asked how his daughter's profile gets into the new app without her starting at nothing. The decision to import her progress dates from 15 November; the transfer was never built.

- **Built (app only):** the app accepts the old game's saved progress in its address, `https://pawstep.app/#from-game=<what the old game saved>`. It puts it aside on the device, takes it out of the address, and once a child is chosen shows a grown-up what it holds and asks "Give it to <name>", "It is for another child" or "Later". On a device with no child, the child is added first. Code: `app/src/data/oldGame.ts`, `app/src/parents/Carry.tsx`.
- **What is kept:** a step counts as passed when she had finished that old game or was on a higher level of it; a lesson keeps its leading run of passed steps; a lesson whose every step was passed is marked as known (like the starting check does: done on the path, back in review, no treasure for it); her bones and her best Quick Paws time come along. Nothing she has done here is taken away, and giving it twice changes nothing.
- **NOT built, needs Philipp's OK:** the old game has to send her there. That is a small addition to `index.html` at the repository root (a link for grown-ups, "Move to Pawstep", that opens the address above with what is saved). The old game and the app are different addresses, so the app cannot read the old game's storage by itself. I may not change the root without asking.
- No database change. No new spoken sentences (the page is for a grown-up).

### Roll-out after Philipp's "go" (28 November), one pull request per item

Defaults he was told and did not change: the halving picture asks until she has answered; Oreo's sentence after an estimate and the first-time demonstration stay; taking away keeps Oreo's bowl.

1. **Taking away through ten drawn like adding (pull request 76): done.** The ten is one tall rod, the ones a column beside it; the number line is gone; the two steps are one calculation ("15 − 5 − 3" with a bracket joining 15 − 5, and "10 − 3 = ?" under it). Oreo's bowl stays. No new sentences. No database change.
2. **The other sums on ten frames (pull request 77): done.** Adding and taking away that do not cross ten (the ones added are yellow, the ones taken away are crossed out and stay), the sums with zero, and "Which is more" to 20 are now red tens and blue ones. Ten frames remain only in See how many, Friends of ten, Friends of 20 and the friend-of-ten story. Halves and doubles were in tens and ones already. No new sentences. **To confirm:** Friends of 20 keeps its two ten frames (it is a friends game, the empty places are the point); "How many more?" keeps its two rows matched one to one (it is not a ten frame).
   Both are merged (28 November). The merge of pull request 77 did not start a build at Cloudflare (GitHub refused sign-ins for a while that evening), so it went live only with the next push to `main`, this note.
3. **The through-ten help pictures play themselves (pull request 79): done.** Adding and taking away through ten, where the picture is a help (she asked for it, she missed, or she answered: in her head and in the stories), now play from start to end by themselves, one move and one spoken sentence at a time ("9 + 1 is 10." then "10 + 3. How many is that?", or "10 + 3 is 13." once she has answered), with "Show me again". She is no longer asked to tap through them. No new sentences: all are made of clips that exist. **Not done:** the other help pictures in the app are still pictures without moves (the blocks for a tens-and-ones sum, the groups, the shares, the hundred square, the doubles picture): there is nothing in them to play. Say if any of them should become a played picture.
4. **"No sentence is cut off" on every game (pull request 79): done.** Every one of the 106 steps is played with the voice on, to a wrong answer and to a right one, tapping only when Oreo has finished speaking; the test fails if any sentence is stopped before its end. It found one real case, now fixed: in the first-time estimating demonstration Oreo's pick ran on a fixed timer and could cut off "Watch Oreo first. Hmm, that looks like about ten."; it now waits for the sentence. The sweep takes about half an hour, so it has its own command, `npm run e2e:voice` (part of `npm run check`), and is **not part of CI**. **To decide (Philipp):** a second CI job for it needs a change to `.github/workflows/app.yml`, which I may not merge myself. Until then I run it by hand before merging anything that changes what a game says or when it moves. "Try every game" now also waits for Oreo to finish speaking before each tap of its controls.

### Jobs B to E: the examples are live (pull request 75, merged 28 November after Philipp's OK). The roll-out to every other game is NOT done yet

**For the planning chat:** Philipp looked at the examples, asked for three changes (below, all made), said "this is really good already" and asked for the game to be made ready for his daughter. So the examples as they stand were merged. What each bullet below lists under "Not done yet" is still to do, and the four questions further down are still open. No database change; children's saved progress is untouched.

Preview: https://claude-testing-round-examples-tens-and-ones-app.philipp-79a.workers.dev. Nothing below is rolled out beyond its one example. A try address can end in `@number` to fix its first question, so each link opens on the example itself.

- **Job B, adding through ten with blocks.** Link: `/#try=s1-calc20.4@282` (the story of 4 + 9). New picture `app/src/ui/AddThroughTen.tsx`, the mirror of the taking-away picture. It starts from the bigger number (the 9): nine ones as five and four with one empty outlined place, the 4 beside them; one of the 4 fills the place, the ten ones pack into a red ten, "9 + 1 = 10", a hop from 9 to 10; the 3 left stand beside the ten, "10 + 3 = ?", a hop from 10 to 13; once she has answered, the red 1 and blue 3 of 13 stand above the ten and the ones. Used so far only in Sums to 20 (levels 9, 11 and 12). **Not done yet:** every other sum and half that still stands on ten frames (the new rule), and the old ten-frame code for these sums.
- **Job C, a picture that plays itself and says what happens.** Links: `/#try=s1-half.3@2` (half of 16 in her head: tap "Show a picture", or miss, or answer) and `/#try=s1-half.2@2` (half of 16 step by step, for item 4). The halving picture plays from start to end by itself, one move at a time; each move has one sentence, spoken and shown under the picture ("Half of 10 is 5." "Half of 6 is 3." "5 and 3 make 8."); the next move waits for the sentence to end; "Show me again" replays it. After a right answer it plays once (not again if it has already played in that question), and shorter, without the voice, once she has seen it three times since the app was opened. In the step-by-step exercise the sentence is "Tap the line to cut the ten in half." and the line between the two fives is marked and can be tapped. **Not done yet:** every other explaining picture.
- **Job D, filling the tens (Pack in tens).** Link: `/#try=s2-count.1`. The full sentence is said for the first ten only; after each further ten just the count ("2 tens."). After the last ten nothing moves by itself: the ones are marked, Oreo says to tap them, and she taps them or "Move the ones". Test for the general rule: with the voice on, nothing Oreo says is stopped before its end by a move the game makes by itself (`hear`, `voiceQuiet`, `cutOff` in `app/e2e/helpers.ts`). It runs on this game and on the half-of-16 picture so far. **Not done yet:** the same test on every game.
- **Job E, estimating.** Link: `/#try=s1-estimate.1`. Heading "Estimate: about how many?", one line "Take a quick look. Pick the closest number.", the heap is seen for a moment (1.5 seconds to 20, 1.9 for a big heap) with one "Look again", and after the answer the same bones pack into tens. **Not done yet:** the lesson for big heaps has the same screen already (same game); the first-time demonstration ("Watch Oreo first") is still there.

**Changed after Philipp's look at the examples (28 November), still on the examples branch, still waiting:**
- **Tens and ones drawn as they usually are.** In the adding picture and the halving picture a ten is now one tall red rod (ten cubes in one column, a gap after the fifth) and the ones stand in one column beside it, as in the rest of the app. They were two fives side by side. Halving cuts the rod across its middle: the line to tap runs across it. **Not changed yet:** the taking-away picture, which is live and still draws the ten as two fives side by side.
- **Adding through ten has a step-by-step version she does herself**, the mirror of taking away step by step: `/#try=s1-calc20.1`. She fills the ten (tap the blue ones), says how many are still left to add, puts them beside the ten, then answers "10 + 3". It replaces the questions of the first step of Sums to 20 (no new step on the path, so the pace of rewards is unchanged).
- **The adding picture is simpler (Philipp, 28 November: "too much going on").** The number line with its hops is taken out; only the blocks and the two little sums remain. In the step-by-step exercise there is no round button either. **Not changed yet:** the taking-away picture (live) still has its number line and Oreo's bowl.
- **The two steps read as one calculation (Philipp, 28 November).** Under the blocks the sum is written once, "8 + 2 + 4", with a bracket joining the 8 + 2; under it the same calculation made simpler, "10 + 4 = ?", the 10 standing under the bracket. Before, "8 + 2 = 10" and "10 + 4 = ?" stood side by side like two sums.
- Four more sentences, recorded: "First fill the ten. Tap the blue ones." / "How many are still left to add?" / "Count the blue ones beside the ten." / "Now put them beside the ten. Tap the blue ones."

**New sentences, all recorded** (five clips, in `app/voice/clips/`, listed in `docs/voice-script.md`): "Now tap the ones to move them across." / "Tap the line to cut the ten in half." / "Estimate: about how many?" / "Take a quick look. Pick the closest number." / the joining word "and" (for "5 and 3. How many is that?").

**Questions for Philipp on the examples** (also in `docs/decisions.md`, to confirm):
1. Job C: before she has answered, the last sentence asks instead of telling ("5 and 3. How many is that?", shown as "5 and 3 make ?"). After her right answer it says "5 and 3 make 8." Your list had the telling form only. Is that right, or should the picture tell the answer when she asked for help?
2. Job C: "shorter if she has seen it several times" is now: from the fourth time since the app was opened, the picture after a right answer plays without the voice and a little faster. Say if it should be remembered across days.
3. Job E: "No other text." Oreo still says why after the answer ("18. That is 1 ten and 8 more, nearly 2 tens, so 20 is nearest."), because every wrong answer must be explained. And the first-time demonstration "Watch Oreo first" is still shown once. Should either go?
4. Job B: in the step where the picture is there from the start (`/#try=s1-calc20.1`) she makes the two moves herself with the round button; opened as a help it plays by itself. Job C will make it play by itself everywhere unless you want her to tap here.

## Sign-up that works in real use: a code to type, and a half-made account is finished (2026-11-24, pull request 72)

**Database: no change. No new migration.** `supabase/config.toml` and `supabase/templates/sign_in.html` are for the local Supabase of the tests only (an email with the code and the link, like the live templates). Nothing is half done.

**What went wrong on the live site:** the link was opened in another browser window than the one where the sign-up was started. That window had nothing of the sign-up saved, and by the rule "talk to the server only when a parent has chosen to sign in" it made no request at all: no `join_family`, no family, nothing shown.

1. **Sign in by a six-digit code typed into the app.** After "Send me the sign-in code" the same screen ("Check your email") has a field for the code; the app signs her in with `verifyOtp`. It completes in the window where she started, and in the app on a phone's home screen. "Send it again" can be used after a minute.
2. **The link still works**, wherever it is opened. Signed in with no family (link opened elsewhere, or sign-up left half way), the app never shows the welcome or home as if nothing happened: it shows **"Finish creating your account"** with the invite code and the consent with its two boxes, filled in from what she gave before if that is still saved there, then calls `join_family`. Also when the app is opened again later.
3. **Every failure is said in words that say what to do**: wrong or expired code, refused or used-up invite code, no connection (the three sentences are in `docs/decisions.md`).
4. **Tests against the local Supabase**, three new ones: sign-up by typed code (wrong code, send again, no connection, then the right code); the link opened in a second browser with nothing saved (finish screen, used-up invite code, no connection, then finished); a sign-in with no family on a device with a child, finished later, or left with "Use without an account".
5. `docs/supabase-setup.md` and `docs/accounts-spec.md`: sign-in is by code or link.

**For Philipp, to check in the Supabase dashboard:**
- The "Magic Link" and "Confirm signup" templates both carry `{{ .Token }}` and `{{ .ConfirmationURL }}` (you wrote that they do).
- Authentication, Providers, Email: the code is 6 digits and valid for an hour. The app's wording says "six-digit" and "one hour"; if either setting differs, tell me and I change the words.
- The parent from your test has a sign-in row and no family. The next time she opens the app in the browser where the link signed her in, she gets "Finish creating your account". In any other browser she can sign in with her email and the code, and gets the same screen.

**Wording, decided by Philipp and changed (pull request 73):** the privacy page now says of the email address "Only sign-in emails are sent to it.", and `docs/data-protection.md` says the same and names the consent button "Send me the sign-in code".

**CI:** the accounts check now tries up to three times to start the local Supabase. Twice on pull request 73 the start failed with "address already in use" on a different port each time (54322, then 54324), after every test had passed: those ports lie in the range the system hands out for outgoing connections.

**Not tried by me:** the live project (I cannot reach it or a real mailbox). The typed code depends on the live email template carrying `{{ .Token }}`; a quick real sign-up by you is the first true test.

To confirm (in `docs/decisions.md`, dated 2026-11-24): eight lines.

## Teaching fixes, job 4: the path strip on home (2026-11-24, pull request 71)

**Database: no change. Nothing that is saved changes. No spoken sentence.** Nothing is half done; this is the last of the four jobs.

- The strip draws **every stone of her current part**, in order: finished stones filled with a tick, her stone larger with the paw, stones ahead pale. The number drawn always equals the number in the text.
- A part with many stones has **smaller stones, none left out**; at 375 px the longest part (5 stones) fits, with the part's name on two lines.
- A test stands a child in **every part** of the path (starting in Stage 1 and in Stage 2), on its first, a middle and its last stone, and counts the stones drawn against the text, checks their order (finished, hers, ahead) and that all of them are inside the strip at 375 px.

To confirm (in `docs/decisions.md`, dated 2026-11-24): two lines.

## Teaching fixes, job 3: taking away through ten (2026-11-24, pull request 70)

**Database: no change. What is saved: no change. The steps of the lessons: no change.** Nothing is half done. Job 4 follows.

The picture is rebuilt, in the step-by-step exercise of "Sums to 20", after a miss, and in the stories:

1. **Three areas, always on screen**: what she has, Oreo's bowl, and under both a number line from 0 to 20.
2. **Start** (15 − 8): a red ten and five blue ones; the bowl empty, with eight outlined places as 5 and 3 and "− 8" above it; a marker at 15.
3. **Move 1, on her tap**: the five ones go into the bowl and stay there. One hop back from 15 to 10, "− 5". The line "15 − 5 = 10".
4. **Move 2, on her tap**: the ten breaks into ten blue ones in two fives; three go into the bowl. Seven remain, as five and two. A second hop, "− 3".
5. **"10 − 3 = ?"** until she has answered; the 7 appears only then. The number line is labelled at 0, 10 and 20 only, so no answer stands on it as a digit.
6. **Nothing disappears**: at the end she sees what is left, the full bowl, both hops and both little sums.
7. **"Show me again"** replays the moves from the start. Oreo is still during the moves.
8. **In the exercise** she makes the moves herself; **after a miss and in a story** the same picture plays on her taps (a round button beside the bowl, or a tap on the ones and the ten).
9. **It fits 375 x 667** with the answer keys on the screen at every move; a test measures it in the exercise, in her head and in a story.

The ten is drawn as two red fives side by side (as in Halves), which is what makes it fit.

**New sentences, all recorded** and committed (no clip is waiting):
- "Tap the red ten." (after "Now take the rest from the ten.")
- "Look at Oreo's bowl. See how many places are still empty."
- "Look at what is left of the ten. How many are there?"

**No longer used:** "Look at the row of dots. The ticked ones are taken. Count the ones still to take." and "The crossed-out ones are gone. Count the ones that are left." in this exercise (the second is still used for taking away on ten frames).

To confirm (in `docs/decisions.md`, dated 2026-11-24): eight lines, the main ones being the ten as two fives, the areas side by side also on a phone, and the round button for her taps.

## Teaching fixes, job 2: Halves (2026-11-24, pull request 69)

**Database: no change. What is saved: no change. The steps of the lessons: no change.** Nothing is half done. Jobs 3 and 4 follow.

With Philipp's correction: **no frames filled in pairs**. A number is a red ten standing as two fives, and blue ones.

- **Halving** parts the ten into its two fives, one to each side, and shares the ones, half to each side. Each half is read as five and some more. Under the picture: "half of 10 is 5, half of 4 is 2, 5 and 2 make 7". Under ten only the ones are shared; ten and twenty only part their tens.
- **Step by step**, for every number with a ten and ones (12, 14, 16, 18) at the step "half of a number, with its picture": she parts the ten (tap it, or the big button), shares the ones, is asked half of 10, half of the ones, then the whole. Each little sum ends in "?" until she has answered it.
- **The picture after a miss**, also in "in her head": the number parted to its two sides, the last sum still asking.
- **Doubles** (Sums to 20) use the same picture run backwards: two equal sides come together, the fives into a ten.
- Quarters of a set are unchanged.

**New sentences, all recorded** and committed (no clip is waiting):
- "Cut the ten in two. Tap the red ten."
- "Now share the ones. Tap the blue ones."
- "A ten is two fives. Half of ten is one five."
- "Look at one side. See how many blue ones it has."
- "Put the five and the ones of one side together."
- "Put the two fives together first. Then the ones."
- "Both sides are the same. Put them together."

The small questions ("Half of 10, how many is that?") and the praise ("Half of 10 is 5, half of 4 is 2. 5 and 2 make 7.") are put together from pieces already recorded, as the other sums are.

**No longer used:** "Both rows are the same. Count one row, then count on."

**Decided differently from the instruction, to confirm:** the step-by-step exercise is not a new step of the Halves lesson. A new step shifts the reward pace of the simulated child below the 7 to 10 days that were decided (a treasure every 6.5 days), and would have moved saved progress. Instead every teen number is worked step by step inside the existing step. If you want it as a step of its own, the treasure schedule has to be looked at with it.

To confirm (in `docs/decisions.md`, dated 2026-11-24): eight lines.

## Teaching fixes, job 1: See how many (2026-11-24, pull request 68)

**Database: no change.** Saved with a lesson's progress, new: whether Oreo has shown how to look (`shown`) and how long the frame is seen (`look`). Nothing else that is saved changes; no child's step or mastery changes. Jobs 2, 3 and 4 follow, one pull request each.

Philipp's correction is built in: **no pairs**. One structure everywhere: ones, fives and tens.

a. **Oreo shows it first, once**: an empty frame, the whole top row in one move ("A full row is five."), then some more underneath ("5 and 1 make 6."). Two examples, 6 and 8; she only watches, then "Now you".
b. **The frame is seen for a moment and then covered at every step**, also step 1: 2 seconds at first, 0.15 s shorter after each answer right first time down to 1 second, 0.3 s longer after a miss. No timer is shown.
c. **One "Peek again" per question**, then the button is gone.
d. **After a miss** the frame is uncovered with the top row lit as one block, and the hint names the five first.
e. **A child already past step 1** sees the demonstration once, the next time the lesson comes up, also in a warm-up.
f. **Step 3** is five and some more in three pictures, mixed and each seen for a moment: ten frame, two hands, a row of ones (first five dark, the rest light). The hands that come back with the answer always show the same five and some more as the picture; a test checks the two parts of picture and hands at every step. Praise is "5 and 1 make 6." again.

**New sentences, all recorded** with the same voice and committed (no clip is waiting):
- "A full row is five." (Oreo's demonstration; the hint for exactly five)
- "See how many places are empty." (after "A full row is five.", the hint below five)
- "First see the five. Then see how many more." (the hint on the hands and on the row of ones)

**No longer used:** "Count the pairs in twos. Then see if one is left over." (recorded for pull request 66).

**For the planning chat:** steps 1 and 2 now differ only in their numbers (both are a ten frame seen for a moment).

To confirm (in `docs/decisions.md`, dated 2026-11-24): eight lines of mine, the main ones being the two examples, the numbers of the look time, and where the demonstration is not shown.

## The first screens (2026-11-24, pull request 67)

**Database: no change. No spoken sentence added or changed.** Nothing is half done. Before and after pictures at 375 and 1280 px are in `docs/first-screens/` and in the pull request.

1. **A welcome for the grown-up** is the very first screen when there is no child on the device and nobody is signed in: Oreo, "Pawstep", one line saying what it is, and three full-size buttons of equal weight: "Create an account" (I have an invite code), "Sign in" (I already have an account), "Start without an account" (Everything stays on this device). The first two are behind the grown-ups' sum and open the existing create and sign-in flows; after signing in on a device with no child the app goes on to "who is going to play?". The third goes straight there. The two text links under the setup card are gone. A build without accounts has no welcome and starts at "who is going to play?" as before.
2. **Bug fixed: the animal pictures** were tiny on a wide screen. They are now at least 88 px at every width, in a grid that fills the card: three across on a phone, five across on anything wider. A test measures them at 375, 768 and 1280 px.
3. **Laptop layout**: the setup card and the starting-check card are centred and no wider than about 560 px; the nickname field and the two stage cards fill the card. On the starting check, "Start" is the big primary button and the grown-up's skip is a small button under it.

Not seen on the preview: the preview build has no accounts, so the welcome is only exercised by the tests against the local Supabase. It is first visible at pawstep.app after the merge.

To confirm (in `docs/decisions.md`, dated 2026-11-24): six lines, the main ones being the wording of the welcome's one line, and five pictures across instead of nine because of the 560 px card.

## "See how many", step 3 in pairs (2026-11-24, pull request 66)

**Taken back by pull request 68: there are no pairs any more (one structure: ones, fives and tens).** What follows is kept as the record of what was built then.

**Database: no change. What is saved: no change.**

- Step 3 of "See how many" is still a ten frame seen for a moment, now filled in pairs: the top and the bottom of each column, from the left; an odd number has one single at the end. Steps 1 and 2 fill along the top row as before.
- **One new sentence, recorded** with the same voice (Kokoro, `af_heart`) and committed in `app/voice/clips/`: "Count the pairs in twos. Then see if one is left over." It is the hint at step 3. **No clip is waiting to be recorded.** If you want it in another voice later, it is in `docs/voice-script.md` like every other sentence.
- At step 3 a right answer is praised with "7. You just saw it!" (already recorded), because there is no row of five to point at.
- A child already past step 3 is left where she is.
- The decisions on pull request 65 are written into `docs/decisions.md` as confirmed.

To confirm (in `docs/decisions.md`, dated 2026-11-24): four lines, about the wording of the hint, the praise at step 3, where the single counter stands, and that nothing saved is touched.

## Four fixes after the redesign preview (2026-11-24, pull request 65)

**Database: no change. Engine, lessons, what is saved: no change. Spoken sentences: none added or changed, no clip needs recording.** One recorded sentence is no longer used ("The dark blue ones are 5. How many more are there?"). Nothing is half done.

Before and after pictures are in `docs/fixes-65/` and in the pull request.

### 1. Ten or more things stand in fives

A new test opens every level of every game, before and after an answer, at phone and laptop width, and measures every row or column of ten or more like things for a clear gap after each fifth. The questions are drawn at random, so one run sees one question per level; I ran it many times, and it runs again with every check. What it found, and what was changed:

| Where | Before | Now |
|---|---|---|
| About how many? (the bones packed into tens) | a column of ten bones, evenly spaced | two fives with a gap, in every column, the ones left over too |
| Which place? (queue of 20), on a laptop | two rows of ten | each row in two fives |
| Equal groups, arrays with ten rows | ten rows evenly spaced | a gap after the fifth row |
| Fair shares, "How many groups?" before grouping | bones in one wrapped line | rows of ten, each in two fives |
| Fair shares, the bones still to share, and a bowl with more than five | wrapped line; an even column | rows of ten in two fives; a gap after the fifth bone |
| Halves and quarters, half or a quarter of a set | counters in one wrapped line | rows of ten in two fives; once shared, each group in rows of five |

Already in fives, checked by the same test: the rods, the loose blue ones, ten frames, the two rows for doubles, the dots of an array row, the fingers, the dots for "take away 9". Left as they are: the marks of a number line and the bar on Oreo's number line (lengths to scale, not things to count).

### 2. The rule of the pictures

In `docs/decisions.md`: numbers up to 20 on ten frames; above 20, and every question about tens and ones, red tens and blue ones; taking away through ten keeps the blocks.

Every place where a game showed the other picture, and what changed:

| Game | It showed | Now |
|---|---|---|
| See how many (High Five), steps 1 and 2 | 1 to 10 as a tower of blue ones | a ten frame; the hint is "The top row is 5. How many more are there?" |
| Which is more / less, to 20 | both numbers as blocks | both on small ten frames, the numeral under each after her answer |
| Oreo's Stories, "wants 10, has 4" | 4 as blue ones, "Show the blocks" | a ten frame, "Show a picture"; her answer fills the empty places in yellow |
| Zero in her head (5 − 5, 5 + 0) | a plate with what is left | ten frames (see 3) |

Looked at and left, with the reason in `docs/decisions.md`: the games whose question is about tens and ones even below 20 (Ten and some more, Pack ten, Fill the ten, the step-by-step 13 + ? = 20, and the others listed there); Sums to 20, Friends of ten and Friends of 20, which were on ten frames already; and the pictures that show a relation (two rows, number line, hundred square, bar model, fingers).

Steps 2 and 3 of "See how many" had become the same exercise; decided since then: step 3 fills the frame in pairs (pull request 66, above).

### 3. Sums with zero

- 5 − 5: five counters on a ten frame, then all five crossed out and still in their places, with "All 5 taken away." under the frame. So after "Show a picture", and after a wrong answer.
- 5 + 0 and 0 + 5: the counters, a plus sign, and a dashed empty box with 0, in the order of the sum.
- Checked every taking-away picture, hint and after-answer picture: the only sums that can end at zero or add zero are in "Zero in her head". Sums to 20 never takes everything away (the question maker keeps the number taken smaller) and crosses counters out instead of removing them; a test holds that. The plate stays in "How many on the plate?", where an empty plate is the lesson.

### 4. Home shows where she is on the path

A strip under her name: her stone with a paw on it, the next two stones of her part, the part's name and "stone 3 of 7". Always there, also before today's games; a tap opens the path, which can always be looked at. What can be played is unchanged. Home is still one screen at 375 x 667, 375 x 812 and on a laptop; Oreo is a little smaller. When today's games are done, home offers "Play together" and "Play again anyway"; the separate "The path" button is gone because the strip is always there.

To confirm (in `docs/decisions.md`, dated 2026-11-24): fourteen lines.

## Creating an account from the very first screen (2026-11-24, pull request 64)

**Database: no change. No spoken sentence added or changed.** Nothing is half done.

- On the first screen (a device with no child yet, in a build with accounts) there are now two lines under the form: "For a grown-up: I have an invite code, create an account" and, as before, "For a grown-up: I have an account, sign in". Starting without an account is still the default: the form with "Start" comes first.
- The new line is behind the same sum as the grown-ups' area and opens the same create flow (email and invite code, then the consent with its two boxes, then the emailed link).
- When the emailed link is opened on a device with no child, and the account has none either, the app goes straight on to adding the first child, with the line "You are signed in. Now add your first child." A parent whose account already has children sees her account as before.
- Tests: a new browser test against the local Supabase plays the whole way (first screen, sum, create, link, first child stored in the account); the device-only build is checked to show neither line.

To confirm (in `docs/decisions.md`, dated 2026-11-24).

## The child's home and the path, redesigned (2026-11-24, pull request 63)

**Database: no change. Engine, lessons, what is saved: no change. Spoken sentences: none added or changed, no clip needs recording.** Nothing is half done.

Design and layout only. Before and after pictures are in `docs/redesign/` and in the pull request.

1. **Home is one screen** at 375 x 667, 375 x 812 and on a laptop: the garden scene edge to edge, Oreo about a third of the screen's height in the middle, one button "Play today's games", under it the row of paws with the next reward. Her picture and name small at the top left, sound and "For grown-ups" small at the top right. When today's games are done, Oreo sleeps and the same screen offers "The path", "Play together" and "Play again anyway".
2. **The path is its own screen.** The part she is in is open: stones done, the stone she is on with Oreo on it, the next ones. Every other part is one line ("Counting in steps: 3 stones") that opens on a tap; finished parts fold the same way and carry a paw. A Stage 2 child's Year 1 stays one folded banner.
3. **"For parents: why this works" is gone from the child's screens.** Each lesson's note is in the grown-ups' area under "Progress by unit", as before. The small lines under the stones and the text about today's games are no longer shown (screen readers still get them).
4. **Oreo's things** is its own screen, opened from the paws on home: the bone store, the treasures, tricks and badges she has, and the next treasure, trick, badge and award as a shape each with the line that says what earns it.
5. **In every game Oreo and her speech bubble sit above the answers.** A test gives a wrong answer in every game level at 375 x 667 and checks that Oreo and all she says are on the screen without scrolling, with the answers under them. An empty picture area takes no room.
6. **No squared paper, no dark outline round cards**; the garden palette on the child's screens. Red and blue are still only tens and ones (tested on every child's screen).
7. **Setup**: pictures and stage cards on an even full-width grid.

Also on a "Play together" screen, reached from home after today's games: Race to 100, Quick Paws and the number machine.

Limits, written down in `docs/decisions.md`: buttons in a game stay at least 72 px, so on a 375 x 667 phone a few game pages are still taller than the screen (the last row of the number pad is below the fold in some levels); the explanation is always fully visible. Before today's games are done the path is not offered on home (`#path` opens it for testing).

To confirm (in `docs/decisions.md`, dated 2026-11-24): fourteen lines, the main ones being the path offered only after today's games, Oreo's things and playing together as own screens, and the squared paper retired in the grown-ups' area too.

## Pawstep, and the data protection wording (2026-11-24, pull request 62)

**Database: no change.** Nothing is half done.

1. **Data protection wording, from `docs/data-protection.md`, word for word.**
   - The consent screen: the three paragraphs given there, and two boxes, both unticked and both needed: the parent's agreement, and her agreement to the data being kept outside Kenya. The same two boxes where a parent who is signed in without a family gives her invite code.
   - The privacy page: the sections given there, in that order. The line about a lawyer is gone; the page ends "Version of 24 November 2026."
   - `CONSENT_VERSION` is `2026-11-24`. It is stored with every family made from now on.
   - Tests check the wording of the consent screen in full, that neither box is ticked for her, that the button needs both, and the privacy page's headings in order.
2. **The app is called Pawstep** wherever a parent or child sees the name: the browser title, the name and label on the home screen (the app manifest), the heading on the first screen and the home screen, the privacy page, the "how this app teaches" page, the downloaded file and the saved profile file.
   - Left as they are, so that no saved progress is lost: the repository name, the storage keys (`tens-and-ones.…`), the Worker names, and the start of a profile code (`TENS1.`).
   - **Spoken sentences that say the old name: none.** I searched every recorded sentence; the name is never spoken. No clip needs recording.
   - The lesson and the unit called "Tens and ones" keep their names: that is the maths, not the app.

**For Philipp, because of the new address**
- When the app is served from `https://pawstep.app`: in the Supabase dashboard set Site URL to `https://pawstep.app` and add `https://pawstep.app/` (with the slash) to Redirect URLs, or the emailed link will not bring a parent back signed in. Keep the old address there for as long as it is in use.
- Progress saved in a browser belongs to the address it was saved under. A family that has only played at the `workers.dev` address without an account will find an empty app at `pawstep.app`. With an account, signing in brings everything across; without one, the profile code in the grown-ups' area moves a child. Say if the old address should hand saved progress over by itself, as the Netlify address once did.
- The privacy page names "Resend" as the mail service, as the wording says. That is true once Resend is connected in Supabase.

To confirm (in `docs/decisions.md`, dated 2026-11-24).

## Accounts and sync (2026-11-23, pull request 61)

**Database: no change was needed.** No new file in `supabase/migrations/`; the app is built against exactly what `docs/supabase-setup.md` describes. New in `supabase/`: `config.toml`, the settings of the local Supabase the tests start (local addresses and local rate limits only; it changes nothing on the live project).

Built as `docs/accounts-spec.md` says. Nothing is half done. No new spoken sentences (a child sees and hears nothing of accounts).

**What a parent sees**
- In the grown-ups' area, a card "Your account": create an account (email, invite code, then one consent screen with an unticked box), or sign in to one that exists. We email a link; there is no password.
- After the link: "Signed in as ...". A child that was on the device is asked about once: "Keep this progress in your account?" Yes sends it; no keeps it on that device for good.
- Signed in: download everything stored (one file), sign out, delete the account. Removing a child under "Children on this device" deletes her on the server too.
- On a device with no child yet, the first screen has "For a grown-up: I have an account, sign in" (behind the sum, like the grown-ups' area).
- A privacy page, linked from the account card and reachable at `#privacy`. Its wording and that of the consent screen are the ones in `docs/data-protection.md` (see the section above).
- A child never sees a sign-in screen, an error from the network, or a wait.

**How it works**
- `app/src/account/`: `sync.ts` is the second `DataStore`; it wraps the device's store, so every screen reads and writes the device exactly as before. `merge.ts` merges two copies of a child by lesson. `remote.ts` is every call to Supabase. `account.ts` is sign-in, joining, sign-out, download, delete.
- Merge: for each lesson the state that is further along is kept whole (mastered by playing, then known, then passed, then the step; for equal progress the later date). Bones: what one device has plus the bones of the answers only the other device saw. Rewards: the union. Recent answers: the union, newest 5000.
- The server is written with the version rule: update only if the version is the one read; otherwise fetch, merge, write again.
- Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` the build has no account screens and no code path to a server. With them, the Supabase library is not even loaded until a parent asks for a sign-in link or the device already holds her sign-in: no request before that. Only the publishable key is used. `@supabase/supabase-js` is pinned to 2.119.2.

**Checks**
- `npm run check` now also starts a local Supabase from `supabase/migrations/` (Docker), runs `supabase/tests/two_accounts.sql` against it (21 of 21 must be ok), builds the app with the local address, and runs the browser tests in `app/e2e-accounts/`. CI does the same, with no change to the workflow file.
- Browser tests against the local Supabase (9, two of them at both widths): create an account and see the progress on a second browser profile; play offline on both, come online, merged as specified; delete the account and find nothing left; remove a child; wrong and used-up invite codes; "keep this progress?" answered no; download; sign out; the privacy page; a link used twice; and one parent trying every kind of request against another's rows with her own sign-in.
- Emails: the tests read the sign-in link from the local Supabase's own mailbox. No real email is sent or needed.
- Device-only: all earlier tests run on a build without the two values, plus one new test that such a build has no account anywhere and makes no request to anyone.
- 538 unit tests, 385 device-only browser tests, 11 account browser tests.

**For Philipp to do before families can use it** (nothing here can be done from the code)
1. In Cloudflare (Workers, `tens-and-ones-app`, Settings, Build, Variables): `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, as in `docs/supabase-setup.md`. Optional: `VITE_CONTACT_EMAIL`, the address the privacy page gives for questions about data; without it the page says "write to the person who invited you". It is a build value so that no address is in the repository.
2. In the Supabase dashboard, Authentication, URL Configuration: Site URL `https://tens-and-ones-app.philipp-79a.workers.dev`, and under Redirect URLs the same address **with a slash at the end** (`https://tens-and-ones-app.philipp-79a.workers.dev/`): that is where the emailed link sends the parent back.
3. An email sender, as `docs/supabase-setup.md` says. Until then only your own address receives the link.
4. An invite code (the SQL is in `docs/supabase-setup.md`).
5. The wording of the consent screen and the privacy page is decided: see `docs/data-protection.md`, which is also the record of what the law asks and how the app meets it. Whenever that wording changes, change `CONSENT_VERSION` in `app/src/account/config.ts` so that it is recorded which wording a parent agreed to.

**Limits you should know**
- The emailed link signs in the browser it is opened in. A parent who uses the app installed on the home screen of an iPhone will have the link open in Safari, which is a different place: she is then signed in there, not in the installed app. A six-digit code typed into the app would solve it; Supabase's built-in email cannot carry one on the free plan, so this waits for the email sender (then: one line in the email template, and a small field in the app).
- The server allows one link per address per minute and a few emails an hour on the built-in sender. The app says "Please wait a few minutes" when refused.
- Signing out and deleting the account leave the children on the device, playable as before. To clear a device, remove each child there.
- If the same child is played on two devices at the very same time, the one that syncs second may be taken back to the home screen once, when the merged progress arrives.
- Deleting the account removes it at once on the server. Another device that is still signed in notices at its next sync: it keeps its children, stops syncing, and its account card shows the invite-code step until the parent signs out there.

To confirm (in `docs/decisions.md`, dated 2026-11-23).

## From the planning chat: the Supabase backend exists (2026-11-23)

The project, tables, row-level security, invite check and account deletion are live and tested (21 of 21 in `supabase/tests/two_accounts.sql`). What is there and how to call it: `docs/supabase-setup.md`. The app side of `docs/accounts-spec.md` is built: see the section above. Not yet done by Philipp: the sign-in address in the dashboard, the two build variables in Cloudflare, an email sender.

## Two concepts she had not understood: step-by-step exercises (2026-11-21, pull request 59)

From Philipp's work with his daughter: she gets sums like 17 − 9 and 13 + ? = 20 right only by counting on her fingers, and the pictures did not show her a way. Nothing is half done. Six new sentences, all recorded.

1. **Taking away through ten, step by step** (a new second step of "Sums to 20"; try it at `#try=sums.10`). 17 − 9 is a red ten and 7 blue ones, with a row of nine dots for what is to be taken away.
   - She taps the blue ones: all seven go at once, crossed out, and "17 − 7 = 10" appears under the blocks. Seven dots are ticked.
   - "How many more do you still have to take away?" (2). A miss points at the row of dots.
   - The ten breaks into ten ones. "10 − 2 = ?" A miss crosses the two out.
   - Both little sums stay on the screen: 17 − 7 = 10, 10 − 2 = 8.
2. **The same picture wherever she takes away through ten in her head** (the steps "in her head" and "a story" of that lesson): after a miss, or when she asks for a picture, it is replayed step by step in the blocks. The two ten frames with crossed-out counters are gone for these sums. Adding still uses the ten frames.
3. **Friends of 20, step by step** (a new third step of "Friends of 20 and 100"; `#try=bonds.4`). 13 + ? = 20 is a red ten and 3 blue ones with seven empty places.
   - One question: "Look at the ones first. 3 and how many more make ten?" (7).
   - Then she watches: the seven arrive in yellow, 3 + 7 = 10; the ten ones become a second red ten; the sum at the top is complete, 13 + 7 = 20. "The same friends: 3 and 7."
   - (Pull request 60: at first it asked a second time, "So 13 and how many more make 20?", with the same answer. Philipp found that confusing, rightly: it is now shown, not asked.)
4. **Children who were already past these places are taken back to them, once.** A child who was at or past the new step of either lesson, or had passed or mastered the lesson by playing, stands at the new step when she next opens the app and passes the lesson again from there. Bones, treasures, tricks, badges: all kept. A lesson only known from the starting check is not touched.

New sentences (recorded with `tools/voice`, 944 clips now): "First take away the ones. Tap the blue ones." / "How many more do you still have to take away?" / "Look at the row of dots. The ticked ones are taken. Count the ones still to take." / "Now take the rest from the ten." / "Look at the blue ones. Count the empty places up to ten." / "Look at the ones first."

To confirm (in `docs/decisions.md`, dated 2026-11-21): taking children back to the new steps; the ones go in one tap, not one by one; the blocks instead of ten frames for taking away through ten; adding through ten and the tens that make 100 are left as they were.

The whole-path test with the two longer lessons, for the child who is right 3 times in 4: 130 days of play, a treasure every 4.0 days at first and 7.3 later, a trick every 21.3 days, longest wait 10 days.

## After the first test on a phone (2026-11-16, pull request 48)

Five fixes from Philipp's first test. Nothing is half done and no clips are waiting to be recorded.

1. **Rewards only for what she did herself.** A lesson the starting check marks as known gives no treasure, and does not count towards a trick or an award, until a due review of it is answered right first time. The starting check no longer hands anything out. Profiles that already held rewards from the check lose exactly those when they are next opened; lessons, bones and progress stay. Tests: `app/src/engine/rewards.test.ts` (the check gives nothing; a unit with a known lesson earns its trick only after that lesson is confirmed; old profiles are cleaned, and what was played is kept) and `app/e2e/phone-fixes.spec.ts`.
2. **Tricks have names and do something.** Each trick on the shelf shows its name. Tapped, Oreo says it ("Oreo can beg!") and makes one move that fits, then is still. Six new sentences, recorded with `tools/voice/`. Reduced motion: no move.
3. **Trick pictures fit their frames** at every width (tested from 320 to 1280 px).
4. **The parents' lock explains itself**: "This part is for parents. Answer to open it." above the question, as a plain form without Oreo.
5. **"For parents: why this works"** under every lesson in the garden opens that lesson's note and leads on to the approach page, without the lock.

To confirm (all in `docs/decisions.md`, dated 2026-11-16): what counts as "confirmed in review" (the first due review answered right first time, slow or not); the six trick sentences; the link under every lesson, closed ones too.

Not done, because it was not asked: the home button still says "For grown-ups" while the lock now says "parents".

## Two problems from Philipp's testing (2026-11-20)

Two pull requests: A a Stage 2 child starts in Stage 2 (56), B rewards come too thick (57). This section is updated as each is merged.

### A. A Stage 2 child starts in Stage 2 (pull request 56)

Nothing is half done, and no new sentences.

1. **The stage the parent picks is where new learning starts.** A Stage 2 child's next stone is the first Stage 2 lesson, whatever the check finds and also when it is skipped.
2. **The check looks for gaps properly**: two questions about each of the twelve Stage 1 lessons a Stage 2 lesson builds on, 24 questions. A lesson is a gap only if she misses both. One wrong answer changes nothing.
3. **A gap is a quick step back**: that one lesson stands on her path directly before the Stage 2 lesson that needs it, tagged "A quick step back", and starts one step below its last step.
4. **The garden**: a Stage 2 child sees the Stage 2 path; Stage 1 is one folded banner, "Year 1: known", that a parent can open.
5. **Tests** (`app/src/engine/apply.test.ts`, `app/e2e/path.spec.ts`): everything right starts at the first Stage 2 lesson; a single miss, in any of the twelve lessons or one in each, still starts in Stage 2 with nothing of Stage 1 on her path; a child who misses both questions about "Sums to 20" gets exactly that lesson directly before "Tens and ones sums".
6. **Existing profiles** are placed again by these rules when they are opened; what she earned by playing, her bones and her rewards are untouched.

Found on the way and fixed: a step back handed out a treasure by itself, because the steps it starts above were counted as passed.

To confirm (in `docs/decisions.md`, dated 2026-11-20): the check is 24 questions, which is nearer four minutes than three for a slow child; a step back for a two-step lesson starts at its first step; a Stage 2 child has a warm-up from day one.

### B. Rewards come at a steady pace, one a day (pull request 57)

Nothing is half done, and no new sentences: the new lines under the row of paws are shown, not spoken.

1. **Known lessons count for nothing.** A lesson the starting check marked as known brings no paw and does not count towards a trick, also after a review has confirmed it. This was the cause of "three treasures and a trick after one round": a warm-up confirmed several known lessons at once, and each then counted as if she had learnt it. Found on the way: a known lesson that review reopened gave all its lower steps as paws at once; it now counts from the step she plays it at.
2. **Never more than one reward on one day.** A reward is handed over when she has finished today's games. If she has earned more, the rest wait and come one a day, on the next days she finishes today's games: a trick first, then a badge, then an award, then a treasure.
3. **The schedule, retuned** (`app/src/engine/rewards.ts`): a treasure at every 6th paw for the first six, then at every 8th (19, and the welcome treasure); a trick at the 7th, 13th, 20th, 27th, 34th and 40th lesson mastered.
4. **Progress after every round, as before**: the row of paws fills, and new paws pop in. When the row is full the line says when the treasure comes: "Finish today's games and Oreo gets a treasure.", or "Finish tomorrow's games ..." if she has had a reward today.
5. **Existing profiles keep everything they have.** The earlier schedules gave more, so such a child is ahead of this one; how far is stored once, and her next treasure or trick takes as many new paws or lessons as it takes anyone.

**The numbers** (`app/src/engine/path.test.ts`; days are days of play, counted until she masters her last lesson)

| Simulated child | Welcome treasure | A treasure every (first six) | A treasure every (after that) | A trick every | Longest wait for any reward | Most on one day | Rewards |
|---|---|---|---|---|---|---|---|
| Right 3 times in 4 (the one you asked about) | day 1 | 4.0 days | 7.2 days | 20.7 days | **9 days** | 1 | 42 in 126 days |
| Always right | day 1 | 2.7 days | 3.4 days | 9.8 days | 4 days | 1 | 41 in 60 days |
| 85 percent at the first step, 7 points less each step | day 1 | 4.7 days | 10.8 days | 28.7 days | 16 days | 1 | 42 in 177 days |
| Right 3 times in 5, at every step | day 1 | 38 days (she gets three) | none | none | 57 days | 1 | 5 in 200 days |

Asked for, for the child who is right 3 times in 4: the welcome treasure on day 1 (yes), a treasure about every 4 to 6 days early on (4.0) and every 7 to 10 later (7.2), a trick about every 3 weeks (20.7 days), never more than 10 days without a reward (9).

**What is not met, and why**
- **"Never more than 10 days" holds for the child written into the test, not for every child like her.** I ran her ten times with different luck: a treasure every 4.0 to 6.3 days early on and every 6.7 to 8.5 later, a trick every 20 to 26 days, and a longest wait of 8 to 13 days, longer than 10 in four runs of ten. I compared 72 schedules; none brings that below three runs of ten. The cause is the one found on 2026-11-16: she has stretches in which she passes nothing new. A reserve would close it (hold back one earned treasure and hand it over once she has waited 10 days), but it changes what the row of paws promises, so it is left out. What would really shorten these waits is the engine change noted under "What to improve next": a child at 3 in 4 should not be stuck on one step for a week.
- **The weaker children wait much longer.** The child who fades with every step waits up to 16 days; the child at 3 in 5 gets five rewards in 200 days (before this change: eleven). She achieves little, so a schedule tied to achievement gives her little. This is the child a "stuck" sign for the parent, or the engine change noted below, would help more than any schedule.

Decided on 2026-11-20 (Philipp left these to Claude Code; they are under "Decided" in `docs/decisions.md`): no reserve, so the 10-day limit is a target and not a guarantee; every reward comes at the end of today's games; badges and awards as built. Still to confirm: the order when several rewards wait.

## Problems from the test with Philipp's daughter (2026-11-16)

Four pull requests, in this order: A "Start again" (52), B the garden as a path, C rewards early and often, D change name or picture. This section is updated as each is merged.

### A. "Start again" did not reset the profile (pull request 52)

**I could not reproduce it the way it was described.** On one screen, the reset works. What I tried, all as browser tests in `app/e2e/reset.spec.ts`, at 400 px and laptop width:

1. Exactly the described path, played for real: a child is added, the whole starting check is answered, a whole part of today's games is played and bones are earned, then Start again and confirm. Without a reload the starting check is offered again, what is saved is a new profile (same nickname, picture and stage; no lessons, no answers, bones 0, no treasures, tricks or awards), the home screen shows 0 bones, no shelf, today's games not done and a fresh path, today's games start from the first step, and it is still so after a reload. **Passes.**
2. A Stage 2 child far along, with treasures, a trick and today's games finished. **Passes.**
3. Remove, after the same real play: nothing of the child is left on the device, and a child added with the same name is new. **Passes.**
4. Add a child, after the same real play: the new child is new, the first child's saved data is identical before and after, also after the second child is removed. **Passes.**
5. **The app open in a second window on the same device while Start again is pressed in the first. This failed**, and is the only way I found to make the old progress come back: the second window kept the old progress in memory, went on showing it, and its next save (the end of a round, a reward) wrote all of it back over the reset.

**Cause of 5, and the fix.** Each window reads the child's data once and afterwards saves the whole of it from memory. Nothing told a window that the saved data had been changed by another one. Now a window reads what is saved again whenever another window changes it and whenever it comes back into view; if it differs, the window takes it over and returns to the home screen (`app/src/app/useData.ts`).

**What I cannot tell** is whether this is what happened on Philipp's phone. It fits if the app was open twice, for example as the installed app and in a browser tab, or in two tabs. Two things would help: whether the app is installed on the home screen as well as opened in the browser, and whether it is an iPhone. On an iPhone the installed app and Safari keep separate saved data, so a reset in one never reaches the other; that cannot be changed from inside the app, and if it is the cause, the reset has to be done in the one she plays in.

### B. The garden is a path (pull request 53)

Nothing is half done. One new sentence, recorded: "First finish this one."

1. **One fixed order** per stage, as data (`PATH_ORDER`), respecting every prerequisite, units one after another. It is the order the garden already had; a test now holds it.
2. **At most two lessons open for new learning**: the next stone and, where the order allows, one alternative. A new child sees two open stones and 39 padlocks, where she saw a dozen open stones before.
3. **A locked stone** shows a padlock. Tapped, it opens nothing: Oreo points at the stone that opens it and says "First finish this one.", and that stone comes into view.
4. **The next stone** is larger, softly lit, with Oreo on it. **Passed stones** show their steps as dots that fill, then a paw when mastered.
5. **Free play** after today's games is only for stones she has passed at least once.
6. **After the starting check**, what lies before her starting point shows a tick and "Known, to be checked in a warm-up."
- **Test with the simulated children**: after every round of 200 days, for all four children, at most two lessons are open for new learning, and two do stand open at times.

The whole-path results did not change: the engine already gave her the first lessons in path order; what changed is what is open, what is shown and what can be tapped.

To confirm (in `docs/decisions.md`, dated 2026-11-16): the rule for the alternative stone; that a lesson begun earlier and lying further on than the path has got is locked until she reaches it (its progress is kept); that Oreo stands on the next stone also after today's games are done.

### C. Rewards early and often (pull request 54)

Nothing is half done. Three sentences recorded (two new, one changed).

**What she gets now**
- The first time she finishes today's games: a welcome treasure, her choice of two.
- A **paw** for every step she passes and every lesson she masters. A treasure at the 1st, 3rd and 6th paw, then at every third.
- A trick at the 2nd, 5th, 9th, 14th, 20th and 27th lesson mastered.
- A badge for every unit finished, the rosette or trophy for a stage, the crown for the stretch lessons.
- Lessons known from the starting check count only once a review has confirmed them, as before.

**What she sees**
- "Oreo's things" on the home screen shows everything, earned or not; what is not hers yet is a grey shape, and each row has a line saying what earns the next one.
- After every round: a row of paws filling up towards the next treasure, with Oreo beside it.
- The stone that changed is shown changing at the end of the round, with Oreo's matching animation.

**The whole-path test, for the child who is right 3 times in 4** (`app/src/engine/path.test.ts`; days are days of play)

| | As asked (treasures at the 1st, 3rd, 6th, 10th, 15th, 21st lesson passed) | As built (treasures by paws) |
|---|---|---|
| First treasure | day 1 (the welcome treasure) | day 1 |
| First trick | day 4 | day 4 |
| Longest gap between two rewards | 14 days | **6 days** |
| Gaps longer than 5 days | 8 | 2 |
| Rewards on the whole path | 30 | 73 |

**The gap is not 5 or less, and I could not make it so with a schedule.** I changed the schedule as asked, and this is how far it goes:
- Treasures are now counted in paws instead of lessons passed. That is the change I chose.
- I ran the same child ten times with different luck. As asked: the longest gap was 13 to 21 days. As built: 5 to 10, usually 6; in four runs of ten no gap was longer than 5.
- Even a reward for every single step, every lesson passed and every lesson mastered (145 rewards) leaves a gap of 6 in three runs of ten. The cause is not the schedule: this child has stretches of up to 9 days in which she passes nothing new.
- Two things would close it, and both are yours to decide: a reward for something that grows every day whatever she achieves (which rewards minutes, and the spec rules that out), or a change to the engine so that a child at 3 in 4 is not stuck on one step for a week.

The other simulated children: always right, longest gap 2 days; the child who starts at 85 percent and fades with every step, 14 days and seven gaps longer than 5 (she is stuck for longer); the child at 60 percent keeps no lesson mastered and gets 11 rewards in 200 days, four of them in her first week. For her the rewards do not come often, because she achieves little; that is the engine holding her back, as it should, and the reward schedule cannot and should not hide it.

To confirm (in `docs/decisions.md`, dated 2026-11-16): paws instead of lessons passed for treasures; about fifty treasures, several of a kind; one line per row in "Oreo's things" instead of one per grey shape; the unit badge is the paw badge from `art/awards/`.

### D. Change name or picture (pull request 55)

Nothing is half done, and no new sentences.

- In the parents' area, under the child's name: "Change name or picture". The nickname follows the same rules as when a child is added; the picture is one of the same nine.
- Saving changes only those two things. Progress, bones, treasures, tricks, awards and the review schedule stay exactly as they were. The stage is not changed here.
- The new name and picture show at once in the parents' area, on the home screen and in the profile chooser.
- Browser test (`app/e2e/edit-profile.spec.ts`): a child plays a round and earns bones and a treasure, a second child is added, both name and picture are changed, and every other part of the saved profile is compared and is identical before and after; the other child is untouched; Cancel changes nothing; an empty name cannot be saved.

## Oreo's animations (2026-11-16, pull request 51)

Nothing is half done. No new sentences: the tricks use the six recorded in pull request 48.

10. The ten animations in `art/rigs/animations.json` are built in the app with the Web Animations API (`app/src/ui/animate.ts`), from the data. The GIFs are not shipped.
    - **Tail wags**: `wag-happy` after a right answer; `wag-proud` at the end of a round, on the treasure card and beside an award.
    - **The hop** (`hop-celebrating`): at the end of a round with at most one miss, which covers every round that masters a lesson.
    - **The hello rock** (`wave-hello`): once when the app is opened, and where a child first meets Oreo.
    - **Each trick's own animation**, on the trick shelf and on the trick reward, with its spoken name.
    - Each plays once and ends as the still picture. With reduced motion she is the still picture.
    - **Never while a question is open**: a browser test walks all 111 game levels, taps wrong answers, and fails if anything on any picture of Oreo is moving.

To confirm (in `docs/decisions.md`, dated 2026-11-16): the wagging Oreo replaces the "Oreo with a present" picture on the treasure card; the hop is tied to "at most one miss" and not to mastery separately; `wag-happy` is not also used as a home screen greeting.

Not done: the waving paw, which `art/rigs/README.md` says needs a second drawing.

## More from the phone test (2026-11-16, pull request 49)

Nothing is half done and no clips are waiting to be recorded. One thing needs Philipp: the pull request that adds rule 9 to `CLAUDE.md` is open for him to merge, because that file is at the repository root.

6. **Under "For grown-ups" on the home screen**: "Progress, settings, and why the app teaches this way."
7. **The lock** (replaces fix 4): "For grown-ups", then "To open this area, solve this sum. It keeps children out of the settings.", then the sum. After a wrong answer: "That is not it. Try this one." Still a plain form without Oreo.
8. **The estimating steps of Count and guess** (Guess, then check; Guess a heap):
   - One "Peek again" per heap, then the button goes.
   - After every answer the same bones move into tens and ones, each full ten in a red frame, and Oreo says the number and why: "12. That is 1 ten and 2 more, so 10 is nearest." (50 sentences, one per heap size).
   - The instruction is "Look at the whole heap. Is it a little, or a lot? Now pick the number that is closest."
   - The first time, Oreo shows how: a heap of 11, "Hmm, that looks like about ten.", she picks 10, the bones pack into a ten and one more.
   - Every heap the maker can show is tested: exactly one choice is nearest, and any other is at least twice as far away.
9. **Say what to do, never only what not to do.** A test fails if any spoken sentence or on-screen text in the games begins with "Don't", "Do not" or "No ".

### Sentences changed for rule 9 (all recorded again)

| Before | Now |
|---|---|
| How many can you see? You do not need to count. Look for the five. | How many can you see? Look for the five, then see how many more there are. |
| You do not need to count them all. The top row is 5. How many more are there? | The top row is 5. How many more are there? |
| You do not need to count them all. The dark blue ones are 5. How many more are there? | The dark blue ones are 5. How many more are there? |
| You do not need to count every block. Count the red tens in tens: 10, 20, 30. Then add the blue ones. | Count the red tens in tens: 10, 20, 30. Then add the blue ones. |
| You do not need to count them all. Look for small groups you know. | Look for small groups you know, and put them together. |
| Guess how many there are. You do not need to count. | Look at the whole heap. Is it a little, or a lot? Now pick the number that is closest. |
| No ones left! Break a ten into 10 ones. | The ones are all gone! Break a ten into 10 ones. |
| You have enough ones. No need to break a ten. | You have enough ones. Take away a one. |
| Not enough left for a ten. They stay ones. | Fewer than ten are left, so they stay ones. |
| That is not far enough yet. | Walk a little further. |

New: "Watch Oreo first.", "Hmm, that looks like about ten.", "Now it is your turn.", and the 50 "… so … is nearest." sentences. Removed, because nothing says them now: "Let's check.", "Let's check. Count them and see which number is nearest.", "Let's check. Pack them in tens and see which number is nearest."

To confirm (in `docs/decisions.md`, dated 2026-11-16): the wording of the "nearest" sentences, especially "nearly 2 tens"; that the demonstration also comes before a child's first heap to 100; that the other quick-look games keep their unlimited peek; the four sentences with "not" that were left alone.

I cannot listen to the recordings: the 59 new clips are checked for existing and for length only.

## "Done means", line by line

| The spec says | State |
|---|---|
| Every skill of Stages 1 and 2 has a playable lesson with all its steps | **Yes.** 41 lessons in 14 units, 25 games, 108 levels. Table below |
| A wrong-answer explanation for every question type | **Yes.** Each lesson's pull request lists them; the browser tests play a wrong answer at every level and read the explanation |
| A parent note for every lesson | **Yes.** 41 notes with source and strength, from `docs/research.md` in its own words; a test fails if one overstates |
| Its sentences recorded | **Yes.** 935 clips, none missing; a test fails if a clip has no recording |
| A child who answers correctly goes from an empty profile to the end of Stage 2 | **Yes.** All 41 lessons, the last on day 59 |
| A child at about 60 percent is held back, given easier steps and review, and never has nothing to do | **Yes, with a warning.** She is held back and never has an empty day, but she keeps nothing mastered. See the whole-path test below |
| All checks in "Checks for every lesson" pass | **Yes.** 538 unit tests, 385 device-only browser tests and 11 account browser tests at 400 px and laptop width, on every pull request and on its Cloudflare preview |
| The live game is untouched and still works | **Yes.** No commit of this build touches `index.html`, `audio/`, `wrangler.jsonc` or `netlify.toml`. The reference test still reads the live game and compares the eleven ported games with it, draw by draw |

## What was built, by unit

| Unit | Lesson (skill) | Steps | Played with |
|---|---|---|---|
| Stage 1: Counting | Count to 20 (s1-count) | 3: see, see, sketch | Count and guess |
| Stage 1: Counting | See how many (s1-see) | 3: see, see, sketch | High Five |
| Stage 1: Counting | Zero (s1-zero) | 2: see, head | Count and guess |
| Stage 1: Counting | Guess, then check (s1-estimate) | 1: see | Count and guess |
| Stage 1: Numbers to 20 | Number names to 20 (s1-names) | 2: see, head | Hear and type |
| Stage 1: Numbers to 20 | Ten and some more (s1-teens) | 3: see, see, head | Ten and some more |
| Stage 1: Numbers to 20 | More or less, to 20 (s1-compare) | 2: see, head | More or less |
| Stage 1: Numbers to 20 | First to tenth (s1-ordinal) | 1: see | More or less |
| Stage 1: Patterns and steps | What comes next (s1-pattern) | 1: see | Skip and spot |
| Stage 1: Patterns and steps | Steps of one, two and ten (s1-skip) | 2: see, head | Skip and spot |
| Stage 1: Patterns and steps | Odd and even to 20 (s1-oddeven) | 2: see, head | Skip and spot |
| Stage 1: Adding and taking away to 20 | Adding (s1-add) | 3: see, sketch, head | Sums to 20 |
| Stage 1: Adding and taking away to 20 | Taking away (s1-sub) | 3: see, sketch, head | Sums to 20 |
| Stage 1: Adding and taking away to 20 | Friends of ten (s1-ten) | 3: see, head, use | Friends of Ten, Oreo's Stories |
| Stage 1: Adding and taking away to 20 | Doubles (s1-doubles) | 2: see, head | Sums to 20 |
| Stage 1: Adding and taking away to 20 | Sums to 20 (s1-calc20) | 4: see, see (step by step), head, use | Sums to 20 |
| Stage 1: Halves | Halves (s1-half) | 3: see, see, head | Halves and quarters |
| Stage 1: Money | Coins and notes (s1-money) | 2: see, head | Money |
| Stage 2: Tens and ones | Pack in tens (s2-count) | 2: see, see | Pack Ten |
| Stage 2: Tens and ones | Tens and ones (s2-place) | 5: see, see, sketch, see, head | Quick Look, Oreo's Walk, Number Names |
| Stage 2: Tens and ones | Number names to 100 (s2-names) | 3: see, head, head | Number Names, Hear and type |
| Stage 2: Tens and ones | Build and split (s2-regroup) | 4: see, see, see, head | Pack Ten, Oreo's Walk, Another way |
| Stage 2: Numbers on the line | See how many, new patterns (s2-see) | 2: see, sketch | New patterns |
| Stage 2: Numbers on the line | Guess a heap (s2-estimate) | 1: see | Count and guess |
| Stage 2: Numbers on the line | More or less, to 100 (s2-compare) | 2: see, head | More or less |
| Stage 2: Numbers on the line | Eleventh and beyond (s2-ordinal) | 1: see | More or less |
| Stage 2: Numbers on the line | The nearer ten (s2-round) | 2: see, head | More or less |
| Stage 2: Counting in steps | Steps of two, five and ten (s2-skip) | 3: see, see, head | Jump in Tens, Skip and spot |
| Stage 2: Counting in steps | Odd and even to 100 (s2-oddeven) | 1: head | Skip and spot |
| Stage 2: Counting in steps | Number patterns (s2-sequence) | 1: head | Skip and spot |
| Stage 2: Adding and taking away to 100 | Friends of 20 and 100 (s2-bonds) | 5: see, see, see (step by step), see, head | Friends of Ten, Friends of 20 and 100 |
| Stage 2: Adding and taking away to 100 | Mystery numbers (s2-inverse) | 3: see, see, head | Mystery Box |
| Stage 2: Adding and taking away to 100 | Tens and ones sums (s2-calc) | 6: see, see, sketch, see, head, use | Jump in Tens, Tens and ones sums, Break a Ten, Oreo's Stories |
| Stage 2: Equal groups | Equal groups (s2-times) | 3: see, sketch, head | Equal groups |
| Stage 2: Equal groups | Times tables (s2-tables) | 2: see, head | Equal groups |
| Stage 2: Equal groups | Fair shares (s2-divide) | 3: see, sketch, head | Fair shares |
| Stage 2: Quarters | Quarters (s2-quarter) | 4: see, see, sketch, head | Halves and quarters |
| Stage 2: Money | Amounts of money (s2-money) | 3: see, sketch, head | Money |
| Stretch: Across a ten | Fill the ten (x-fill) | 5: see, see, sketch, head, use | Fill the Ten, Oreo's Stories |
| Stretch: Across a ten | Break a ten (x-break) | 2: see, head | Break a Ten |
| Stretch: Across a ten | Find it on the line (x-line) | 1: see | Oreo's Walk |

"see, sketch, head, use" are the spec's four steps: the full picture, a simpler drawing, numbers only, a story or mixed question. From the "head" step on, answers are typed on the number pad.

Around the lessons:
- **The engine** (`app/src/engine/`): a rating per lesson; a step passed with 5 of 6, dropped at 2 or fewer; mastery on two different days; review after 1, 3, 7, 14 and 30 days; reopening after two misses; today's games (warm-up, two new rounds, one to get stronger); the starting check; the choice card; the pause when she is guessing.
- **The garden path** as the home screen, built from `art/props/`; Oreo with eleven poses from `art/puppy/`.
- **Rewards that follow mastery**: a treasure per lesson (she picks one of two), a trick per unit, an award per stage.
- **Profiles** on the device: nickname, animal picture, stage, progress; several children; a profile as a code or file for another device. All storage behind one interface.
- **The parents' area** behind an adult check: time this week, strong / weak / slow, progress by unit, the notes, how to help, settings. One page on how the app teaches, with the sources.
- **Race to 100, Quick Paws and the number machine**, ported; open after today's games.
- **Offline and installable**; buttons of at least 72 px; red and blue only for tens and ones; plain question screens; nothing moves when the device asks for no motion.

## Where the spec was not met, or was bent

1. **"Which story?" is not built** (the same questions dressed as bones, balls or stepping stones). Every story sentence is a recording about bones; two more dressings would be about four hundred more clips. The other three choice cards exist: which first, which stone, which treasure.
2. **Ten lessons end with their picture**, although the spec says every lesson ends without it: Count to 20, See how many, Guess then check, First to tenth, What comes next, Pack in tens, See how many (new patterns), Guess a heap, Eleventh and beyond, Find it on the line. In eight of them the picture is the task: there is nothing to count, see, guess or point at without it. "Pack in tens" and "Find it on the line" are the two that could get a step in her head and do not have one yet.
3. **Two places are under 72 px**: the squares of the hundred square (about 31 px on a phone) and the places of the queue of ten (64 px wide, 72 px high).
4. **The voice is cut by lesson family, not strictly by unit**: twelve packs, the one needed everywhere 0.4 MB (the single file was 7 MB).
5. **Tricks repeat**: the art has six, the path has fourteen units. Four of the seven award pictures are unused.
6. **The currency setting has one entry**, Kenyan shillings.
7. **Not checked on a real phone or tablet, and not with a real child.** Everything was played by browser tests at 400 px and 1280 px. This is the biggest gap in the whole build.

## Decisions

All 178 are in `docs/decisions.md` under "Decided during the build, to confirm", each with its reason. The ones I would look at first, because they change what a child meets:

1. **The starting check** marks a whole Stage 1 unit as known when a Stage 2 child answers its one question right, and each unit is asked about through one lesson I chose (Count to 20, Ten and some more, Steps of one two and ten, Sums to 20). One right tap carries a lot.
2. **One game level is one lesson step**, and where a lesson would have had nine steps, levels share a step ("Tens and ones sums" has six).
3. **The spec's one lesson name per row became several lessons**, one per skill (for example "More or less" is five lessons), so that each skill has its own stone and its own mastery.
4. **A guess is answered by choosing the nearest of three numbers set well apart**, not by naming the count.
5. **The adult check** is one times-table fact. It keeps a six year old out by accident, not on purpose.
6. **The parent notes use five strength words** (strong, promising, mixed, moderate, expert guidance), not the spec's three, so that guidance is not called evidence.
7. **The only sentence naming the curriculum** is on the approach page: "for learners following the Cambridge Primary curriculum, Stages 1 and 2, the Number part". The legal check in the open questions still stands.
8. **Oreo is "she"**, and two games were renamed (Oreo's Walk, Oreo's Stories).

## Clips

- 944 clips (`app/voice/script.json`; readable as `docs/voice-script.md`): 541 keep their recording from the live game, 403 were recorded for the app with `tools/voice/` (Kokoro, voice `af_heart`).
- Missing: none (`app/voice/missing.json` is empty).
- Nobody has listened to the 338 new ones. They are machine voice of the same kind as the live game's; a few will have odd stress and want recording again by ear. The stitched sentences ("8, plus, 5. How many altogether?") are the most likely to sound wrong.

## The whole-path test (200 days, `app/src/engine/path.test.ts`)

| Child | Mastered | Steps up (jumped) | Steps down | Reopened by review | Tricks |
|---|---|---|---|---|---|
| Always right | 41 of 41, the last on day 60 | 40 (23) | 0 | 0 | 6 |
| Right 3 times in 4 | 41 of 41, the last on day 126 | 57 (10) | 4 | 46 | 6 |
| Right 3 times in 5, at every step | 0 of 41 at the end | 62 (8) | 62 | 67 | 0 |
| 85 percent at the first step, 7 points less each step | 39 of 41 | 88 (17) | 45 | 38 | 6 |

For all four: never a lesson that was not open, never a day with nothing to do, never more than four rounds a day, no lesson mastered on the day its last step was first passed, reviews at 1, 3, 7, 14 and 30 days, each reward once and only for mastery.

What it shows, honestly:
- **A child who is right only three times in five at every step keeps nothing.** She masters lessons and loses them again in review (two misses in a row reopen a lesson), and is given a step back 62 times. The app holds her back as the spec says, but it does not help her forward, and nothing tells her parent. A real child is not equally weak at every step, so this is the worst case; still, a "stuck" sign in the parents' area is the first thing I would add.
- **Reopening is frequent even for a good child**: 46 times in 200 days at 75 percent. Each costs only one good day to win back, but it may feel like going backwards. Worth trying "two misses on two different days" instead of two in a row.
- A child who is always right needs about two months at one session a day for all 41 lessons.

## What to improve next

In the order I would do it:

1. **Put it in front of the first child, on her own phone, and watch.** Nothing below matters as much. Things to watch for: whether the number pad needs an introduction; whether the choice cards mean anything to a child who cannot read the lesson titles (they have no pictures yet); whether "in her head" screens with the picture back are too tall; whether the hundred square can be hit.
2. **A "stuck" sign in the parents' area**, when a lesson has been dropped or reopened several times: the app currently holds such a child back without telling anyone.
3. **Soften reopening**: two misses on two different days, instead of two in a row.
4. **Listen to the new recordings** and record again what sounds wrong.
5. **Pictures on the choice cards** (the lesson's own picture, small).
6. **More than one question per lesson in the starting check**, or a second question when the first is right, before a whole unit is marked as known.
7. **A last step in her head for "Pack in tens" and "Find it on the line".**
8. **"Which story?"**: decide whether it is worth four hundred clips, or whether the stories can be dressed in pictures only.
9. **More tricks and awards** in `art/`, so that no trick repeats.
10. The remaining open questions in `docs/decisions.md` (name and positioning near "Cambridge", the legal check on children's data) are untouched by this build and still open.

## How each pull request is done

1. Branch from `main`, one lesson or engine piece. A new lesson gets a design note in the pull request before the code.
2. `npm run check` in `app/` (lint, types, unit tests, build, browser tests at 400 px and laptop width).
3. Push, open the pull request, wait for CI and the Cloudflare build to be green.
4. Play it on the preview: `E2E_BASE_URL=https://<branch>-tens-and-ones-app.philipp-79a.workers.dev npm run e2e` (branch name with `/` as `-`).
5. Merge, then start the next from the new `main`. This file is updated in every pull request.

New or changed sentences: `npm run voice:todo`, record with `tools/voice/record.py` (see `app/README.md`), commit `app/voice/clips/`. The Kokoro model can be fetched from GitHub releases (`kokoro-onnx`, model-files-v1.0).

## Done

| # | What |
|---|---|
| 1 to 8 | Scaffold, reference check of the live game, question makers, blocks, voice player, pictures, round and session rules, home and game screens, High Five |
| 9, 10 | Oreo's poses and icon; Pack Ten |
| 25 | Profiles and storage (`app/src/data/`): several children per device, one storage interface, a profile as a code for another device, saved data checked when read |
| 26 | The app runs on the engine and on profiles: first-run form for a grown-up, who is playing, today's games from the engine (warm-up, two new rounds, one stronger), steps instead of levels, free play only after today, a round counts only when finished. Old `session/` code removed. Browser tests rewritten (116) |
| 27 | The starting check (one question per lesson, a grown-up may skip), the choice card (which stone, which first), the pause when she is guessing |
| 28 | The path as a garden walk on the home screen, built from `art/props/`: a stone per lesson, a signpost per unit, treasures on mastered stones, Oreo at today's lesson |
| 29 | Rewards that follow mastery: a treasure per lesson (she picks one of two), a trick per finished unit, an award per stage; the tricks on the home screen |
| 30 | The parents' area behind an adult check: time this week, strong / weak / slow, progress by unit, a note with source and strength for every lesson, how to help, settings (sound, stage, currency, Star's sister, start again), children on the device, moving a profile as a code or file. One page on how the app teaches, with the sources |
| 31 | Look and feel: buttons at least 72 px, red and blue only for tens and ones, plain question screens, no motion when the device asks for none, offline with the voice, installable |
| 32 | **Sums to 20**: four lessons on ten frames (Adding, Taking away, Doubles, Sums to 20), twelve levels, the number pad from "in your head" on. 17 of 41 lessons are playable |
| 33 | **Tens and ones sums, adding**: two two-digit numbers in blocks, as a sketch, in her head (34 + 25, no new ten). Part of the lesson s2-calc, which now has six steps |
| 34 | **Friends of 20 and 100**: pairs that make 20 on two ten frames, tens that make 100 as rods, both in her head |
| 35 | **Ten and some more** (numbers 10 to 20 as a ten and ones, a new Stage 1 lesson) and **another way** to make a number (34 as 2 tens and 14 ones, two more steps of Build and split). 18 of 41 lessons are playable |
| 36 | **Number names to 20** (read the word, hear and type: a new Stage 1 lesson) and **hear and type to 99** (a third step of Number names to 100). 19 of 41 lessons are playable |
| 37 | **See how many, new patterns** (dots in dice patterns and in two loose groups, shown for a moment). 20 of 41 lessons are playable. The additions to the existing games are complete |
| 38 | **More or less**: five lessons (More or less to 20 and to 100, The nearer ten, First to tenth, Eleventh and beyond), eight levels. 25 of 41 lessons are playable |
| 39 | **Skip and spot**: six lessons (What comes next, Steps of one two and ten, Odd and even to 20, Steps of two five and ten, Odd and even to 100, Number patterns), nine levels. 30 of 41 lessons are playable |
| 40 | **Equal groups**: two lessons (Equal groups, Times tables), five levels. 32 of 41 lessons are playable |
| 41 | **Fair shares**: dealing bones into bowls, making groups, dividing in her head. 33 of 41 lessons are playable |
| 42 | **Halves and quarters**: two lessons (Halves, Quarters), seven levels. 35 of 41 lessons are playable |
| 43 | **Money**: two lessons (Coins and notes, Amounts of money), five levels, Kenyan shillings drawn in code. 37 of 41 lessons are playable |
| 44 | **Count and guess**: four lessons (Count to 20, Zero, Guess then check, Guess a heap), seven levels. **All 41 lessons are playable.** The starting check now marks a whole Stage 1 unit as known for a Stage 2 child |
| 45 | The whole-path test: four simulated children play 200 days through the app's own rules; gating, mastery, review and rewards are checked for each |
| 46 | The voice pass: twelve packs by lesson family (the first is 0.4 MB, not 7 MB), 15 clipped commands rewritten as whole sentences, Oreo's two introductions with the "Star's sister" switch, unused sentences and recordings removed |
| 47 | The final report (this file) |
| 48 | After the first phone test: rewards only for what she did herself (and taken back from existing profiles), named tricks that speak and move, trick pictures that fit, a parents' lock that explains itself, "why this works" under every lesson |
| 49 | More from the phone test: a line under "For grown-ups", the lock says what to do, estimating reworked (one peek, the same bones pack into tens and ones, Oreo says why and shows how the first time), and the rule "say what to do" with its test and ten rewritten sentences |
| 50 | `CLAUDE.md`: the rule "say what to do, never only what not to do" (merged by Philipp) |
| 51 | Oreo's ten animations from `art/rigs/`, played from the data: tail wags, the hop, the hello rock, each trick's own; never while a question is open |
| 52 | "Start again", "Remove" and "Add a child" tested by real play; a second open window no longer brings old progress back |
| 53 | The garden is a path: one order as data, at most two stones open, padlocks, a lit next stone, steps and paws on passed stones, free play only for passed stones |
| 54 | Rewards early and often: the welcome treasure, treasures by paws, tricks by lessons mastered, unit badges; "Oreo's things" shows everything; paws and the changing stone after every round |
| 55 | "Change name or picture" in the parents' area: only those two change |
| 56 | A Stage 2 child starts in Stage 2: the check looks for gaps (two questions a lesson), a gap is a quick step back, Stage 1 is a folded banner, existing profiles placed again |
| 62 | The app is called Pawstep; the consent screen (two boxes) and the privacy page use the wording of `docs/data-protection.md` |
| 61 | Accounts and sync: parent sign-in by emailed link with invite code and consent, sync by lesson through a second DataStore, download and delete, privacy page; checks against a local Supabase |
| 60 | Friends of 20, step by step, asks once: the second question had the same answer as the first |
| 59 | Step-by-step exercises in the blocks: taking away through ten ("Sums to 20") and friends of 20 from the ones ("Friends of 20 and 100"); children past those places are taken back to them once |
| 58 | The three reward decisions recorded |
| 57 | Rewards at a steady pace: known lessons count for nothing, one reward a day at the end of today's games, the schedule retuned, existing profiles keep what they have |
| 24 | The engine's rules as pure functions (`app/src/engine/`): rating, steps, mastery on two days, review after 1, 3, 7, 14, 30 days, reopening, what is open, the starting-check marking, guessing, today's parts. Tested with three simulated children |
| 23 | The curriculum as data: 2 stages, 14 units, 41 lessons (38 skills and 3 stretch lessons), steps pointing at game levels. Tests hold it to `skill-map.md` and the unit tables of the spec |
| 22 | Quick Paws. The port is complete: eleven path games, Race to 100, Quick Paws, the number machine |
| 21 | Race to 100, for two, against a grown-up or Oreo |
| 20 | Oreo's Stories, three levels. All eleven path games are ported |
| 19 | Mystery Box, three levels |
| 18 | Break a Ten, four levels |
| 17 | Fill the Ten, four levels |
| 16 | Jump in Tens, four levels |
| 15 | Friends of Ten, three levels |
| 14 | Oreo's Walk, three levels |
| 13 | Number Names, three levels |
| 12 | Quick Look, three levels |
| 11 | Voice pipeline for new clips and packs; the puppy is "Oreo" and "she" in writing and speech; 138 sentences re-recorded; browser tests can run against a preview |


## Other notes

- Two sources in `research.md` have no address (Fyfe et al. 2015; Deci et al. 1999); the approach page lists them without a link.
- The starting check asks ten questions at most. A Stage 2 child gets six about Stage 1 and the first lessons of four Stage 2 units; the last three Stage 2 units (Equal groups, Quarters, Money) are not asked about.
- Money: the sentences say "shillings"; a second currency needs its coins and notes as data and its own recordings.
- The Kokoro model for recording is fetched from GitHub releases (`kokoro-onnx`, model-files-v1.0); see `app/README.md`.
