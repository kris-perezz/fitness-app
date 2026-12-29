# Fix progress

Phase: D (everything else). Phases 0, L, A, B and C are done.

## Phase 0 list, in order

- [x] Branch `fix/ui-backlog` from origin/main
- [x] Local, untracked copy of the `/commit` skill (R12)
- [x] Runner in `docs/fix/runner/`
- [x] Production refusal (R4) in `playwright.config.ts`, before any browser test runs
- [x] Local Supabase: CLI as a dev dependency, all 42 migrations from empty, app signs in and loads all 14 routes, memory use recorded (plan 5.1)
- [x] `scripts/fix/seed.mjs`: seeded test user and empty test user, with the R4 refusal
- [x] `scripts/fix/guard.mjs` (R1, R2, R4, R5, R7, R8, R10 to R12), with a unit test
- [x] `scripts/fix/backlog.mjs`: `docs/fix/backlog.md` and a draft `docs/fix/row-map.json`
- [x] `scripts/fix/coverage.mjs`: 825/825 FAIL rows mapped, GAP rows included
- [x] Re-measure port: `npm run measure`
- [x] Existing suites against local Supabase: 80 of 84 browser tests pass. Kristian accepted the other 4 as known failures until phase A fixes F-004 and F-129 (question 5)
- [x] `docs/fix/baseline.json` and the first baseline report (`docs/fix/baseline-report.md`)
- [x] `.github/workflows/ci.yml`: the workflow works on GitHub (393cf8d). `checks` and `measure` are green; `test:e2e`, and so `ci`, stays red on the four known failures until phase A. The fifth failure should be gone with the new frame limit (F-191), but CI has not shown that yet
- [x] Gate 0: the two scratch commits rejected by guard.mjs, output saved (`docs/fix/red/gate0-guard.txt`), commits reverted

## Questions for Kristian

1. (Not blocking) Production has 54 exercises that no migration creates, so a fresh database fails at 0016. The local copy gets them from `scripts/fix/db/local-migrations/`. Ids, muscles and aliases come from migrations 0013 and 0015, but display names, `muscle_group`, `equipment` and `load_is_per_side` are inferred from the ids. Do any differ from production in a way that matters?
2. (Not blocking) The privacy and terms pages, already on main, publish the address listed in `docs/fix/private/account-email.txt` as the contact (review row CNT-10). Which address should replace it? The guard refuses only copies this branch adds, but both it and the push check in `loop.ps1` also stop on a commit that removes the address. Runs may not edit `loop.ps1`, so that row needs you.
3. (Needed at Gate 0) Is the grouping in `docs/fix/backlog.md` right? It has 189 rows: 170 causes for the 825 failures, and 19 checks the review could not make. Please look at these choices:
   - **Answered by Kristian, 2026-12-22:** the grouping is right, with F-006 split. F-006 is now the red Sign out only, and F-190 is the red Calories ring. There are 191 rows, and the map is frozen.
   - A review row that names two problems is mapped to one cause only. For example, Progress's mixed chart dates count under the today ring bug (F-027), because the review marks that row with the bug.
   - The Calories ring counts as wrong use of red (F-006), because the locked scale keeps red for deleting and errors. Fixing it means a new ring colour.
   - Large-text problems that are not one of the 16 bugs (F-074 to F-080) are in phase D, because the plan's phase C does not list them.
   - "Rule source links were not opened" has no row, because it is about the review and not the app.
4. (Not blocking until phase D) Three rows may need more than a UI change: F-164 (double saves) may need a database change, F-153 (mixed capitals in names) may need a data fix, and F-169 needs you to choose a licence.
   - F-169 answered by Kristian (2026-12-25): AGPL. "Maybe AGPL. I want this to be open source. Which means anyone using my stuff shoulf make it open source too". F-169 is no longer blocked.
   - How: version 3 only (`AGPL-3.0-only`), because that is the least that was asked for. The unchanged official text is on this PC in `docs/fix/private/agpl-3.0.txt`; copy it to `LICENSE` with a small script, never retype it. Put `AGPL-3.0-only` in `license` in `package.json` and name the licence in the README. First check that nothing third-party in the repo (fonts, icons, copied code, data) forbids it, and report what does. Do not put the licence on Open Food Facts data, which keeps its own.
   - When: do F-169 as the last ordinary row of phase D. The repo is public and a licence cannot be taken back from copies already made, so this leaves Kristian time to change it.
5. (Needed at Gate 0) Four browser tests fail because the app has two real faults, each found at phone and desktop width. Phase 0 may not change the app, and the tests may not be weakened, so Gate 0 ("every suite runs green") cannot pass as written. How should it treat them?
   - **Answered by Kristian, 2026-12-22:** yes. Gate 0 may pass with exactly these four tests as known failures. Both rows are fixed in phase A, so F-129 moved there. Any other failing test still fails the gate.
   - Profile (`/goals`): the rate slider has no name for screen readers. Backlog row F-129, now in phase D.
   - Foods (`/foods`): the Open Food Facts badge is too faint in the light theme, 4.01 where 4.5 is needed. Backlog row F-004, in phase A.
   - Suggestion: let Gate 0 pass with exactly these four listed as known failures, and move F-129 forward to phase A. The alternative is to fix both rows before Gate 0. Until they are fixed, a `ci` check that runs the whole browser suite is red, so do not make it required on main yet.
6. (Not blocking) The first time the add-food sheet opens in a freshly started browser, one frame takes 68 to 110 ms on this PC; the test's limit is 50 ms. Later openings pass. No backlog row names this fault; F-176 only checks response times. Should it get its own row?
7. (Needed before `ci` becomes required on main) On GitHub one more test failed, by a hair: `P1-P3: opening the sheet on /recipes` on desktop took 50.1 ms for its longest frame, where the limit is 50. It passed on this PC. A 60 Hz screen draws a frame every 16.67 ms, so a gap of three frames is exactly 50.0 ms, and the smallest timing noise pushes it over. It may therefore fail now and then without any change to the app. Runs may not change a limit (R1). How should it be treated?
   - **Answered by Kristian, 2026-12-22:** yes, the limit is 51 ms (row F-191, approved). Set that row to `fixed` once CI passes the test.
   - Suggestion: allow 1 ms for timing noise (limit 51), which still fails a four-frame gap of 66.7 ms. This needs your approval in a backlog row, because it changes the test.
   - The alternative is to leave the frame-time tests out of CI and run them only on this PC.
8. (Needed in phase A, for F-190 only) Which colour should the Calories ring get instead of red? The choice is Kristian's.
   - **Answered by Kristian, 2026-12-23:** try orange. This is a trial and may change at Gate A. F-190 is no longer blocked.
   - **Confirmed by Kristian, 2026-12-23, after seeing it:** "Keep orange calorie rings." This settles item 2 of the Gate A line.
   - Pick an orange that is redder than the warning and Fat ambers (hues 62 to 85) and still not the red of `--destructive`. Change only the Calories colour, in the theme file, in all three themes.
   - In the strawberry theme Carbs is already orange (hue 58). Do not change Carbs. Record how far apart the two are, and save month-view pictures of all three themes in `docs/fix/shots/F-190/`.
   - List the orange, and the strawberry pictures, as a decision for Kristian in the Gate A summary.
9. (Not blocking the plan; needed before launch) The app keeps Open Food Facts foods in a catalogue all its users share. Does the licence's share-alike rule apply to that catalogue? The review left this open too, and F-001 does not settle it: it adds only the credit and the licence link. It is a legal question, not a UI fix.
10. (Needed before `ci` becomes required on main) The frame-time test failed on GitHub again, on a52f2b8, and this time not by a hair: opening the sheet on `/log` and `/recipes` at desktop width took 66.7 and 66.8 ms for the longest frame, where the limit is 51. That is one whole extra frame, so your 1 ms allowance does not cover it. Both passed in the run before, and both pass on this PC. It failed again in the next run, on 775fcf8, at 83.4 and 66.7 ms, passed on 29085ce, failed on 6e7b38e at 66.7 and 66.6 ms, passed on 1c2b275, failed on 32af9ea on `/log` at 66.7 ms, failed on 0f27a24 on `/log` and `/recipes` at 83.4 and 66.7 ms, passed on 7cdcba8, failed on c9de29f on `/log` at 66.6 ms, failed on f68b492 on `/log` and `/recipes` at 66.7 ms, passed on 1c43c29, failed on eebcb6d on `/log` at 66.7 ms, failed on 18e4180 on `/log` at 66.7 ms, failed on 17ebae7 on `/log` and `/recipes` at 66.7 ms, passed on 500e811, failed on 59f0bf7 on `/log` at 66.7 ms, passed on 02be2a8, failed on 749731c on `/log` and `/recipes` at 66.7 and 66.6 ms, failed on a1250fa on `/log` and `/recipes` at 116.7 and 66.7 ms, passed on 96b8076, 0bcc162 and 3bb9a6a, and failed on b9e7fbe on `/log` and `/recipes` at 66.7 ms, on a34d311 on `/log` at 66.7 ms, on ddbfa31 on `/log` at 66.6 ms, on 68b6497 on `/log` and `/recipes` at 66.7 ms, on 5fb90f3 on both at 66.7 ms, on 80734fe on `/log` at 66.6 ms, on f8cd4dd on both at 66.8 and 66.7 ms, on 52660ff on both at 66.7 and 66.6 ms, on da1d571 on both at 83.3 and 66.7 ms, on 698484b on both at 66.8 and 66.7 ms, and on fc9430f on both at 66.7 ms, passed on 57e02bb, and failed on 0afc638 on both at 83.2 and 66.8 ms, on ce675e0 on both at 66.7 and 66.8 ms, on 3b39ca7 and 2ca94c1 on `/log` at 66.7 ms, on 5e85362 on both at 66.7 ms, on 8427a5f on both at 66.7 ms, and on 5afb614 on `/log` at 66.7 ms, and passed on 1477507, and failed on 3dac9a2 on both at 66.7 and 66.8 ms. How should F-191 be treated? It is `open` again. No run may change the limit.
   - Suggestion: run the frame-time tests only on this PC and leave them out of CI, because GitHub's shared machines have no graphics card and vary in speed. That switches a test off in CI, so it needs your approval in the row.
   - The alternative is to keep them in CI and accept that `ci` is sometimes red without a change to the app.
   - **Answered by Kristian, 2026-12-23:** "PC only". The test is skipped when `CI` is set (a9f7b63), so F-191 is `fixed`. Every full run on this PC still has to pass it.

11. (Needed at Gate A) Which colours should strict mode use? On a finished day it shows "over" in red and "short" in amber, for calories and all three macros. The locked scale in plan 4.4 keeps red for deleting and errors, and amber for Fat. Critic round 2 found this (D4 in `docs/fix/critic/A-2.md`).
   - Suggestion: keep both colours and record strict mode as an exception to the scale. The words "over" and "short" stand beside the macro figures, and strict mode is something the user switches on.
   - The alternative is to show these figures in the normal text colour and let the words say it.

12. (Gate A decision, spacing) How far apart should cards sit?
   - **Answered by Kristian, 2026-12-23:** "Keeps side 16" and "Gaps 12". The page margin on phones stays 16 px, and the gap between cards goes from 24 to 12 px. This does not approve Gate A.
   - Done on 2026-12-23 (a881da8); see the run log.
   - **Test change approved by Kristian, 2026-12-23:** "Shouldnt we change the test to what I said it to be? I put a specific number now." The F-008 test asks for 12 px, and its rule that the gap is larger than the card's padding goes. The approval is in the F-008 row.
   - **Wide screens, Kristian, 2026-12-23:** "just keep it consistent for now", so the gap between the two columns (`lg:gap-6`) becomes 12 px too. This may change later. The page margin from 768 px stays 24.

13. (Gate A) What did Kristian decide about the rest of the list?
   - **Kristian, 2026-12-23:** "Approve gate A".
   - Passed on by another Claude session the same evening as Kristian's answers: the sides of sheets stay 20 px for now, the square calendar marks and the smaller month rings are good, and strict mode keeps red and amber as an exception to the scale (question 11). None of these changes the app.
   - The frame-time tests run only on this PC. Kristian confirmed this later the same evening (question 10).

14. (Needed at Gate B, for F-025 only) May F-025 be closed as `wontfix`, because the app does not have this fault? Bug B-09 came from the way the review measured. The entry for F-025 in the run log has the proof.
   - Why a run cannot close it: `fixed` needs a test that failed first (R3), and no test of the real behaviour fails. `wontfix` needs your reason in the row's `approved` column. Until then the row stays `open`, and Gate B asks for all 16 bug rows to be `fixed`.
   - Suggestion: yes, with the reason "not a fault: the review's tool scrolled the page before it tapped". Gate B then passes with 15 rows fixed and this one closed.
   - To see it yourself on a phone: open Progress, scroll until the pinned lifts are in the middle of the screen, tap one, and go back. Progress should be where you left it. If it is not, say on which phone and how you went back.
   - **Answered by Kristian, 2026-12-24:** "Close the scroll as not a bug and ill open it as a bug if i see it myself when i test stuff later." To do in the next docs commit, not in a `fix:` commit: set the F-025 row to `wontfix` and its `approved` column to: kristian: not a fault, the review's tool scrolled the page before it tapped; Kristian reopens it if it shows up in later testing (2026-12-24)

15. (Needed at Gate B) Who runs the phase B repros on the Vercel preview? Gate B asks for each repro to be run there. Runs may only sign in to the local test database, so they cannot open the signed-in screens of the preview.
   - Suggestion: after the critic rounds you check the preview yourself, with a short list that the last grader run writes here. The alternative is to accept the local proof: the same repros as browser tests, on a production build with test data.
   - **Answered by Kristian, 2026-12-24:** "Accept as proof but give me list to test so i can test later but ill pass gate B if tests pass". So the local browser tests stand in for the preview, and Gate B does not wait for Kristian to go through the list below. The tests still have to pass when the gate line is written.
   - Said again the same day: "Like if the proof passes not my test. If the automated or whatever tests pass." With question 14 answered too, Gate B can get its PASS line as soon as the critic rounds are done and every check passes.
   - List for Kristian to try later. The preview uses the real database, so do not save anything while testing. "Large text" is 200% text size.
     1. F-017: workout, large text. Load and reps do not overlap.
     2. F-018: Trends, all themes. Today's bar is an outline and the caption says so.
     3. F-019: workout, Add set, type 8.5 reps. The button stays off and a message says why.
     4. F-020: with a keyboard, open a sheet with Enter and close it with Esc. The focus is back on the button.
     5. F-021: month calendar on a small phone. All seven days show.
     6. F-022: Trends and Progress, dark theme. The chart labels are easy to read.
     7. F-023: strawberry theme. Text on green buttons is easy to read.
     8. F-024: add exercise, Create an exercise. The two lists are as tall as other fields.
     9. F-027: between 00:00 and 04:00, the calendar on Train rings the day the app logs to.
     10. F-028: Train, large text. Past day stays on screen.
     11. F-029: Train, Past day, phone on its side. The Log button can be reached.
     12. F-030: month calendar, large text. All weekdays and the whole legend show.
     13. F-031: a recipe, large text. Names do not cover the amounts.
     14. F-032: My foods, Show more. One line above the button and no box.

16. (Needed at Gate C) Does Gate C wait for Kristian to go through the manual checklist on a phone?
   - **Answered by Kristian, 2026-12-24:** "Ill handcheck the gates changes and improvements when theyre all done" and "Please get it to keep working and doing the run thing until all gates and list items are done". So Gate C does not wait for Kristian. The runner notes name C as approved for this reason.
   - The approval has a condition: write PASS for Gate C only when its rows are `fixed`, the critic rounds are done and every automated check passes. Say in the gate line that the phone checklist has not been done yet, and write that checklist here as a list for Kristian to go through at the end.
   - It covers no other choice. A new colour or size, a looser test, a `wontfix`, a database change or a licence is still for Kristian: write it here as a question, leave that row `open` and go on with the next row. Gate D cannot pass while such a row is open.
   - Phone checklist for Kristian, to go through at the end. Nobody has done it yet. Write down the date and the phone. The preview uses the real database, so what is saved there is real.
     1. Every tab, in Chrome and in the installed app: it loads, and the bottom bar never covers the field you type in.
     2. The keyboard never hides the active field. In a sheet, turn the phone with the keyboard up: what was typed is still there (F-221).
     3. Train, Past day, phone on its side: "Which day?" can be used and closed.
     4. A recipe: type an ingredient's amount and press Enter. The keyboard stays up (F-215).
     5. A sheet with the keyboard up: type a wrong amount. The message is in sight (F-036).
     6. Airplane mode during a workout: the app says so, and nothing typed is lost.
     7. Open the installed app in airplane mode, turn the connection back on and press Try again: the page loads (F-034).
     8. Type half a set and lock and unlock the phone. Then let the phone close the app in the background and open it again. The set is still there both times (F-035).
     9. Describe: take a photo with the camera, type nothing, close the sheet and open Describe again. The photo is still there (F-264).
     10. Text size of the phone at 200%: nothing overlaps on Workout, Train, the month calendar or a recipe. A recipe's buttons are known to run off the screen until phase D (F-265).
     11. TalkBack or VoiceOver: log a food, a set and a weigh-in by ear. Every button says what it does, and weigh-in rows read the weight.
     12. In the gym, with one hand: log 3 sets with the thumb. Every button is hit at the first try, and the screen stays on.

17. (Not blocking) Should a half-typed set survive a sign-out that fails? Today it is deleted as soon as Sign out is pressed, before the server answers. A test from F-035 asks for exactly that, so that the next person on the phone never finds it, and changing the test needs your approval. The cost is that a sign-out without a connection loses the set.
   - Suggestion: leave it as it is. Deleting the account does wait for the answer since F-172.
   - Answered by Kristian (2026-12-25): "Leave". The behaviour and the F-035 test stay as they are; this question is closed.

18. (Not blocking) Should a finished workout pressed on Train while offline also leave Train open, with a message? The tabs do so since F-234, and all other links since F-240. A test from F-034 asks for the page "Couldn't load this page" instead, and changing that test needs your approval.
   - Suggestion: yes, so that every link behaves the same offline. Until you answer, that one link stays as it is.
   - Answered by Kristian (2026-12-25): "Match". Offline, a finished workout pressed on Train leaves Train open and shows "No connection. Try again.", like every other link.
   - For the next run that starts a new row: add a phase C row for this with the next free number, and put this in its `approved` column: `kristian: Match, a finished workout pressed offline leaves Train open like the other links, so the F-034 test expects the message in place of the error page (2026-12-25)`. The approval covers only that one expectation of the F-034 test. The error page itself stays for a page that is opened or reloaded offline, and so do its other tests.

19. (Not blocking) Should Finish session ask first when a set is half typed? Today the half-typed set is dropped without a word, and so it is with Done on a finished workout. A test from F-035 asks for this of Finish session, so changing it needs your approval. Critic round 3 of phase C measured it for Done.
   - Suggestion: yes, one question, "Finish without the set you typed?", only when something is half typed. Until you answer, it stays as it is.
   - Answered by Kristian (2026-12-25): "Yes". Finish session, and Done on a finished workout, ask "Finish without the set you typed?" when something is half typed, and only then.
   - Done as F-267. What its `approved` column says: `kristian: Yes, Finish session asks before it drops a half-typed set, so the F-035 test answers that question first (2026-12-25)`. The approval covers only that step of the F-035 test. Signing out still deletes the set without asking (question 17).

20. (Needed at Gate D, for F-068 only) May F-068, Train being 2 px too wide on a 320 px phone, be closed as `fixed`? The fault is gone: the repair of F-028 (68cb239) lets Train's top buttons take a row each. A run cannot close it alone, because the plan asks for a test that failed before the fix (R3), and this test was written after it.
   - What there is instead: the new test passes on every screen and sheet at 320 px, and it fails (342 px wide) when the old row of buttons is put back by hand. See `docs/fix/red/F-068.txt` and `docs/fix/shots/F-068/`.
   - Suggestion: yes, with 68cb239 as its fix. Until you answer, the row stays `open`.
   - Answered by Kristian (2026-12-25): "If the 2px is fixed and no sideways scroll then yes close it". Both hold: the F-068 tests check every screen and sheet at 320 px for a page wider than the phone and for controls past its edge, and they pass since 68cb239.
   - For the next docs commit: set F-068 to `fixed` with 68cb239 and bd72fbe as its commits, and put this in its `approved` column: `kristian: closed without a test that failed before the fix, because the 2 px and the sideways scroll are gone (2026-12-25)`.

21. (Needed at Gate D, for the second half of F-089) May the pinned lifts on Progress get colours of their own? Runs may not choose new colours (question 16). Since F-089 each line has its own dash pattern, so the lines can be told apart either way. What is left is that some of their colours already mean a macro elsewhere.
   - How close they are today (`--lift-1` to `--lift-4` in `src/app/globals.css`), as a distance in OKLab times 100, where 0 is the same colour. Strawberry: lifts 1, 3 and 4 are exactly protein, carbs and fat (0), and lift 2 is 9.5 from the red of deleting. Light: lift 2 is 3.8 from calories, lift 1 is 10.9 from carbs, lift 3 is 13.4 from protein. Dark: lift 2 is 6.0 from calories, lift 3 is 9.4 from protein, lift 1 is 15.2 from carbs.
   - Suggestion: yes, with these. Each is at least 19 from every macro colour and from red, at least 18 from the other three, and at least 3.5:1 on the card. They were found by calculation and nobody has seen them in the app yet; a run would show pictures of all three themes before the row is closed.
     - Light: dark green `oklch(0.35 0.08 160)`, plum `oklch(0.38 0.16 330)`, pink `oklch(0.65 0.2 330)`, grey blue `oklch(0.56 0.08 230)`.
     - Dark: green `oklch(0.53 0.16 140)`, pale violet `oklch(0.86 0.08 310)`, grey blue `oklch(0.68 0.08 210)`, dusty pink `oklch(0.56 0.08 350)`.
     - Strawberry: blue `oklch(0.62 0.2 260)`, dark blue `oklch(0.35 0.2 270)`, dark green `oklch(0.35 0.08 160)`, dark brown red `oklch(0.35 0.12 30)`.
   - The alternatives are to draw all four lines in the text colour and let the dashes tell them apart, or to keep today's colours and close the row as `wontfix` with your reason.
   - Until you answer, F-089 stays `open` and the runs go on with the next row.
   - Answered by Kristian (2026-12-28): "Lets try all 3", for questions 21, 22 and 23. Give the four lifts the suggested colours in all three themes. This is a try: nobody has seen them yet.
   - For the next run that starts new work: do this first, before the next row in the order, in a run of its own. Keep the dash patterns. Save pictures of Progress with four pinned lifts in all three themes in `docs/fix/shots/F-089/after/`, and today's in `before/`. Leave F-089 `open` until Kristian has seen the pictures and says yes, and write the names of the pictures here.
   - The colours are in since 2026-12-28. **Kristian, please compare** `docs/fix/shots/F-089/before/` with `docs/fix/shots/F-089/after/`: `lifts-light.png`, `lifts-dark.png` and `lifts-strawberry-matcha.png` in each. Say yes, or name the colour you do not like.
   - What to look at, as the run saw it: in light the first line, and in strawberry the third, are a green so dark that it comes close to black. In dark the fourth line, a dusty pink, is the weakest of the four, though it has more than 3:1. In dark the first line is a green like the one for success, and in strawberry the fourth is a dark red, 22.6 from the red of deleting.
   - It touches question 23: the grey blue of the fourth lift in light is 22.0 from today's protein, but only 11.9 from the darker protein suggested there. The two are never on one screen, and the F-089 test asks for 10. If you want them further apart, one of the two needs another colour.

22. (Needed at Gate D, for the last part of F-100) Is it enough that a day on the month page shows only its calories as a number? The review asks for a number at every ring. Four numbers do not fit under a day that is 44 px wide, so protein, carbs and fat are drawn as rings, with their goals in the legend, and their amounts show once the day is opened. Screen readers hear all four since F-229.
   - Suggestion: yes. One press on a day opens it on Food, where every amount stands. The row can then be closed as `fixed` on your word.
   - The alternative is that a first press on a day shows its four amounts below the calendar, with a button to open the day. That makes opening a day two presses instead of one.
   - Until you answer, F-100 stays `open` and the runs go on with the next row.
   - Answered by Kristian (2026-12-28): "Lets try all 3". Calories as the only number on a day is enough.
   - For the next docs commit: set F-100 to `fixed` with its commits, and put this in its `approved` column: `kristian: calories as the only number on a day is enough, because one press opens the day with every amount (2026-12-28)`.

23. (Needed at Gate D, for the last part of F-105) May protein and fat get darker ring colours on the month page in the light theme? Runs may not choose new ring colours (question 16). On the white card protein has 2.24:1 and fat 2.01:1, where 3:1 is asked. The first lap of a ring past its goal, which is dimmed, is as low as 2.76. Dark and strawberry are fine.
   - Suggestion: yes, with protein `oklch(0.62 0.12 172)` (about 3.4:1) and fat `oklch(0.64 0.13 95)` (about 3.4:1), as `--macro-protein` and `--macro-fat` in the first theme block of `src/app/globals.css`. Protein stays a green and fat becomes a dark mustard. They were found by calculation and nobody has seen them in the app; a run would show pictures before the row is closed. The colours of today came out up to 0.3 higher in that calculation than in the browser, so check the new ones with the test.
   - How far apart they are, as in question 21: fat is 15 from calories (17 today), 23 from the red of deleting and 11 from the amber of warnings; protein is 29 from calories and 30 from carbs.
   - Only the rings of the month page and the dots of their legend use these two colours. F-092 is about the same colours (uneven brightness), so do both rows together.
   - The alternative is to keep today's brighter colours and close the row as `wontfix` with your reason.
   - Until you answer, F-105 stays `open` and the runs go on with the next row.
   - Answered by Kristian (2026-12-28): "Lets try all 3". Give protein and fat the suggested ring colours in the light theme. This is a try: nobody has seen them yet.
   - For the run after the one for question 21: do this first, before the next row in the order. Save pictures of the month page and its legend in light, before and after, in `docs/fix/shots/F-105/`. Leave F-105 `open` until Kristian has seen the pictures and says yes, and write the names of the pictures here.
   - The yes covers these two colours in the light theme only. F-092 may use them, but any other new ring colour, such as one for dark, is a new question.
   - The colours are in since 2026-12-28. **Kristian, please compare** `docs/fix/shots/F-105/before/month-light.png` with `docs/fix/shots/F-105/after/month-light.png`. Say yes, or name the colour you do not like.
   - What to look at, as the run saw it: protein is a deeper teal green, and fat is a dark mustard, close to olive, where it was a bright amber. Both are calmer than calories and carbs, which are as before.

24. (Needed at Gate D, for F-092) May the four macro rings get calmer colours in the dark theme? Runs may not choose new ring colours (question 16), and your yes to question 23 covers light only. In dark the rings are as saturated as in light, and their brightness is 0.21 apart where at most 0.2 is asked: fat and protein shout, carbs steps back. Every ring can be seen well, so this is about looks only.
   - Suggestion: yes, with calories `oklch(0.74 0.18 48)`, protein `oklch(0.8 0.13 172)`, carbs `oklch(0.68 0.18 275)` and fat `oklch(0.85 0.15 95)`, in the `.dark` block of `src/app/globals.css`. The brightness is then 0.17 apart. They were worked out by hand and nobody has seen them; a run would check them with the tests and show pictures before the row is closed. The closest pairs are calories with the red of deleting and fat with the amber of warnings, both about 9 where the F-190 test asks 8 of calories.
   - The alternative is to keep today's neon look in dark and close the row as `wontfix` with your reason.
   - Until you answer, F-092 stays `open` and the runs go on with the next row.

25. (Needed at Gate D, for F-140) May screen readers and voice control get other names for the days of the calendars? A day shows "21" and is named "Monday, December 21st, 2026". The accessibility check calls that a mismatch, because "21" is not a word of its own in "21st", so somebody who says "press 21" may not get it. The F-229 test asks for exactly today's names, and changing a test needs your approval.
   - Suggestion: yes, "Monday, December 21, 2026" in all four calendars, with the ring values after it on the month page as now. Nothing on screen changes. The approval would cover only the way the date is written in the F-229 test in `e2e/month.spec.ts`, and "May 10th, 2026" where `e2e/double-click.spec.ts` and `e2e/weigh.spec.ts` look for a day.
   - The new name was not tried yet; a run would check it with `measure`, which counts 42 such days on each of the four calendars.
   - The alternative is to keep the names and close the row as `wontfix` with your reason.
   - Until you answer, F-140 stays `open` and the runs go on with the next row.

26. (Needed at Gate D, for F-159) How should F-159, the load time of Food, be closed? The review measured 2584 and 2368 ms on production until the largest content showed, where 2500 is the limit. The same slowed connection and processor against a local production build with test data gives 1072 to 1116 ms in six loads, so there is no failing test to write (R3).
   - What this does not show: a local server answers at once and has less data to send than your account. Here the whole page had arrived before anything was drawn. On production the first content came at 1940 ms and the meals 450 to 640 ms later, so the difference probably lies in the server and the data, but that is not proven. Runs may not sign in to production.
   - Suggestion: after the next merge you measure it once. Open Food on the live site in Chrome on a computer, signed in, then DevTools, Lighthouse, Mobile, Performance, and read "Largest Contentful Paint". At 2.5 s or less the row can be closed on your word. If it is more, write the number here and a run looks for what can be sent later.
   - The alternative is to close the row as `wontfix` with your reason, because it was 84 ms over in one of two loads.
   - Until you answer, F-159 stays `open` and the runs go on with the next row.

27. (Needed at Gate D, for F-060) May the text change that Save a food shows while no food is saved? It says "Search your foods" and "0 saved, or scan a barcode to pull one in.", which is about finding a food and not about saving one. A test from F-059 looks for exactly "Search your foods", and changing a test needs your approval.
   - Suggestion: yes, "No foods saved yet" with "Search for a food, scan its barcode or photograph its label." It is an empty state, which R13 allows. The approval would cover only that one text in the last F-059 test of `e2e/recent.spec.ts`.
   - The add sheet and Add ingredient show the same text while nothing was logged; there it fits better and can stay.
   - The alternative is to keep it and close the row as `wontfix` with your reason. Only an account without saved foods sees it since F-059.
   - Until you answer, F-060 stays `open` and the runs go on with the next row.

28. (Needed before F-169, the last ordinary row) May runs write `LICENSE`, `README.md` and `NOTICE.md` in the root of the repo? The runner's settings allow `package.json` there but not these three, and F-169 needs the first two. A run tried to edit `NOTICE.md` for F-170 and was refused.
   - Suggestion: yes, add `Edit(LICENSE)`, `Edit(README.md)` and `Edit(NOTICE.md)` to the allowed list in `docs/fix/runner/settings.json`. The alternative is that you add the files yourself.
   - For `NOTICE.md`, one line is enough: "Lucide icons, ISC and MIT: `src/lib/licences/lucide.txt`". The licence itself is in the repo already, so F-170 does not wait for this.

29. (Not blocking; needed before launch) Should the privacy page name two more things the app keeps? F-179 found them in the database: how many AI estimates you made each day (`ai_usage`, for the daily limit), and reports of errors with the message and the page they happened on (`error_log`). The page's list "What we keep" has neither. They are not in the export either, because the database lets nobody read them through the app.
   - Suggestion: add one sentence, "We also count your AI estimates per day, to limit them, and keep reports of errors in the app." This is legal text, so the words are yours to choose. Runs changed nothing.
   - If they should be in the export too, that needs a change to the database, which runs may not make (R8).

30. (Not blocking; needed before launch) What should happen when somebody creates an account with an address that already has one? The app now says "That email already has an account. Sign in instead." when the server says so. If the live project asks people to confirm their address, Supabase normally hides it instead: the app then says to open the link in an email that never comes. Runs cannot see that setting (Authentication, Sign In / Providers, Email, "Confirm email"), so this has not been seen happening.
   - Suggestion: leave it if the setting is off. If it is on, let the waiting screen add "Already have an account? Sign in instead." as a button. It tells nobody which addresses have an account.

31. (Needed at Gate D, for F-276) What should a new account find behind Set targets on Food? The card says "Set your targets: Calories and protein, in Profile." Its button opens Profile, but no target can be typed there, because the fields show only while Strict mode is on, and it is off for a new account. Nothing says so. Pressing Save there makes the card go away without a target having been chosen.
   - Suggestion: the button opens Profile with Strict mode switched on, but not saved yet, so that the fields are there. Nothing is stored until Save is pressed. A note in the code says that the app never suggests Strict mode, so this is your choice.
   - The alternatives are to show the card only while Strict mode is on, or to show the targets on Profile in both modes.
   - Until you answer, F-276 stays `open` and the runs go on with the next row.

32. (Needed at Gate D, for the last part of F-051) May the badges "Open Food Facts" and "Health Canada" stay as they are? The review counts them as names of databases that say nothing to the user. The other badges have plain words since 2026-12-28, and both search buttons say what they find. The F-004 tests look for a badge with exactly "Open Food Facts", and changing a test needs your approval.
   - Suggestion: yes, keep both. They are the public names of who the figures come from, and they tell a crowd-entered product from a laboratory value. The row can then be closed as `fixed` on your word.
   - The alternative is "Packaged food" and "Basic food". The licence notice stays either way. The approval would cover only the name of the badge in the two F-004 tests of `e2e/badge.spec.ts`.
   - Until you answer, F-051 stays `open` and the runs go on with the next row.

33. (Needed at Gate D, for F-052) What should "Strict mode" and "Adaptive expenditure" on Profile be called? The review says that both are names from inside the app. The F-129 tests in `e2e/goals.spec.ts` look for exactly these names, and other tests press the switches by them, so changing them needs your approval.
   - Suggestion: "Daily targets" for Strict mode, because it brings up the target fields and shows over and short on Food, and "Estimate my daily burn" for Adaptive expenditure. The approval would cover only these two names in the tests.
   - The alternative is to keep the names and close the row as `wontfix` with your reason.
   - Until you answer, F-052 stays `open` and the runs go on with the next row.

34. (Needed at Gate D, for F-054) Should everything on a recipe save by itself, or should everything wait for Save changes? Today the amount of an ingredient is saved when its field is left, while Name, Servings and Cooked weight wait for the button, and nothing says so. One of the two ways has to go, and tests hold both, so changing either needs your approval.
   - What the tests ask for: that an amount is sent when its field is left or Enter is pressed (F-215 in `e2e/saved.spec.ts`, and F-185 in `e2e/stored.spec.ts`), and that a changed name or number of servings waits for "Save changes" (F-207 and F-246 in `e2e/saved.spec.ts`, and tests in `failed`, `field-errors`, `edits` and `response`).
   - Suggestion: amounts wait for Save changes too, like the other fields, so that one button saves the whole recipe and Discard changes takes all of it back. Adding and removing an ingredient stay immediate, because each has a button of its own. The approval would cover only the tests that expect an amount to be sent on leaving its field.
   - The alternative is that every field saves when it is left, and Save changes and Discard changes go away. That is fewer presses, but it changes more tests, and a mistyped number of servings would count at once.
   - Until you answer, F-054 stays `open` and the runs go on with the next row.

35. (Needed at Gate D, for F-056) May the button at the top of Progress always say "Weigh in"? After the weigh-in of the day it says "Weighed in" with the weight. That reads as a status, although a press opens the weigh-in to change it, and as a filled button it competes with the trend weight below it. Two tests (`e2e/weigh.spec.ts` and the first F-002 test in `e2e/today.spec.ts`) press "Weighed in" to clean up after themselves, and the F-076 test in `e2e/large-text.spec.ts` writes those words into the button, so changing it needs your approval.
   - Suggestion: before the weigh-in it stays as it is. After it, an outlined button "Edit weigh-in · 160.9 lb", so that it says what a press does and the trend weight is the strongest thing at the top. The approval would cover only that name in these three tests.
   - The alternative is to keep it and close the row as `wontfix` with your reason.
   - The review also names the grey tray of the chart window there (1M, 3M, 6M and so on). A run can make it like the other groups of choices in the same row, without a decision.
   - Until you answer, F-056 stays `open` and the runs go on with the next row.

36. (Needed at Gate D, for F-061) May "Dashed line is your goal · Outlined bar is today so far" stand under only one of the two charts on Trends? The review counts the second one as repetition. The F-205 tests in `e2e/trends.spec.ts`, and perhaps the F-018 test in `e2e/colour.spec.ts`, look for it under both.
   - Suggestion: yes, under Daily calories only, which comes first. Each chart keeps its own daily average. If only the protein chart has a goal line, the words about the line stand there. The approval would cover only these words under Daily protein in those tests.
   - The alternative is to keep both, because each chart can then be read alone, and close the row as `wontfix` with your reason.
   - Until you answer, F-061 stays `open` and the runs go on with the next row.

37. (Needed at Gate D, for F-063) How should RIR, 1RM and trend weight be explained, if at all? The review asks for an explanation on Progress, on a workout and on the page of a lift. Rule R13 forbids a new text that explains the screen, so a run may not add one.
   - Suggestion: no explanation, but plainer words where they fit: "Reps left" for the RIR column, and "Best estimated max, 6-week rolling" for "Best 1RM, 6 weeks", which reads today as if the chart covered six weeks. "Trend weight" stays. A run would first look for tests that hold the old words and name them here.
   - The alternatives are a small info button beside each word that opens the explanation, as on Profile, or to keep the words and close the row as `wontfix`, because people who lift know them.
   - Until you answer, F-063 stays `open` and the runs go on with the next row.

38. (Needed at Gate D, for F-064) Is it a fault that Food has seven ways in of the same weight? The review counts Add food at each of the four meals, and My foods, Recipes and Trends at the top.
   - Suggestion: keep them and close the row as `wontfix`, with the reason that each Add food belongs to its meal and saves choosing one. They are quiet text buttons, not filled ones.
   - The alternative is one filled Add food button for the whole day, with the meal chosen in the sheet. That changes how a food is logged, and many tests press "Add food to Breakfast".
   - Until you answer, F-064 stays `open` and the runs go on with the next row.

39. (Needed at Gate D, for F-065) Should the Train tab always open the overview of Train? While a session is open it goes straight to that session. This was built on purpose (S26), so that one tap leads back to the workout. The review calls it an unstable destination; its other complaint, the error page offline, is gone since F-234.
   - Suggestion: keep it and close the row as `wontfix`, because in the gym the open session is what somebody wants from that tab.
   - The alternative is that the tab opens the overview, with a button "Continue session" at its top. That is one press more after every change of tab.
   - Until you answer, F-065 stays `open` and the runs go on with the next row.

Protection of main (2026-12-22): Kristian confirmed that GitHub requires a pull request and blocks force pushes and deletion. `ci` stays not required until it is green.

## Run log

- Setup (2026-12-22): branch, runner and skill copy. Kristian set branch protection on main (pull request required, force push and deletion blocked). The `ci` check can be added once CI has run.
- R4 refusal (2026-12-22): `scripts/fix/local-only.mjs` exports `assertLocalSupabase()`, called first in `playwright.config.ts`. It accepts only loopback hosts, and an unset URL counts as production because Next.js would read `.env.local`. Red proof in `docs/fix/red/phase0-local-only.txt` (4 of 5 failed at 7c83323), green at add0aa3. `npm test` now also runs `scripts/fix/**/*.test.mjs`: 147 pass. Type check and `check:ui` clean; lint has 0 errors and 27 warnings, all in the untracked `docs/strict-review/scripts/`. The browser suite itself was not run: it needs the local stack.

- Local Supabase (2026-12-22): works, so the plan 5.2 fallback is not needed (5aec163).
  - The 42 migrations alone fail at 0016 on an empty database, because 54 exercises came from an import that is in no migration (`docs/fix/red/phase0-migrations.txt`). `scripts/fix/db/local-migrations/00125_imported_exercises.sql` recreates them, and a unit test ties its ids to 0010 and 0013. With it, all 42 apply.
  - `e2e/routes.spec.ts` signs in and loads the review's 14 routes (13 pages plus not-found) with no page error and no failed request: 15 of 15 pass at phone width, including sign-in. The other browser specs were not run.
  - Memory: 210 MB idle and 315 MB after the run, for the four containers started.
  - `npm test` 148 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings in the untracked review scripts.
  - The app uses no storage buckets, realtime or edge functions. Production's auth settings were not compared, since runs cannot read them. The local stack uses the CLI defaults: sign-up on, no email confirmation, 6-character passwords, 30 sign-ins per 5 minutes.
  - `scripts/fix/db/supabase/config.jsonc` is the CLI's default file: runs may not edit files in a folder named `supabase`. Services are left out with `-x` instead.

- Seed script (2026-12-22): `scripts/fix/seed.mjs` resets both test users, and `scripts/fix/seed-data.mjs` holds the invented rows. Red proof in `docs/fix/red/phase0-seed.txt` (6 of 6 failed at bede5d1).
  - Seeded user: 57 logged days out of 60, 30 sessions with one break of over five weeks, 4 recipes, 72 weigh-ins, two Open Food Facts foods, one private exercise. The empty user is reset to the state sign-up leaves.
  - Seeding three times gave the same fingerprint, `68c4c975e99d824b`. It covers every row read back except the user id. It has not been compared on a freshly reset database.
  - It signs in as each user, so row-level security limits the writes. Only the two shared tables (`foods`, `exercises`) are cleared with the service role, filtered by `created_by`, because users may not delete every row there. For that reason the script refuses production even with `ALLOW_PROD_TEST_USER`.
  - On the seeded user, `test:e2e --project=phone routes` passes 15 of 15. The other browser specs were not run. `npm test` 154 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings.

- Agent files (2026-12-22): R12 added to the plan at Kristian's request. `.claude/` is gitignored and lives on the PC only, and the branch history was rewritten once so no commit contains it. guard.mjs checks every commit and the staged files. Red proof in `docs/fix/red/phase0-guard-agent-files.txt` (2 of 2 failed at 60415a1).

- Guard script (2026-12-22): `scripts/fix/guard.mjs` checks every commit since origin/main plus the staged files (fa1a8d9). Red proof in `docs/fix/red/phase0-guard.txt` (11 of 13 failed at 75af69d; the 2 that passed are the earlier R12 tests).
  - It passes on the branch. A staged scratch edit that swapped an assertion for a switched-off test was refused with two R1 lines, then restored. A message of `wip` was refused too. The two scratch commits for Gate 0 are still to do.
  - A weakening counts per commit, but only while it still stands in the final files, so a reverted one stops counting. Private paths, agent files, bad messages and unnamed fixes count forever, because commits cannot be rewritten here.
  - Assertions are compared line by line: changing one counts as removing it, moving it within its file does not. Renaming a test file counts as deleting it. Both need a row Kristian approved.
  - Not covered: raised timeouts or retries outside `e2e/thresholds.ts`. Critic rounds must look for those. The email search was run on the real address and found nothing new, but was not proven against a planted copy.
  - `npm test` 167 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings. No app code changed and the browser suite was not run.

- Backlog (2026-12-22): `scripts/fix/backlog.mjs` builds `docs/fix/backlog.md` and `docs/fix/row-map.json` from the review and the hand-made grouping in `scripts/fix/causes.mjs` (6952a9f). Red proof in `docs/fix/red/phase0-backlog.txt` (8 of 8 failed at 223693c).
  - 825 FAIL and 85 GAP rows are each mapped to exactly one of 189 backlog rows. The script stops if a row has no cause, two causes, or is not in the review.
  - Rows per phase: L 1, A 15, B 16, C 19, D 138. Within a phase the file is sorted worst severity first, so ids do not run in order.
  - Severity is the worst one among the row's rules, or the bug's own. F-024 (bug B-08) has no failing review row, because the review recorded it only as a bug.
  - To regroup, edit `causes.mjs` and rerun. Status, approval and the other hand columns survive. The map says `"status": "draft"`; once Kristian approves, change it to `"frozen"` and the script refuses any other grouping.
  - `npm test` 175 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings. No app code changed and the browser suite was not run.

- Coverage (2026-12-22): `scripts/fix/coverage.mjs` checks C1 to C4 (577b562). Red proof in `docs/fix/red/phase0-coverage.txt` (9 of 10 failed at 5431846; the tenth only checks that a valid backlog has no problems).
  - On the branch it reports 825/825 FAIL and 85/85 GAP rows mapped to 189 backlog rows, and the map has the same rows as the review's grade files. 187 open rows have no test yet, which is allowed until a row is worked on. Marking F-001 `red` without a test made it exit 1 and name the row; that edit was undone.
  - It needs only committed files. Without the review folder it is written to say the comparison was skipped; that path has not been run, because the folder is present here.
  - It also refuses a cause from `causes.mjs` or a bug B-01 to B-16 without a backlog row, a repeated id, an unknown status, a row with the wrong number of columns, and `wontfix` without Kristian's reason.
  - Limits: it reads test files as text. A test inside a `/* */` comment or a skipped `describe` still counts as existing, and it does not run the test.
  - `npm test` 185 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings. No app code changed and the browser suite was not run.

- Re-measure slice 1 (2026-12-22): `npm run measure` counts INT-01 on the 14 screens (aa5d1b3). Red proof in `docs/fix/red/phase0-measure-frame.txt` (6 of 6 failed at 1999478).
  - `scripts/fix/measure/clock.mjs` is preloaded into the app server and freezes only `new Date()`. `Date.now()` stays real, because Supabase checks token expiry with it. Proof: with `--now=2027-01-05T20:00:00.000Z` sign-in worked, the server asked the database for days up to 2027-01-05, and Train's count fell from 10 to 0.
  - Three runs on the seeded day gave the same counts. INT-01, review then seeded: foods 1 and 1, goals 8 and 8, notfound 1 and 1, progress 28 and 31, train 3 and 10, workout 8 and 4, the other eight screens 0 and 0. On the three that differ, the small targets are the kinds the review names (calendar days, weigh-in rows, exercise links), so the seeded data gives a different number of them.
  - The clock is 13:00 in Edmonton on `SEED_TODAY`. The page is 390 px wide, dark and touch, as in the review, and every request that is not a read is blocked.
  - The build is reused only if this script made it from the same source and Supabase address. A run with a reused build took 16 seconds.
  - Not measured yet: the 12 overlays, and the workout set form, which the review also counted under INT-01.
  - `npm test` 191 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed and the browser suite was not run.

- Re-measure slice 2 (2026-12-22): `npm run measure` also counts COL-01 on the 14 screens in dark, light and strawberry (bcf1c8c). Red proof in `docs/fix/red/phase0-measure-contrast.txt` (3 of 9 failed at 11f4125; the 6 that passed are slice 1's).
  - COL-01 is stored per screen and per theme, for example `COL-01 progress dark`, so a gain in one theme cannot hide a loss in another. The guard reads nested counts already. The review gives one verdict per screen and fails it if any theme fails.
  - The same screens fail in the same themes as in the review's 390 px data. Numbers are dark, light, strawberry. Equal: log 0/0/4, logmonth 2/2/2, goals 0/0/2, workout 0/0/1, exercise 8/0/0, notfound 0/0/1, and recipes, recipe, privacy and terms 0. Different, review then seeded: foods 0/3/3 and 0/2/2, progress 19/0/17 and 19/0/21, trends 16/0/0 and 15/0/0, train 17/0/6 and 18/0/12. Those are the kinds the review names (food badges, chart labels, calendar days), which depend on the data.
  - Only 390 px is measured. The review also measured 1440 px: the same screens and themes failed, with a few more chart labels.
  - Placeholders count too. The rule asks for them, but the review's script skipped them.
  - The colours are calculated from the styles, as in the review, so a background image or the strawberry orbs behind a text are not seen.
  - Three runs gave the same counts, the first with four pages at once and the others with seven. Seven cut a run with a reused build from 37 to 24 seconds. INT-01 did not change.
  - `npm test` 194 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed and the browser suite was not run.

- Re-measure slice 3 (2026-12-22): `npm run measure` also counts LAY-01, SHP-01, TYP-01 and TYP-02 on the 14 screens (dff445f). The gitignored `scripts/fix/measure/out/summary.mjs`, on this PC only, lists the wrong values per screen from the last run. Red proof in `docs/fix/red/phase0-measure-scale.txt` (5 of 14 failed at 8973a35; the 9 that passed are from slices 1 and 2).
  - What one count means. LAY-01: one padding, margin or gap value that is not a multiple of 4 px, so a box with two wrong sides counts twice. SHP-01: one box with a corner that is not 0, 8, 12, 16 or a full pill. TYP-01: one text whose size is not 12, 14, 16, 20, 24 or 40. TYP-02: one text under 12 px, plus running text under 16 px on privacy and terms.
  - Why: TYP-01 and SHP-01 limit distinct values over the whole app, which cannot be split per screen. With every value on the locked scale (plan 4.4) both limits hold, so the count is what is still off it. LAY-01 keeps the review's rule, so 20 px passes it although it is not on the locked scale. The phase A lint has to catch that.
  - Counts, in the order log, logmonth, foods, recipes, recipe, goals, progress, trends, train, workout, exercise, privacy, terms, notfound. LAY-01: 60, 10, 42, 22, 56, 36, 55, 48, 45, 49, 40, 8, 8, 12. SHP-01: 19, 99, 15, 7, 22, 24, 83, 9, 90, 34, 8, 4, 4, 6. TYP-01: 13, 53, 5, 5, 8, 9, 32, 20, 42, 4, 15, 4, 4, 4. TYP-02: 5, 46, 4, 4, 4, 4, 23, 20, 35, 4, 13, 18, 12, 4. Three runs gave the same LAY-01, SHP-01 and TYP-01 counts, and the last two the same TYP-02 counts with its final code. INT-01 and COL-01 did not change in the first run.
  - Compared with the review: LAY-01, TYP-01 and TYP-02 fail on all 14 screens in both, and the wrong values are the ones it names (6, 10 and 14 px spacing; 10, 11, 12.8, 15, 17, 18 and 36 px type). One extra is Progress's 10 px chart text, which the review's script skipped because it is SVG.
  - SHP-01 differs on purpose: the review passed 11 of the 14 screens because 14 and 19.6 px were the app's own steps, and here every screen fails because the locked scale replaces them. The values are the review's: 10, 11.2, 14, 19.6 and 36.4 px.
  - Limits: SHP-01 does not check that one kind of component uses one radius. The value typed into a field is not collected, so neither its size nor its contrast is counted. Spacing, corners and sizes are read in the dark theme only, although strawberry restates `--radius`. Only 390 px is measured.
  - `npm test` 199 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed and the browser suite was not run. A run with a reused build took 24 seconds.

- Re-measure slice 4 (2026-12-22): `npm run measure` also counts COD-01, COD-02, COD-03, COD-06 and COD-09 in the code, and COL-02 and COL-07 on the 14 screens (6579552). Red proof in `docs/fix/red/phase0-measure-code-marks.txt` (9 of 23 failed before the code existed; the 14 that passed are from slices 1 to 3).
  - The code rules have no screens. Shared code is counted where it is written, as `COD-03 app` and `COD-03 registry` (`src/components/ui/`), so a gain in one cannot hide a loss in the other. App and registry: COD-01 5 and 8, COD-02 4 and 10, COD-03 14 and 4, COD-06 4 and 12, COD-09 2 and 0.
  - What one code count means. COD-01: one hex, colour function or palette class. COD-02: one spacing or size class in px, rem or em, unless a comment on the line or right above it gives the same number. COD-03 and COD-06: one arbitrary font size, and one arbitrary corner or shadow class. COD-09: one `style` with at least one value that never changes. Comments never count, and neither do the generated icons, the manifest, the browser's theme colour and `global-error.tsx`, because the theme's variables do not exist there.
  - Compared with the review: COD-03 is the same 18 uses. COD-06 is the same 16. COD-01 also counts the shadow colour in `day-rings.tsx`, which the review did not name. COD-02 also counts four rem margins in `input-group.tsx`, because the review searched for px only. COD-09 counts the calorie ring's caption, which the review took for a calculated value, and misses the skeleton heights in `page-skeleton.tsx:37`: they come from a fixed list, but the code cannot tell that from a changing value. F-016 therefore needs its own test for the skeleton.
  - COL-02 is stored per theme. It counts each Tab stop whose focus mark is under 3:1 or missing, plus each colour under 3:1 in a chart or ring, once per drawing. Counts are dark, light, strawberry: log 20/20/20, logmonth 43/90/43, foods 14/14/14, recipes 10/10/10, recipe 19/19/19, goals 24/24/24, progress 25/26/25, trends 7/11/9, train 19/19/19, workout 33/33/33, exercise 7/8/8, privacy and terms 6/6/6, notfound 5/5/5.
  - COL-07 is dark only: Tab stops as above, today and selected marks under 3:1, and disabled text under 3:1. Counts in the usual screen order: 19, 26, 14, 10, 19, 24, 42, 7, 37, 33, 7, 6, 6, 5.
  - Every Tab stop on every screen fails today, as in the review: the ring measures 1.89 dark and 1.55 light on a card (review 1.87 and 1.54). The six charts that take focus show nothing at all. Ring tracks, chart dots, faded bars and disabled days also match the review's numbers. Today and selected marks all pass in dark.
  - New against the review: strawberry's faded Trends bars measure 1.65, and on the month screen the rings of days outside the month are faint in every theme.
  - Limits: field borders, the off state of switches and icons are not measured, and the review did not grade them either. The Trends goal line where it crosses a bar is measured against the card only. Overlays are slice 5.
  - Three runs gave the same counts, and the six older rules did not change. A run with a reused build, seeding included, took 25 seconds. `npm test` 208 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed and the browser suite was not run.

- Re-measure slice 5a (2026-12-22): `npm run measure` also counts all eight screen rules on the 12 overlays and the workout set form (be63da7). Red proof in `docs/fix/red/phase0-measure-overlays.txt` (2 of 25 failed at 0514637).
  - `scripts/fix/measure/overlays.mjs` says for each overlay which screen it is on, what to press and which area to measure. The area is named by its content, so a wrong or missing overlay stops the run. Only that area is measured. The set form is named `setform`; it has no name in the review, which counted it under the workout screen, and it gets every rule, not only INT-01.
  - Counts, in the order addsheet, addsheetmenu, entrydrawer, foodsave, newrecipe, addingredient, deleterecipeconfirm, goalshint, thememenu, whichday, weighin, exercisepicker, setform. INT-01: 2, 0, 5, 1, 0, 1, 2, 0, 4, 0, 0, 1, 3. LAY-01: 30, 8, 16, 10, 5, 10, 7, 5, 12, 5, 7, 15, 13. SHP-01: 14, 5, 10, 6, 3, 6, 4, 1, 5, 11, 4, 3, 9. TYP-01: 7 on entrydrawer and 7 on whichday, 0 elsewhere. TYP-02: 0 everywhere. COL-02, the same in each theme: 14, 4, 4, 3, 1, 3, 2, 0, 4, 4, 3, 10, 6. COL-07: 14, 4, 4, 3, 1, 3, 2, 0, 4, 22, 3, 10, 6. COL-01: entrydrawer 1 in light and 2 in strawberry, whichday 2, and deleterecipeconfirm, weighin and setform 1 each, all in strawberry; 0 elsewhere.
  - Compared with the review: the LAY-01 numbers are the same on all 12 overlays. INT-01 names the same controls and sizes, plus the entry drawer's meal group itself (350×40), which takes a Tab stop. The menu highlight measures 1.18 dark as in the review, and the days that cannot be picked 1.94.
  - Different from the review: the add sheet's strawberry badges do not fail, because no Open Food Facts food is in the seeded Recent list (the Foods screen counts that badge). Two COL-01 failures are new: the entry drawer's Delete text is 4.38 in light and 4.41 in strawberry, and the recipe delete button is 3.38 in strawberry. SHP-01 is higher, and the entry drawer's 18 px text fails TYP-01, because the locked scales replace those steps.
  - A menu item counts as seen when its fill stands out, and a chosen one when its check does. Menus were first measured while still fading in, so the script now waits until every animation has ended.
  - Limits: only the first view of each overlay is measured, not scan, label, amount or edit steps. The set form is the one for adding a set, not for editing. That the chosen theme is marked only by bolder text is not counted, as in the review.
  - Three runs in a row gave the same counts with the final waits, and the 14 screens did not change. A run with a reused build, seeding included, takes 39 seconds. `npm test` 210 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed and the browser suite was not run.

- Re-measure slice 5b (2026-12-22): `npm run measure` also counts A11Y-01 (axe) and A11Y-06 (200% text), on the 14 screens and also on the 12 overlays and the set form, because the review graded those too (d79c61d). Red proof in `docs/fix/red/phase0-measure-large-text-axe.txt` (8 of 33 failed at b4d91b1).
  - A11Y-01 is stored per theme and counts each place axe reports under its WCAG A and AA tags. One best-practice rule is added, a dialog without a name, because the review failed the info popover for it. On an overlay, only what is inside counts, plus links left focusable on a screen the overlay hides. Counts dark/light/strawberry: log 0/0/4, logmonth 44/44/44, foods 0/2/2, goals 1/1/3, progress 52/52/66, train 42/42/51, workout 0/0/1, notfound 0/0/1, deleterecipeconfirm 0/0/1, goalshint 1/1/1, thememenu 2/2/2, whichday 42/42/42, setform 0/0/1; 0 elsewhere.
  - A11Y-06 is dark only. It enlarges a page of its own to 200% and counts each text that does not grow (`fixed`), and each text or control that is `cut`, `spills` out of its button or is `covered` at 200% but was fine at 100%. One item can count once per kind. A button and its label count once. Counts in the usual screen order: 19, 95, 4, 9, 14, 15, 56, 19, 69, 33, 18, 4, 4, 4. Overlays: addsheet 2, entrydrawer 8, goalshint 1, whichday 33, setform 8; 0 on the other eight.
  - Compared with the review: in dark and light, axe fails the same screens and overlays for the same causes, with the same numbers except that Foods has 2 badges here, not 3. At 200%, the problems behind F-017, F-028, F-030, F-031 and F-074 to F-080 all show up, and the eight overlays the review passed count 0.
  - New against the review at 200%: the "Edit set" buttons in the workout table lie past the screen edge, Recipes cuts the "ingredients · servings" line, the entry drawer's meal names run out of their buttons, and the set form cuts Add set and covers its own fields.
  - Limits: only 390 px and the first view of each overlay. The review ran axe at 1440 px too. Overlap is judged between texts and controls, so a day ring over a number or an icon over a label is not counted. A cut field value counts although the caret can reach it, as in the review. Axe reports fewer faint strawberry texts than COL-01 on whichday, entrydrawer and weighin; why was not checked, so COL-01 is the count to trust for contrast.
  - `axe-core` comes in through `@axe-core/playwright`. If that package goes, add it as its own dev dependency.
  - Ten pages are now measured at once instead of seven, because most of the time is waiting. A run with a reused build, seeding included, takes 48 seconds. Two runs of the final code gave the same counts, and the 13 older rules did not change. `npm test` 218 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed and the browser suite was not run.

- Re-measure slice 5c (2026-12-22): `scripts/fix/measure/unmeasured.json` lists the 125 failed review rules that `npm run measure` does not count, each with a reason (5ab64ce). With the 15 it counts, that is all 140 rules behind the 825 failures. Red proof in `docs/fix/red/phase0-measure-unmeasured.txt` (the new test failed at 9005d75, while the list was empty). This was the last slice of the port.
  - The test in `scripts/fix/measure.test.mjs` fails when a failed rule is neither counted nor listed, is both, or has no reason. When a rule gets counted later, take it off the list in the same commit.
  - The same file says what the counts leave out: `views` for all rules (390 px and the first view of each overlay only) and `limits` for single rules.
  - What this means for later phases: the baseline cannot notice these 125 rules getting worse, only each row's own test can. For a row whose rules are all on the list, "the row's counts drop" (plan section 7) cannot be shown, so its test and screenshots are the proof. Seven rules start their reason with "Countable": a script could count them at least in part, and the reason says why it does not yet.
  - The reasons come from the rulebook and most of the review's grading scripts. The scripts for content, resilience, trust, code and licences were not read, so those reasons rest on the rulebook and the backlog titles.
  - `npm test` 219 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code or measuring code changed, so neither the measurement nor the browser suite was run.

- Existing suites (2026-12-22): the full browser suite ran against the local stack for the first time. 77 of 84 passed at first, 80 of 84 now. No app code changed.
  - Fixed, weigh-in spec: it types 150 lb, more than 10% below the seeded weights, so the app asked to confirm it. The seeded weights are now 16 lb lower and the goal weight is 150 (c212f41). Red proof in `docs/fix/red/phase0-seed-weight.txt` (2352d69). The seed fingerprint is now `d17134aa0c4aa255`. `npm run measure` gave the counts already recorded here for every rule.
  - Fixed, add-sheet accessibility test on desktop: axe measured the sheet while it was still fading in, and failed 7 of 8 repeats. The test now waits 600 ms, as the other sheet tests do (24ef8be). No assertion changed, and it then passed 12 of 12 repeats, 6 per width.
  - Still failing: `/goals` and `/foods` in `a11y.spec.ts`, at both widths. See question 5.
  - Depends on test order: `P1-P3: opening the sheet on /log` in `rules.spec.ts` failed in the first full run and passes in the last one. Playwright starts a new browser after a failed test, and the first opening in a new browser is slow. Run on its own the test failed 16 of 16 times, with trace recording on or off. In the full suite an earlier test has already opened the sheet, so it passes. A failure in the add-sheet accessibility test right before it will therefore make it fail too. Do not add a warm-up to the test: that would hide the slow first opening (question 6).
  - `perf.spec.ts` passes but guards little here: local pages answer in 10 to 50 ms, and the recorded times are 110 to 128 ms. The recorded times were not changed.
  - The suite uses the real clock, and it has only run on the seed's own day (`SEED_TODAY`, 2026-12-22). Whether it passes on a later day is not known.
  - `npm test` 220 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- First baseline (2026-12-22): `docs/fix/baseline.json` holds 442 counts for 15 rules, and `docs/fix/baseline-report.md` compares them with the review. Red proof in `docs/fix/red/phase0-baseline.txt` (3 of 37 failed at f4de1e4).
  - Those 15 rules stand for 230 of the 825 review failures. The other 595 belong to the 125 rules that only a row's own test can guard.
  - Every screen and overlay that failed one of the ten screen rules in the review also fails it here, except the add sheet under COL-01.
  - `measure` now compares with the baseline. Checked by lowering one saved count by hand: the run named only that count, exited 1, and `--save` left the file alone. The count was then put back.
  - The comparing code is in `scripts/fix/baseline.mjs`, and the guard uses the same function, so both read R2 alike.
  - Two measurements after the saved one gave the same counts. `npm test` 223 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed and the browser suite was not run.

- CI workflow (2026-12-22): `.github/workflows/ci.yml` written (c77cfc0). It has not run on GitHub yet, because the runner pushes after this run.
  - Jobs: `checks` (guard, coverage, lint, unit tests, `check:ui`, types), `test:e2e` and `measure` each with their own local stack, and `ci`, which passes only when all the others passed. `ci` is the name main should require. The production build is part of the two database jobs. No secrets are used.
  - Logs on GitHub need a login, but annotations on a public repo should not. So in GitHub Actions the browser suite and `measure` also report their failures as annotations.
  - Checked on this PC with `GITHUB_ACTIONS` set: the file parses as YAML; `measure` exited 1 with one annotation naming the count when one saved count was lowered by hand (put back afterwards), and no other count differed; the full browser suite passed 80 of 84, and the four failures of question 5 each gave an annotation.
  - `npm ci` installs from the lock file on Windows. Not proven: Linux, and the step `npx next typegen`, which runs may not call here.
  - The nightly run repeats the same jobs on the branch. It starts only once the file is on main. The plan's full matrix of widths, themes and 200% text is not there, because the Playwright projects for it do not exist yet; add them to the nightly run when they do.
  - `npm test` 223 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed.

- Scratch commits for Gate 0 (2026-12-22): guard.mjs exited 1 on both, naming the switched-off test (a75f020) and the raised count (481fb3e). Output in `docs/fix/red/gate0-guard.txt`. They were undone in b9fc6c5 and 5d52353, after which no file differed from before and the guard passed.

- First CI result (2026-12-22, run 51154112174 on 7c5ff3e): red, because `npm ci` failed within seconds in all three jobs. Guard, coverage and `check:ui` passed, since they need no packages. The browser suite and the measurement never started.
  - Cause: npm on Windows had left `@emnapi/core` and `@emnapi/runtime` out of the lock file, although entries for other systems need them. `npm ci` accepts that on Windows. GitHub's own log could not be read, so this rests on the lock file, not on the error text.
  - Repair: both are now named as dev dependencies, so npm records them everywhere (351b92a). They look unused; do not remove them. `scripts/fix/lockfile.test.mjs` fails if such a gap returns. Red proof in `docs/fix/red/phase0-lockfile.txt` (ef0e18b).
  - Failed CI steps gave only "exit code 1" without a login. `scripts/fix/ci-shell.mjs` now runs each step of the `checks`, `test:e2e` and `measure` jobs, and reports the last 4000 characters of a failed one as an annotation (fb094c2). Tried here on a step that failed halfway: it stopped there, kept the exit code and printed the annotation. Not yet run on GitHub. Its unit test was written together with the script, so it has no red proof.
  - `npm test` 224 pass, plus the 2 new reporting tests run on their own; the production build, type check and `check:ui` pass, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed, and neither the browser suite nor the measurement was run.

- Second CI result and Gate 0 evidence (2026-12-22, run 51154902763 on 393cf8d): the lock file repair works, and every step of the workflow now runs on GitHub.
  - `checks` green in 44 seconds: guard, coverage, lint, unit tests, `check:ui` and types, including `npx next typegen`.
  - `measure` green in under 3 minutes: Linux gives no count above the Windows baseline, so one baseline serves both.
  - `test:e2e` red: 79 passed, 5 failed. Four are question 5. The fifth is the frame-time test of question 7, seen once. `ci` is red because of it, as intended.
  - The annotations of `ci-shell.mjs` can be read without a login, so later failures can be found the same way.
  - Same day on this PC: browser suite 80 of 84 (only the four of question 5), `measure` "baseline: ok, 0 lower", `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage 825/825 and 85/85, guard ok on 61 commits. No app code changed.
  - Branch protection: GitHub's public data says main is protected. It lists no required checks, and it does not show the other settings, so Kristian has to confirm those.
  - Not known yet: whether the browser suite passes on a later day than the seed's.

- Gate 0 checked again after Kristian's answers (2026-12-22, on 52df7ba, this PC): every result agrees with them.
  - Browser suite 80 of 84; the four failures are `/goals` and `/foods` in `a11y.spec.ts` at both widths, for the two causes in question 5. The frame-time tests pass with the 51 ms limit.
  - `measure` "baseline: ok, 0 lower". `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage 825/825 and 85/85 on 191 rows with the map frozen, guard ok on 64 commits.
  - 52df7ba was not on GitHub during this run, so CI has not run with the new limit. No app code changed.

- F-001, licence notice (2026-12-22): Open Food Facts foods now carry the credit, with links to the database and to the Open Database License (b7b6253). The wording is the example in section 4.3 of the licence.
  - Red proof in `docs/fix/red/F-001.txt`: 6 of 7 tests failed at 575bc94; the seventh checks that another source is not credited, so it passes before and after. 398d1c3 makes the test count only notices on screen, because the search step stays mounted, hidden, behind the amount step. No assertion changed. After the fix all 7 pass.
  - The notice is one component, `src/components/off-notice.tsx`. It shows on My foods, the add sheet's lists and online results, the amount steps of the add sheet and the recipe sheet, the food detail and the detail of a logged food. A food the user corrected keeps it through `derived_from`.
  - Not tested: the online search results, because tests may not call the outside service, and a corrected food. In the online results the notice can appear a second time when the local list above also has such a food.
  - Not covered: food names in the day's list and in a recipe's ingredient list have no source badge and no notice of their own; the detail one tap away has it for the day's list only.
  - The first version raised `A11Y-06 foods` from 4 to 5, because the licence link wrapped at 200% text. The links no longer wrap, and `measure` then gave "baseline: ok, 0 lower". Neither rule of F-001 is counted by `measure`, so "4 → 0" rests on the tests and the screenshots in `docs/fix/shots/F-001/`.
  - The links have their own focus outline at full strength, so they did not raise COL-02. F-002 may make that unnecessary.
  - Searching the shadcn registry is not allowed for runs, so the choice of a plain paragraph rests on the components already here.
  - New helper: `node scripts/fix/shots.mjs F-NNN before|after <spec>` runs a spec against the local stack and saves the pictures it takes with `shot()` from `e2e/shots.ts`.
  - Browser suite 87 of 91, failing only on the four known failures. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.
- F-191 (2026-12-22): CI run 51221280379 on 8eb9870 passed the frame-time tests at both widths with the 51 ms limit, so the row is `fixed`. In that run `checks` and `measure` are green, and `test:e2e` has 80 passed and only the four known failures.

- "Before" pictures for Gate A (2026-12-22): 42 pictures, 14 screens in 3 themes, in `docs/fix/shots/A/before/` (b96fbad). They show the app before any phase A change, on the seeded user with the frozen clock.
  - `node scripts/fix/with-local-db.mjs measure --shots=docs/fix/shots/A/after` takes the same set again for the gate. It measures nothing and does not touch the baseline.
  - The contact address on the privacy and terms pages is painted over, because the repo is public (R11). The bottom bar sits in the middle of the long pictures, because it is fixed to the window.

- F-002, focus ring (2026-12-22): the ring is now `--muted-foreground` at full strength in all three themes (e18c504).
  - Red proof in `docs/fix/red/F-002.txt`: every view failed in all three themes. `e2e/focus.spec.ts` checks each Tab stop on the 14 screens, 9 overlays and the set form with the measuring script's own functions. The two menus are left to F-003. The info popover has nothing to focus, so it was taken out before the test was committed.
  - Also changed: delete buttons had their own faint red ring and now use the same one; charts showed no focus at all and now get an outline. Today's circle in the calendars uses the same colour, so it is stronger too.
  - Contrast of the ring is now at least 6.31 dark, 4.95 light and 6.86 strawberry. COL-02 is 0 for focus everywhere outside the menus. What it still counts is chart marks and ring tracks (F-105), and COL-07 still counts disabled days (F-005). 96 counts went down, none up.
  - Known limit: on rows that fill a card's width, such as "Add food", the card's edge clips the 3 px ring, and only the 1 px border in the ring colour goes all the way round. It was clipped before too. The test reads styles and cannot see clipping, and no backlog row names it. A critic round should judge it.
  - Not covered: a focused field that is marked invalid may keep its faint red ring. No screen sets `aria-invalid` today, so this was not tested.
  - Browser suite 111 of 115, failing only on the four known failures. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on a52f2b8 (2026-12-22, run 51223415562): `checks` and `measure` green, `test:e2e` 85 passed and 6 failed. Four are the known failures, and the F-001 tests pass. The other two are the frame-time test on desktop, at 66.7 and 66.8 ms (question 10). That commit changed only documents; the last app change before it was the licence notice (b7b6253). Whether the notice plays any part was not tested; the `/recipes` sheet that failed does not show it. F-191 is back to `open`.

- F-003, menu highlight (2026-12-22): the item the arrow keys are on now has a 2 px ring in the focus colour, inside its edge, in every dropdown menu and select list (3161f06).
  - The select lists had the same fault and no backlog row named them: Muscle group and Equipment, under "Create an exercise". They share the cause, so they are fixed and Muscle group is tested here. They are not among the measured overlays.
  - Red proof in `docs/fix/red/F-003.txt`: all three tests failed in all three themes at 7db82ad, naming every item. For the select list, `collectFocus` in `marks.mjs` now also accepts `role=option`; no other count changed.
  - COL-02 and COL-07 are 0 on `addsheetmenu` and `thememenu` (were 4). 8 counts went down, none up. A11Y-03 is not counted by `measure`; its proof is the test and the pictures in `docs/fix/shots/F-003/`.
  - The ring uses `focus-visible`, so it is meant for keyboard use only. Hovering with a mouse was not tested.
  - Seen in the pictures, not measured: in strawberry the highlighted item's text turns reddish on pink (`--accent-foreground`). A critic round should judge it.
  - Browser suite 114 of 118, failing only on the four known failures. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 775fcf8 (2026-12-22, run 51225358756): `checks` and `measure` green, `test:e2e` 109 passed and 6 failed. The 24 F-002 tests pass at both widths. The six are the four known failures and the desktop frame-time test on `/log` (83.4 ms) and `/recipes` (66.7 ms), see question 10.

- F-004, food source badge (2026-12-22): every source badge now has the same neutral outline, in all three themes (2b74646). The label alone names the source.
  - Red proof in `docs/fix/red/F-004.txt`: both tests in `e2e/badge.spec.ts` failed in all three themes. My foods showed three looks: amber for Open Food Facts, a filled grey for Recipe, and an outline for Label and Manual.
  - The filled grey went too, because VIS-03 fails the list for three looks. The Health Canada badge had that fill as well and uses the same component now; no seeded food has that source, so it was not tested.
  - An unconfirmed Open Food Facts food is no longer marked by colour, only by its label.
  - COL-01 and A11Y-01 on `foods` went from 2 to 0 in light and strawberry. 4 counts went down, none up. The two rules `measure` does not count (COL-04, VIS-03) rest on the tests and the pictures in `docs/fix/shots/F-004/`.
  - Browser suite 118 of 120: the two `/foods` tests in `a11y.spec.ts` pass unchanged, and only the two `/goals` failures (F-129) remain. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 29085ce (2026-12-22, run 51226623121, before F-004): `checks` and `measure` green, `test:e2e` 113 passed and 5 failed. Four are the known failures. The fifth is new: `F-003 the arrow keys show the current item of musclegroup at 3:1`, phone width only, in dark, for "Chest". It passed there at desktop width, and on this PC at both widths. The frame-time tests passed this time (question 10 still stands). The cause has not been looked for.

- F-003 test, chance failure (2026-12-22): the test was at fault, not the app. It is repaired, and F-003 stays `fixed`.
  - Cause: the select list moves its focus on a zero-delay timer after an arrow key. When the measurement started before that timer ran, the late move took the focus back from the first item ("Chest") while it was being measured. An event log showed that same order in all 5 of 15 tries that failed on this PC; the other 10 had the timer first.
  - The test now waits for that timer before it measures. No assertion, limit or timeout changed. It then passed 90 of 90, 30 for each of the three lists.
  - A first version waited until the focus had moved. It never ended on the two menus and was not committed. Probably the last item already had the focus there, so the arrow key moved nothing; that was not checked.
  - Runs cannot delete or move files. Name a scratch spec `e2e/zz-<something>.spec.ts`: that pattern is now gitignored. Playwright still runs it, so empty it to `export {};` afterwards. `zz-diag.spec.ts` is such an empty leftover, on this PC only.
  - Full browser suite 118 of 120, failing only on the two `/goals` tests (F-129). `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed, so `measure` was not run.

- CI on 6e7b38e (2026-12-22, run 51227866625, the first with F-004): `checks` and `measure` green, `test:e2e` 114 passed and 6 failed. The `/foods` and F-004 tests pass. The six: the two known `/goals` failures; the F-003 test repaired above; the desktop frame-time test on `/log` (66.7 ms) and `/recipes` (66.6 ms), see question 10; and a new one, `L1: opening the sheet on /log does not move the page` on desktop. That one stopped at line 91 of `e2e/rules.spec.ts` with a TypeError, because the measured box of `main` was null. It passed on this PC. The cause has not been looked for.

- L1 sheet test, chance failure (2026-12-22): the test was at fault, not the app. It is repaired (77e391e).
  - Cause: the loading screen has a `main` of its own. On a slow machine the test found that one, and it was replaced by the real page before its box was read, so the box was null.
  - Proof: 80 of 80 passes on this PC at normal speed. With Chrome's processor slowed 6 and 8 times, reading the box right after `goto` gave null in 15 of 19 tries on `/log`; waiting for the real page first gave null in 0 of 19.
  - The test now waits for `main:not([aria-busy])`, as the other specs do. No assertion, limit or timeout changed. No other spec reads the box of `main`. It needed no `flaky` row, because it was repaired in the run that looked into it.
  - To imitate GitHub's slow machines in a scratch spec: `page.context().newCDPSession(page)`, then `send("Emulation.setCPUThrottlingRate", { rate: 6 })`.
  - Browser suite 118 of 120, failing only on the two `/goals` tests (F-129). `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed, so `measure` was not run.

- CI on 1c2b275 (2026-12-22, run 51233738827, before the L1 repair): `checks` and `measure` green, `test:e2e` 118 passed and 2 failed, only the known `/goals` failures. The repaired F-003 test passes there, and so did the frame-time tests this time (question 10 still stands).

- CI on 32af9ea (2026-12-22, run 51235288122, the first with the L1 repair): `checks` and `measure` green, `test:e2e` 3 failed: the two known `/goals` failures and the desktop frame-time test on `/log` at 66.7 ms (question 10). The L1 test passes there.

- F-005, calendar digits (2026-12-22): in all four calendars (month log, Train, Progress, "Which day?") only the mark on a day is faded now, never its digit (33f9065).
  - Red proof in `docs/fix/red/F-005.txt`: all four tests in `e2e/calendar.spec.ts` failed. Disabled digits measured 1.33 to 2.68 where 3 is needed, and digits outside the month 1.66 to 4.35 where 4.5 is needed. Train and Progress had the same fault although the row names only the other two.
  - A digit now has one of three strengths: full in the month, `--muted-foreground` outside it, and 75% of that on a day that cannot be picked. In the ring view the month's own digits were grey and are now full strength, so that the days outside still look different.
  - A marked day outside the month has its fill at 40% with a dark or light digit in the normal text colour. The three tab calendars share that mark as `DAY_MARK` in `src/lib/ui.ts`. Rings outside the month are at 40%, about as faint as before (36%).
  - COL-07 is 0 on `logmonth`, `progress`, `train` and `whichday` (was 18 each), and COL-01 is 0 on `logmonth` in every theme (was 2). 16 counts went down, none up.
  - Not covered: the month log in calm mode, where logged days are filled circles. The seeded user has rings; the code is the same `DAY_MARK`. In strawberry, white digits on the month's own filled days are still too faint; that is the strawberry main colour, not this row.
  - Not measured: how well the 40% fill itself stands out from the card. In the pictures it is easy to see in all three themes. A critic round should judge it.
  - `calendar.spec.ts`, `focus.spec.ts` and `badge.spec.ts` run at phone width only: the desktop project in `playwright.config.ts` takes only `rules` and `a11y`. The note above that the F-002 tests pass at both widths is wrong.
  - Browser suite 122 of 124, failing only on the two `/goals` tests (F-129). `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 0f27a24 (2026-12-22, run 51236950618, the first with F-005): `checks` and `measure` green, `test:e2e` 120 passed and 4 failed: the two known `/goals` failures and the desktop frame-time test on `/log` (83.4 ms) and `/recipes` (66.7 ms), see question 10. The F-005 tests pass there.

- F-006, Sign out (2026-12-22): Sign out on Profile now has the same text and icon colour as "Export my data" in all three themes (5e4b806). "Delete my account" stays red.
  - Red proof in `docs/fix/red/F-006.txt`: the test in `e2e/account.spec.ts` failed for Sign out in all three themes. It compares colours at rest only, not on hover, and never presses Sign out. It runs at phone width only.
  - `measure` does not count COL-04, so "1 → 0" rests on the test and the pictures in `docs/fix/shots/F-006/`. It gave "baseline: ok, 0 lower", so the baseline did not change.
  - Browser suite 123 of 125, failing only on the two `/goals` tests (F-129). `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 7cdcba8 (2026-12-22, run 51238082062, the first with F-006): `checks` and `measure` green, `test:e2e` 123 passed and 2 failed, only the known `/goals` failures. The frame-time tests passed this time (question 10 still stands).

- F-129, names on Profile (2026-12-22): screen readers now hear "Rate, percent of body weight a week" on the rate slider (4f50055).
  - Cause: `src/components/ui/slider.tsx` put the name on the slider's outer box, while the thumb is the part with the slider role. The thumb now gets it. The visible word "Rate" was a label pointing at that outer box, which a label cannot name, so it is plain text now (`FieldTitle`).
  - The switches had names already, from their labels. The review's script only looked for `aria-label` and text inside the switch, so that part of the row was a false alarm. The test covers both switches, and those two checks passed before the fix too.
  - Red proof in `docs/fix/red/F-129.txt`: the slider's name was empty. The test runs at phone width only; axe checks `/goals` at both widths.
  - A11Y-01 on `goals` fell by 1 in each theme, to 0/0/2. The 2 left in strawberry were there before and are not about names. A11Y-04 and FRM-02 are not counted by `measure`; the test is their proof. The before and after pictures in `docs/fix/shots/F-129/` look the same, as expected.
  - Browser suite 126 of 126, the first full pass, so there are no known failures left on this PC. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.
  - Not tested with a real screen reader; that is on the manual list (plan section 10).

- CI on c9de29f (2026-12-22, run 51239329660, the first with F-129): `checks` and `measure` green, `test:e2e` 125 passed and 1 failed, only the desktop frame-time test on `/log` at 66.6 ms (question 10). The `/goals` tests pass there.

- F-011, font sizes (2026-12-22): every measured text is now 12, 14, 16, 20, 24 or 40 px and grows with the reader's text size (5e7a8b3).
  - How the old sizes were mapped: 10, 11 and 12.8 px to 12; 15 px to 16 in the rows on Profile and to 14 for a meal's calories; 17 px to 16; 18 px to 20 for figures and to 16 for the food's name in the two food sheets; 36 px to 40. Privacy and terms went from 14 to 16 px, with headings of 20 and a title of 24.
  - `text-4xl` is 40 px in this app, set in `globals.css`, because Tailwind's own is 36.
  - The calorie ring is 164 px wide instead of 150, because four digits do not fit in the old one at 40 px. A longer figure steps down to 24 px (`ringFigureClass` in `src/lib/ring.ts`). No screen with five digits was looked at, and that function has no test of its own; the unit tests cover the fit it is based on. The ring now grows with the text. The log's loading screen has 14 px more for it.
  - Chart axes find their own width now, and axis labels may reach past the drawing, so none are cut at 200% text. Chart heights and the month's ring cells are in rem.
  - Counts: TYP-01, TYP-02 and COD-03 are 0 everywhere. A11Y-06 fell on 14 screens and is 0 on `foods`, `trends`, `privacy`, `terms` and `notfound`. No text stays fixed; what is left is text that is cut, spills or is covered, which belongs to F-017, F-028, F-030, F-031 and F-074 to F-080. 48 counts went down, none up.
  - Side effects: COD-02 for the app fell from 4 to 1 (F-015) and COD-09 from 2 to 0 (F-016). Of F-016 only the skeleton heights in `page-skeleton.tsx:37` are left, which `measure` cannot see.
  - Red proof in `docs/fix/red/F-011.txt`. Read its limit: the full failing run used a first version of the test, one screen per test, which would have added over two minutes to the suite. The committed version has the same checks for seven screens at a time and takes about 25 seconds. It was seen failing with three of the old sizes put back, not on the whole old code, because `git stash` is denied. A critic round can check out ba95b05 to see that.
  - `e2e/type.spec.ts` runs at phone width, in the system's theme only; sizes do not depend on the theme. It does not cover the scan, label and amount steps of the add sheet, or the sign-in page.
  - Not covered: weights and letter spacing. The capitals still use three letter spacings (F-086, phase D).
  - Browser suite 131 of 131. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on f68b492 (2026-12-22, run 51241907500, the first with F-011): `checks` and `measure` green, `test:e2e` 129 passed and 2 failed, only the desktop frame-time test on `/log` and `/recipes`, both at 66.7 ms (question 10). The F-011 tests pass there.

- F-007, spacing (2026-12-22): no measured padding, margin or gap is 6, 10 or 14 px any more; all are on the 4 px grid (d151992).
  - Red proof in `docs/fix/red/F-007.txt`: all five tests in `e2e/spacing.spec.ts` failed on the old code. They cover the 14 screens, 12 overlays and the set form at phone width, and search `src/` for the classes.
  - How the old sizes were mapped: 14 px at the sides of cards and rows to 16; 10 px in buttons and fields to 12; 6 px between an icon and its text mostly to 8, and to 4 in tight places. `SURFACE_PAD` is now 16 px on all four sides (top and bottom were 12), as the locked scale says, so those cards are 8 px taller. The loading heights were raised by the same amount by calculation, not measured.
  - Large text: the wider padding doubles at 200% and first raised A11Y-06 on five screens. The three buttons at the top of Food, those in the add sheet, the direction buttons and macro fields on Profile, and the date button on Food now have 8 px at the sides. In the recipe list and the ingredient list, the right-hand part moves below the name when the text is large.
  - Counts: LAY-01 is 0 everywhere (was 5 to 60 per view). A11Y-06 fell from 5 to 0 on `recipes` and from 10 to 5 on `recipe`. COD-02 in the registry components fell from 10 to 6 (F-015). 30 counts went down, none up.
  - Not covered: 20 px (`px-5`, `mt-5`, `space-y-5`, `gap-5`; about 55 places, mostly the sides of sheets) and a few of 28, 40, 48, 56 and 64 px or more. They pass LAY-01 but are off the locked scale. The design-scale lint has to list them; whether sheets get 16 or 24 is decided there. Half steps of 2 px (`gap-0.5`) count as hairlines.
  - Browser suite 136 of 136. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.
  - `measure --save` prints more than 400 lines of counts; only the `baseline` lines at the end matter. `node scripts/fix/measure/out/large.mjs <view>` and `inspect.mjs <view> ""` show what breaks at 200%.

- CI on 1c43c29 (2026-12-22, run 51244072885, the first with F-007): the first fully green run. `checks`, `measure`, `test:e2e` (136 passed) and `ci` all passed, the frame-time test included. That test has failed now and then before, so question 10 still stands.

- F-008, gap between cards (2026-12-22): neighbouring cards are now 24 px apart on all eight screens, where they were 8 px (18e274c).
  - Red proof in `docs/fix/red/F-008.txt`: the test in `e2e/spacing.spec.ts` failed on all eight screens before the fix. It measures the distance between cards at phone width, and accepts more than 24, because a button or a list may stand between two cards.
  - `PAGE` and `PAGE_SPLIT` in `src/lib/ui.ts` now put 24 px between all blocks, not only cards. Three things keep 8 px, because they belong to what follows: the title bar, the search field on My foods and the ring legend on the month screen. "Add exercise" and "Finish session" also stay 8 px apart. On Train and Progress the main button is a block of its own, 24 px above the first card.
  - The loading screens follow, because they use the same constants. `PageSkeleton` has a new `lead` height for the search field and the legend. The tests that check for layout shift pass on seven screens; the recipe, workout, exercise and month loading screens were changed the same way but have no such test.
  - Pages are longer: Food by about 80 px with a full day. That follows from the locked scale.
  - `measure` does not count LAY-06, so "8 → 0" rests on the test and the pictures in `docs/fix/shots/F-008/`. It gave "baseline: ok, 0 lower", so the baseline did not change. `after/` also holds four pictures without a "before" (foods, addsheet, entrydrawer, thememenu), because the whole spec was run for it.
  - Not covered: widths from `lg` up, where the grid already had 24 px. No picture was taken there.
  - Browser suite 137 of 137. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on eebcb6d (2026-12-22, run 51245493773, the first with F-008): `checks` and `measure` green, `test:e2e` 136 passed and 1 failed, only the desktop frame-time test on `/log` at 66.7 ms (question 10).

- F-009, page margins (2026-12-22): all 14 screens now have 16 px at the sides on phones and 24 px from 768 px (2ee7757).
  - Red proof in `docs/fix/red/F-009.txt`: both tests failed on the old code. They check the margin at 360, 390 and 768 px, that no title bar or search field is set further in than the cards, that nothing scrolls sideways, and that each calendar fits its card.
  - `PAGE_MARGIN` in `src/lib/ui.ts` is the one place for the margin. The sign-in and new-password pages use it too, but no test or picture covers them. It is capped at 5% of the screen's width, so it stays 16 px down to 320 px wide but does not double at 200% text. A plain `px-4` raised A11Y-06 on nine views.
  - The 4 px extra at the sides of the title bars, Profile's heading, the search field and the ring legend are gone.
  - The month screen's ring calendar now has cells of 44 by 60 px (was 52 by 68) and rings of 40 px (was 48), because seven 52 px cells no longer fit. The rings are smaller; Kristian should look at `docs/fix/shots/F-009/` for `logmonth`.
  - Made to wrap because the cards are 16 px narrower: the lift's name on a workout (it was cut with dots), the warm-up badge under its weight, the buttons under the set form, the chart's period buttons and the direction buttons on Profile. Chart labels under the axis sit 4 px lower. In the edit-set form at 360 px wide, Cancel and Save now stand on a second row.
  - Counts: A11Y-06 fell on `workout` 29 to 27, `progress` 32 to 31 and `setform` 8 to 7, and COL-01 on `trends` in dark 15 to 14, because one chart label fewer is drawn. None up. `measure` does not count LAY-07 or VIS-04, so "16 → 0" rests on the test and the pictures.
  - Something for later tests: in a normal test page the scrollbar takes 15 px, so a page "390 px wide" gives the app 375. `test.use({ isMobile: true, hasTouch: true })` gives it the full width, as on a phone.
  - Browser suite 140 of 140. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.
  - `docs/fix/red/zz.tmp` is an empty leftover on this PC only. Runs cannot delete files, so that name is gitignored.

- CI on 18e4180 (2026-12-22, run 51248439082, the first with F-009): `checks` and `measure` green, `test:e2e` 138 passed and 1 failed, only the desktop frame-time test on `/log` at 66.7 ms (question 10).

- F-010, calendar cards (2026-12-22): the calendar cards on the month screen, Train and Progress now have the same 16 px padding as other cards (786c79d). They had 4 px at the sides and 8 px above and below.
  - Red proof in `docs/fix/red/F-010.txt`: the test failed on all three screens, at 390 and at 360 px wide. It runs at phone width only.
  - On phones narrower than 374 px the sides get less, because seven 44 px days need 308 px: 9 px a side at 360 px. The space above and below stays 16 px. `CALENDAR_PAD` in `src/lib/ui.ts` works this out. At 200% text its formula leaves the sides nothing, so the calendar loses no room there.
  - The cards are 16 px taller. The loading heights of the month screen and Train follow; the month screen's was measured and matches. Progress's loading screen has no block for its calendar, so it did not change.
  - `measure` does not count VIS-04, so "3 → 0" rests on the test and the pictures in `docs/fix/shots/F-010/`. It gave no count higher or lower, so the baseline did not change. `after/` also holds eleven pictures of other screens without a "before", because the F-009 tests were run along with it.
  - Browser suite 140 of 140. The 140 noted under F-009 probably counted a scratch test, since CI ran 139 then. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 17ebae7 (2026-12-22, run 51249877267, the first with F-010): `checks` and `measure` green, `test:e2e` 138 passed and 2 failed, only the desktop frame-time test on `/log` and `/recipes`, both at 66.7 ms (question 10).

- F-012, corner radii (2026-12-22): every corner is now 8, 12 or 16 px, or a full pill, by kind of component (6abe796).
  - Red proof in `docs/fix/red/F-012.txt`: all five tests in `e2e/shape.spec.ts` failed on the old code. They cover the 14 screens, 12 overlays, the set form and the Muscle group list, at phone width, in all three themes, and search `src/` for classes with a radius of their own. The file is shortened, because the output on screen was cut.
  - The steps are fixed values in `src/app/globals.css`. `sm` is also 8, and `2xl` to `4xl` are also 16, so a new registry component cannot bring in another size. `--radius` (12 px) is set once; strawberry no longer repeats it.
  - What looks different, for Kristian at Gate A: marked days in the calendars and today's ring were circles and are now squares with 8 px corners, because the locked scale gives calendar days 8. The chosen period on Progress and the lb/kg switch on Profile were pills and are now segments with 8 px corners. Pictures in `docs/fix/shots/F-012/`.
  - The colour marks in chart tooltips were squares with 2 px corners and are now dots, like the pinned lifts' legend. The tooltip needs a mouse, so neither a test nor a picture shows it.
  - SHP-02 is not met as the review wrote it (inner corner = outer corner less the padding), because the locked scale rules that out: a 12 px field in a 16 px card with 16 px of padding should then have 0. The test checks instead that no painted box is rounder than the painted box around it. Equal is allowed, because a card in a sheet has 16 in both. That part did not fail on the old code in the output that was visible, so it is only a guard. A critic round should judge this choice.
  - Not covered: the rounded ends of chart bars (3 and 6 px, drawn in SVG), widths other than phone, the month log in calm mode, toasts and the scan, label and amount steps of the add sheet. The sheet's grab handle gets its 16 px from its own library; on a bar that thin it looks like a pill.
  - Counts: SHP-01 is 0 everywhere (was 1 to 99 per view). COD-06 fell from 4 to 1 in the app and from 12 to 0 in the registry components; the 1 left is the card shadow, F-013. 29 counts went down, none up.
  - Browser suite 145 of 145. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 500e811 (2026-12-22, run 51251626474, the first with F-012): fully green, the frame-time test included. Question 10 still stands, because that test fails now and then.

- F-013, shadows (2026-12-22): cards now have the smallest shadow, menus and tooltips a medium one, and sheets and dialogs the strongest, in all three themes (947a349).
  - Red proof in `docs/fix/red/F-013.txt`: both tests in `e2e/shadow.spec.ts` failed on the old code. The first reads the shadows on 11 screens, 12 overlays, the set form, the Muscle group list, a chart tooltip and the add sheet at 1024 px wide. It compares their blur and strength, and checks that a sheet's shadow shows above its top edge. The second searches `src/` for other shadow classes.
  - The values are `--shadow-card`, `--shadow-menu` and `--shadow-sheet` in `src/app/globals.css`, set per theme. Tailwind's `shadow-sm`, `shadow-md` and `shadow-lg` point at them, and its other sizes at the nearest one, so a new registry component cannot bring in another shadow.
  - The sheet's shadow falls evenly on all sides, so one value works for a bottom sheet and for a dialog.
  - The set form is a card inside a card. It has no shadow of its own, and the test leaves such cards out on purpose.
  - Not covered: toasts keep the shadow of their own library, and submenus, which no screen uses today, were changed but not tested. In the dark theme the sheet's shadow is hard to see on the dark page; the sheet's border does most of the work there. A critic round should judge it.
  - Pictures in `docs/fix/shots/F-013/`. A tall sheet such as the add sheet hardly shows its shadow on a phone; `after/weighin-*` shows it best but has no "before", because it was added after the fix.
  - `measure` does not count SHP-04, so that part of "35 → 0" rests on the test and the pictures. COD-06 for the app fell from 1 to 0, so it is 0 everywhere. No count went up.
  - The frame-time tests pass on this PC with the new shadow, at both widths. CI has not run with it yet.
  - Browser suite 147 of 147. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- F-014, hard-coded colours (2026-12-22): the backdrop, the slider's thumb, the camera view and the shadow of a ring's second lap now take their colour from the theme (5d75d54). Nothing should look different.
  - Red proof in `docs/fix/red/F-014.txt`: both tests in `e2e/colour.spec.ts` failed on the old code. The first gives each new variable another colour and checks that the thing it paints follows, in all three themes. The second searches `src/` with the measuring script's own rule.
  - The names are `--backdrop`, `--slider-thumb` and `--macro-edge`, set in each theme, and `--camera` and `--camera-foreground`, set once, because they are read against the camera's picture. All are in `src/app/globals.css`.
  - The chart component used to look for the chart library's own grey and white by value. It now replaces every stroke that is not a theme variable. So a chart that sets a stroke such as `red` on a grid line, dot, reference line or pie slice will not show it; use `var(--…)`. A stroke of `none` on those is replaced too. No chart does either today, except the dots of three series, which are drawn without a stroke anyway.
  - The first test also checks that no chart line keeps the library's own colour. That part passed before the fix too, so it is only a guard. It covers Trends, Progress and a hovered lift chart.
  - A slip on the way: a missing space joined two classes in `chart.tsx`, which would have removed a rule that hides the outline after a click. No test noticed; reading the diff did. Read the diff of long class lists word by word: `git diff --word-diff=porcelain -U0 <file>`.
  - Pictures in `docs/fix/shots/F-014/`, compared pixel by pixel. Nine of 21 are identical. The rest differ by the spinner's position, the drifting background of strawberry, or a faint change in one row of pixels. The camera view is pictured while it waits for a camera; a running camera was not tested.
  - COD-01 is 0 for the app and the registry components (was 5 and 8).
  - The run that made this change was cut off by a usage limit before it committed. The next run read the leftover changes, kept them all, ran every check again and committed them.
  - Browser suite 149 of 149, run in two parts (see "Next", step 7), on 2026-12-23, so it also passes a day after the seed's day. `measure` gave "baseline: ok, 0 lower" against the lowered baseline. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 59f0bf7 (2026-12-23, run 51253524567, the first with F-013): `checks` and `measure` green, `test:e2e` 146 passed and 1 failed, only the desktop frame-time test on `/log` at 66.7 ms (question 10).

- F-015, fixed pixel sizes (2026-12-23): the switch, the sheet's grab handle, submenus and the loading screen's title bar now use steps that grow with the text (c278e09).
  - Red proof in `docs/fix/red/F-015.txt`: all three tests in `e2e/size.spec.ts` failed on the old code. They run at phone width only.
  - The test found a visible fault: at 200% text the switch's thumb grew and its track did not, so the thumb hung outside. `docs/fix/shots/F-015/before/goals-200.png` and the same file in `after/` show it. The switch is now 18 px high instead of 18.4.
  - The handle's old class of 100 px never applied, because the stylesheet of its library, vaul, outranks ordinary classes. It was 32 px wide on screen and still is, but now grows. The same stylesheet decides the handle's height (5 px), its grey (`#e2e2e4`) and its corners, so the classes for those do nothing either. That grey is the same in every theme, and the F-014 test cannot see it, because it is not in `src/`. No row names it; a critic round should judge it.
  - Two of the review's places, the chart height and the month's day cells, were already changed by earlier rows.
  - Not tested: submenus, which no screen uses, the small switch, which no screen uses either, and the loading title bar at large text. Only the search of `src/` covers those.
  - Seen in the pictures, there before too: at 200% text the "Experimental" badge on Profile runs past the card's edge and hides the second switch. Whether a row covers it was not checked.
  - COD-02 is 0 for the app and the registry components (was 1 and 6). No count went up.
  - Browser suite all green in its two parts (83 and 70 tests, sign-in counted in both). `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 02be2a8 (2026-12-23, run 51268033277, the first with F-014): `checks` and `measure` green, `test:e2e` 148 passed and 1 failed. The frame-time tests passed. The failure is new: `F-002 every Tab stop on progress shows its focus at 3:1`, in dark and strawberry, for the calendar day "Tuesday, December 1st, 2026". It passed on this PC in the same day's full run. The cause has not been looked for.

- CI on 749731c (2026-12-23, run 51269442826, the first with F-015): `checks` and `measure` green, `test:e2e` 149 passed and 3 failed: the F-002 focus test on progress again, and the desktop frame-time test on `/log` and `/recipes` (question 10).

- F-002 focus test on progress (2026-12-23): the measuring helper was at fault, not the app. It is repaired (test 7e65e4f, fix de3607a), and F-002 stays `fixed`.
  - Cause: from 00:00 to 04:00 the app still counts the day before as today, so the calendar's own "today" is a disabled day (F-027, open, phase B). The Tab stop then moves to the first day of the month. In the test data 1 December is a filled day, and the helper compared the ring with the day's fill. The fill ends where the button ends, so the ring is really drawn on the card around it.
  - Proof: with the browser in a zone where it was about 02:00 (America/Bogota), the old helper failed in the same two themes for the same day in 3 of 3 runs at normal speed. Before midnight it passed every time. Close-up pictures of the focused day showed a clear 3 px ring on the card in all three themes; they were not kept.
  - The repair is in `ringsOf` in `scripts/fix/measure/paint.mjs`: a fill that ends where the control ends no longer counts as what the ring is drawn on. If the fill reaches further on even one side, it still does. The new test checks both directions. No existing assertion, limit or timeout changed.
  - After the repair, Progress, Train and the month screen pass in the 00:00 to 04:00 window too. Red proof in `docs/fix/red/F-002-ring.txt`.
  - For a critic round to judge: the ring against the fill itself stays under 3:1 in dark and strawberry. It is seen because it stands out from the card.
  - To test the hours after midnight at any time of day, set `timezoneId` to a zone where it is between 00:00 and 04:00. This will help with F-027.
  - Browser suite 154 of 154 in its two parts (84 and 70, sign-in counted in both). `measure`: no count changed. `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed.

- CI on a1250fa (2026-12-23, run 51272459491, the first with the repaired F-002 test): `checks` and `measure` green, `test:e2e` 151 passed and 2 failed, only the desktop frame-time test on `/log` at 116.7 ms and `/recipes` at 66.7 ms (question 10). The F-002 focus test on progress passes again.

- F-190, Calories ring (2026-12-23): the outer ring in the month view and its dot in the legend are now orange in all three themes, as Kristian's trial (49f49db). `--macro-calories` is used nowhere else.
  - Red proof in `docs/fix/red/F-190.txt`: the test failed on the old colour in all three themes. It checks that the painted colour is orange, that arcs are drawn in it, that it has 3:1 on the card, and that it is clearly apart from `--destructive`, `--warning` and the other three rings.
  - The values: light `oklch(0.67 0.21 45)`, dark `oklch(0.74 0.2 48)`, strawberry `oklch(0.67 0.21 42)`. Contrast with the card is 3.24, 6.86 and 3.20.
  - How far apart two colours look, as distance in OKLab on an ordinary screen (0 is the same; the test asks for more than 0.08, a limit chosen here, not taken from a standard). From the red of deleting: light 0.107 (was 0.049), dark 0.094 (was 0.092), strawberry 0.104 (was 0.086). From the warning colour: 0.138, 0.105 and 0.118. From Fat: 0.163, 0.173 and 0.261.
  - In strawberry, Calories and Carbs are now 0.091 apart, where they were 0.137. Carbs did not change. In the pictures Calories is a bright orange and Carbs a brown one, and they are never neighbouring rings, but they are the closest pair of rings in any theme.
  - Against the empty part of the ring the orange has 2.64 in light and 2.19 in strawberry, less than the red had (3.26 and 2.70). `measure` compares with the card, so it does not see this. A critic round should judge it.
  - For Gate A, a decision for Kristian: keep this orange or choose another, looking above all at `docs/fix/shots/F-190/after/logmonth-strawberry-matcha.png`. Pictures of all three themes, before and after, are in that folder.
  - `measure` does not count COL-04, so "1 → 0" rests on the test and the pictures. No count changed.
  - Browser suite all green in its two parts (85 and 70, sign-in counted in both). `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 96b8076 (2026-12-23, run 51274103042, the first with F-190): fully green, 154 browser tests passed, the frame-time test included. Question 10 still stands, because that test fails now and then.

- F-016, loading screen heights (2026-12-23): the blocks of all 11 loading screens get their height from a class such as `h-37` instead of an inline style in px, so they grow with the text (4c01c31).
  - Red proof in `docs/fix/red/F-016.txt`: both tests in `e2e/size.spec.ts` failed on the old code. The first searches `src/` for inline styles that set a size. The second opens the 11 loading screens and checks that every block is twice as high at 200% text.
  - At normal text size every height is the same as before, by calculation. The before and after pictures of the Food loading screen were compared by eye and look the same; for the month, workout and Progress screens only the after picture was looked at.
  - To look at a loading screen in a test, switch scripts off (`test.use({ javaScriptEnabled: false })`). The page then stays on what the server sends first.
  - Not covered: whether the blocks still match the real screens at 200% text. The real cards do not all grow to exactly twice their height. The layout-shift tests pass at normal text size.
  - `measure` could not see this fault (COD-09 was already 0), so "2 → 0" rests on the tests and the pictures in `docs/fix/shots/F-016/`. It gave "baseline: ok, 0 lower".
  - Browser suite all green in its two parts (87 and 70, sign-in counted in both). `npm test` 226 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 0bcc162 (2026-12-23, run 51275758406, the first with F-016): `checks` and `measure` green. `test:e2e` was still running when this run ended, so its result has to be read again.

- Design-scale lint, R6 (2026-12-23): `npm run check:ui` now also runs `scripts/fix/scale.mjs` (test b2307e0, code 800ff59). It fails on spacing, font sizes, corners and colours in `src/` that are off the locked scales.
  - Red proof in `docs/fix/red/phase-a-scale-lint.txt`: 10 new tests failed, 8 because the script did not exist yet and 2 because the guard had no such rule.
  - It reuses `scanCode`, and adds spacing steps other than 0, 0.5, 1, 2, 3, 4, 6 and 8, the font sizes `lg`, `3xl` and `5xl` up, and the corners `rounded` and `rounded-xs`, which the theme does not set. A comment may excuse a fixed size, but not spacing.
  - `docs/fix/off-scale.json` lists the 92 uses that stay for now, per file and class. All 92 are spacing; there is no font size, corner or colour off the scale. The list must match the code exactly, so whoever removes a use must lower the list too.
  - The guard refuses a commit that raises a number, adds an entry or deletes the list, unless it names a row Kristian approved. Deleting the list and adding it again does not get around that. Checked on the real list with a staged scratch edit (one number raised, one entry added): both were refused, and the edit was undone.
  - Moving such a class to another file also counts as a new entry. Put the value on the scale when moving code.
  - Not covered: values worked out inside a class, such as `px-[min(…)]` and `pb-[calc(6rem+…)]` in `src/lib/ui.ts`; class names put together while the app runs; positions such as `top-5`; font weights and letter spacing (F-086); and any stylesheet, of which `globals.css` is the only one.
  - For Gate A, a decision for Kristian: 50 of the 92 are `px-5` (20 px), mostly at the sides of sheets. Should sheets get 16 px like cards, or 24? They stay in the list until then.
  - No app code changed. The four browser specs that read the source with `scanCode` (colour, shape, size, type) pass, 19 of 19 with sign-in; the other browser specs were not run. `measure` gave "baseline: ok, 0 lower". `npm test` 236 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- "After" pictures for Gate A (2026-12-23): 42 pictures, the same 14 screens and 3 themes as `before/`, in `docs/fix/shots/A/after/`. They show the app as of 3bb9a6a.
  - The contact address is painted over in all six privacy and terms pictures; each was looked at. Seven other "after" pictures were opened too. The rest were not.
  - Strawberry's green is still the old one (`oklch(0.62 0.145 130)`), not the locked `#4e6d1e`. That is F-023, a phase B row, so it is expected here. Tell Kristian at Gate A, because plan 4.4 lists that colour.
  - Seen by eye, not measured, for critic round 1 to judge: on Profile the title block sits right above the first card, much closer than the 24 px between cards; on a workout "Add set" is set further in than the lift's name; "Show 7 more" on Progress has square corners where other buttons have 12 px (it did before too).
  - No app code changed, so the browser suite and the measurement were not run. `npm test` 236 pass, `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes.

- CI on 3bb9a6a (2026-12-23, run 51276799492, the first with the design-scale lint): `checks` green; `measure` and `test:e2e` were still running when this run ended. On 0bcc162 `test:e2e` was still running too, so its result is not known.

- Critic round 1 for phase A (2026-12-23): written to `docs/fix/critic/A-1.md`. Nothing was fixed.
  - The red proofs are real: with `src/` from before F-002, 64 of the 65 phase A tests failed, covering all 18 fixed rows. The one that passed tests a measuring helper, so it should.
  - No test was weakened, and the fixes sit in the shared places.
  - Nine missed problems, C1 to C9. Three are side effects of our own fixes: confirmation dialogs lost their edge line through a joined class name (C1, F-013), today's mark is hard to see once today is logged (C6), and filled days outside the month are too faint (C7). Three are about pop-up messages, which no test opens (C2 to C4). The others: focus rings cut off on rows that fill a card (C5), the sheet's grab handle (C8) and a 4 px misalignment on a workout (C9).
  - Because problems were found, a second critic round follows after the grader.
  - To test old code: `git restore --source=<hash> -- src` puts back old app code without switching branches, and `git restore -- src` undoes it. Only do this with a clean tree. This replaces the earlier note that the old code cannot be brought back.
  - No app code changed. `npm test` 236 pass, `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes. The normal browser suite and `measure` were not run. The test users were seeded again at the end.

- CI (2026-12-23): 0bcc162 and 3bb9a6a are fully green. On b9e7fbe (run 51277189314) `checks` and `measure` are green and `test:e2e` failed only on the desktop frame-time test, on `/log` and `/recipes` at 66.7 ms (question 10).

- C1 of critic round 1, edge line of confirmations (2026-12-23): fixed; the missing space in `src/components/ui/alert-dialog.tsx` is back (test 7ba111e, fix 8f8bff6) [F-013].
  - Red proof in `docs/fix/red/F-013-edge.txt`: two new tests failed on the old code, each for this fault only. `src/lib/classes.test.mts` runs with `npm test` and fails when a class name in `src/` does not exist in the stylesheet, so a glued name can no longer slip through. The new test in `e2e/shadow.spec.ts` checks that a confirmation, the add sheet, the theme menu and the info popover each have a visible line around them, in all three themes.
  - No other class name in `src/` turned out to be missing.
  - Limits: the class check reads `className`, `cn()` and `cva()`, and any other string of two or more words that are mostly classes. It misses names put together while the app runs, and a class list of one or two names kept in a constant. It uses a function of `@tailwindcss/node` that is marked unstable, so an update of Tailwind may break the test itself. The test looks for a line, not for how strong it is.
  - Only the three confirmation pictures in `docs/fix/shots/F-013/after/` were replaced. The dark one was looked at, and the line shows.
  - Browser suite all green in its two parts (88 and 70, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 237 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on a34d311 (2026-12-23, run 51279026213, critic round 1): `checks` and `measure` green, `test:e2e` failed only on the desktop frame-time test on `/log` at 66.7 ms (question 10).

- C2 to C4 of critic round 1, pop-up messages (2026-12-23): fixed as the new row F-192, in `src/components/ui/sonner.tsx` only (test 7857d8b, fix c06cbfa).
  - Red proof in `docs/fix/red/F-192.txt`: all 4 tests of `e2e/toast.spec.ts` failed on the old code. The message and Undo now show the theme's focus ring at 3:1 in all three themes, the text is 14 px and grows with the reader's text size, spacing and corners are on the scales, and Undo is 44 px high. The tests also press Undo at 360 px width, at 100% and 200% text.
  - How: sonner's own look is switched off (`unstyled`), so only its layout and motion remain and our classes set the rest. The font was sonner's too; it is now the app's.
  - Seen by eye: a message with Undo is a few pixels taller than before.
  - `npm run measure` has a new view, `toast`, with 16 new counts, all 0. It lives in `MESSAGES` in `overlays.mjs`, apart from `OVERLAYS`, whose names and number a test fixes. So the specs that go through `OVERLAYS` do not open it; `toast.spec.ts` checks the same scales.
  - A trap found on the way: closing a page sends the parked delete, and blocking writes with a route did not stop it. The first measurement lost a weigh-in that way and showed two false drops on Progress. Those counts were thrown away. Both the measurement and the tests now press Undo before closing; do the same for any new check that deletes something.
  - Not checked: messages without a button, such as "Saved" and errors, and several messages stacked on each other. They share the new classes, but no test opens them.
  - Browser suite all green in its two parts (92 and 70, sign-in counted in both). `measure` saved 0 lower and 16 new. `npm test` 237 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on ddbfa31 (2026-12-23, run 51280730129, C1): `checks` and `measure` green, `test:e2e` failed only on the desktop frame-time test on `/log` at 66.6 ms (question 10).

- CI on be5c582 (2026-12-23, run 51283294790, the first with F-192): fully green, 161 browser tests passed, the frame-time test included. Question 10 still stands, because that test fails now and then.

- C5 of critic round 1, focus rings cut off by cards (2026-12-23): fixed (test 76b0d83, fix 35fc34d) [F-002].
  - The check first: `isCut` in `scripts/fix/measure/paint.mjs` compares how far a ring sticks out with every parent that clips, and `ringsOf` leaves out a ring that is cut on even one side. What lies further down a scrolling box counts as reachable. It has a test of its own.
  - Red proof in `docs/fix/red/F-002-clipped.txt`: Food, My foods, Recipes, Profile, the add sheet and the exercise picker failed. The last two are sheets, which the critic had not measured. The lists for Profile and the add sheet are missing there, because the screen cut the output.
  - The fix: rows made with `Item` draw their ring inside, in `src/components/ui/item.tsx`. Buttons that fill a card use the new button size `row` in `src/components/ui/button.tsx`: "Add food", the four rows on Profile and "Show more". Use `size="row"` for any new button of that kind.
  - While a row has the focus its corners are 12 px round, because a card's round corners would otherwise cut the ring there. The check does not see round corners; the pictures of Food (dark), Recipes (light) and My foods (strawberry) in `docs/fix/shots/F-002/after/` were looked at and show a whole ring.
  - "Add food" now has square corners at rest, like the other rows; it shows only while its background is coloured, on hover.
  - Not covered: widths other than phone, and the food picker's online results and the recipe's ingredient rows beyond what the views open; they use the same `Item`.
  - `after/` also holds new pictures of three menus, because the F-003 tests are in the same file. The "before" pictures of My foods and Recipes show the clipped ring, not the state before F-002.
  - Browser suite all green in its two parts (64 without `focus`, and 70) and `focus` with 30, sign-in counted in each. `measure`: no count changed. `npm test` 237 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 68b6497 (2026-12-23, run 51285444938, the first with C5): `checks` and `measure` green, `test:e2e` 160 passed and 2 failed, only the desktop frame-time test on `/log` and `/recipes`, both at 66.7 ms (question 10).

- C6 and C7 of critic round 1, calendar marks (2026-12-23): fixed in `DAY_MARK` in `src/lib/ui.ts` only (test d81b5ad, fix 7e2de40) [F-002, F-005]. Progress, Train and the calm month view share it.
  - Red proof in `docs/fix/red/F-002-today.txt` and `docs/fix/red/F-005-outside.txt`: 3 new tests failed on the old code, with the numbers the critic measured. They now pass, so both marks have at least 3:1 in all three themes.
  - Today, once logged: the ring has the colour of the digit and sits 2 px inside the fill's edge. Not logged, today keeps its grey ring.
  - Logged days outside the month keep the 40% fill and get a 1 px edge in the main colour. The test accepts the fill or the edge, whichever is clearer against the card; in light and strawberry only the edge reaches 3:1.
  - The new `e2e/today.spec.ts` weighs in today on Progress and deletes it again, so it belongs in the second part of the suite. It picks a time zone where it is about noon, because of F-027. Today outside the month shown happens only around the turn of a month, so the test sets that state by hand.
  - Not covered: Train with a session today and the calm month view, which use the same constant, and widths other than phone. Five of the 12 new "after" pictures were looked at.
  - For critic round 2, read from the code and not checked: in "Which day?" today is selected at first, and the selected day's fill probably covers today's ring.
  - Browser suite all green in its two parts (95 and 71, sign-in counted in both). `measure`: no count changed; it cannot see either fault. `npm test` 237 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 5fb90f3 (2026-12-23, run 51287503532, the first with C6 and C7): `checks` and `measure` green, `test:e2e` 163 passed and 2 failed, only the desktop frame-time test on `/log` and `/recipes`, both at 66.7 ms (question 10).

- C8 of critic round 1, the sheet's grab handle (2026-12-23): fixed in `src/components/ui/drawer.tsx` only (test a226eae, fix 651e361) [F-014, F-015]. That was the last one for the grader.
  - Red proof in `docs/fix/red/F-014-handle.txt`: both new tests failed on the old code. The handle had a contrast of 1.19 in light and 1.18 in strawberry, and stayed 5 px high at 200% text.
  - Decision: the handle must reach 3:1. It can be dragged, and it is the only sign that the sheet can be, so it counts as a control. It uses `--muted-foreground`, like the focus ring, without the library's 70% opacity, and is 4 px high. The library's larger touch area still measures at least 44 px on both sides.
  - The library also made the handle stronger under a pointer. That is gone, because it is at full strength all the time.
  - Not covered: dragging the sheet by its handle. No test does that; only the size of the touch area is measured. The new tests open one sheet, the entry detail; every sheet uses the same handle.
  - The pictures are `entrydrawer-*.png` in `docs/fix/shots/F-014/`; light and dark after the fix were looked at. `entrydrawer.png` beside them is an extra copy from the older F-015 test, because runs may not delete files.
  - C9: the workout is now named in the title of F-070, in `causes.mjs` and the backlog. The backlog has no column for notes, and F-070's list of screens is frozen, so the workout is only in the title.
- The F-006 test failed once in the first part of the suite (2026-12-23), on its first theme: Sign out's colour was read as `oklab(0.980366 …)`, where the row beside it had `lab(98.26 0 0)`. No app code it covers had changed.
  - Likely cause: the test waited a fixed 300 ms for the buttons' colour fade, and the PC was busy with three workers. This was not reproduced: the old test then passed 30 times out of 30, and so did the new one. The value looks like a colour half way through a fade, but that is a conclusion, not a proof.
  - The test now switches fades off, as eight places in the other specs do (eb4b02a). No assertion or limit changed. If it fails again, the cause is another one and it needs a `flaky` row.
- Checks for both (2026-12-23): the first part of the suite was 96 passed and 1 failed (the F-006 test above), and all 97 passed after its repair; the second part 71 passed. `measure`: no count changed. `npm test` 237 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- "After" pictures for Gate A, taken again (2026-12-23): all 42 in `docs/fix/shots/A/after/` now show the app as of 80734fe, after the grader for round 1.
  - 18 files changed: all 14 in strawberry, and Progress and Train in dark and light. The other 24 came out identical to the earlier pictures. Strawberry's drifting background probably explains why all of its files differ; they were not compared one by one.
  - Six of the 18 were looked at: privacy and terms in strawberry, Progress in dark and light, Train and Profile in strawberry. The contact address is painted over in both legal pages; the four dark and light ones are among the identical files, which were checked before.
  - The edge on logged days outside the month (C7) shows on Progress and Train. The other repairs need an open sheet, a message, the focus or a session logged today, so these pictures do not show them. Their proof is in the folders of F-013, F-002 and F-014, and in the tests of F-192.
  - No app code changed, so the browser suite and the comparison with the baseline were not run. `npm test` 237 pass, `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes.

- CI on 80734fe (2026-12-23, run 51289922577, the first with C8): all three jobs were still running when this run ended, so the result has to be read again.

- Critic round 2 for phase A (2026-12-23): written to `docs/fix/critic/A-2.md`. Nothing was fixed.
  - The grader's red proofs are real: with the components and `src/lib/ui.ts` from b9e7fbe, 16 browser tests and one unit test failed, and they cover C1 to C8. No test was weakened.
  - Seven missed problems, D1 to D7. Amber text is too faint in light and strawberry (D1), red text is too faint on the page colour (D2), and the edge of text fields can hardly be seen in any theme (D3). Strict mode uses red and amber against the locked scale (D4, question 11). The token contrast test that Gate A asks for does not exist (D5). The other two are small: today loses its mark in "Which day?" once it is picked (D6), and one button in strawberry gets too faint under a mouse (D7).
  - The views at 390, 768 and 1440 px and in landscape are clean: nothing off the scales and no focus ring faint or cut off, in the theme the page opened with.
  - Because problems were found, a third round follows after the grader.
  - Scratch specs count for the type check of the build and for lint. `// @ts-nocheck` gets one past the build but fails lint, so empty the file to `export {};` before running lint.
  - No app code changed, so the normal browser suite and `measure` were not run. `npm test` 237 pass, `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes. The test users were seeded again at the end.

- CI (2026-12-23): on 80734fe (run 51289922577, the first with C8) and on f8cd4dd (run 51290384895) `checks` and `measure` are green, and `test:e2e` failed only on the desktop frame-time test: `/log` at 66.6 ms, then `/log` and `/recipes` at 66.8 and 66.7 ms (question 10).

- CI on 1f98396 (2026-12-23, run 51292716014, critic round 2): fully green, the frame-time test included. Question 10 still stands, because that test fails now and then.

- D5, D1, D2 and D7 of critic round 2, text colours (2026-12-23): fixed as F-193 (amber), F-194 (red), F-195 (secondary button under a mouse) and F-023 (strawberry's green) (test 5d4b8bf, fix 791b36c).
  - The token contrast test of Gate A now exists: `src/lib/theme-contrast.test.mts`, part of `npm test`. It reads `globals.css` and checks the pairs of text and background colours the app uses, and the focus ring, in all three themes. The pairs are listed by hand, so a component that uses a new pair must be added there. Chart and macro ring colours and field edges are not in it; field edges (D3) come next.
  - `e2e/contrast.spec.ts` opens the states no view shows: a finished day that fell short, the weigh-in warning, Delete in the food detail and a hovered secondary button. Red proof for all four rows in `docs/fix/red/F-193.txt`.
  - The values: amber `oklch(0.54 0.12 75)` in light and `oklch(0.54 0.115 62)` in strawberry; red `oklch(0.55 0.225 27.325)` in both; strawberry's secondary button text `oklch(0.485 0.084 65.2)`. Dark did not change. Amber now looks brown, because no light amber can be read as text on white.
  - Strawberry's `--primary` is now the locked `#4e6d1e`, and `--success` follows it. A main button under a mouse is now at 90% strength in every theme instead of 80%, because at 80% the text on the new green had only 3.76.
  - F-023 is a phase B row, but plan 4.4 locks the colour for phase A and the token test needs it. It is `fixed`; Gate B must still run its repro (B-07) on the Vercel preview. The row has no picture folder of its own: see the strawberry pictures of F-193 and F-194.
  - Not tested: the error text on the sign-in page, which uses the same red on the same page colour.
  - After the unit test's red output was saved, and before it was committed, its table was split into separate `test(…)` calls, because coverage reads only those. The checks are the same.
  - COL-01 is 0 on every view in light and strawberry; what is left is chart labels in dark (F-022). 20 counts went down, none up.
  - Browser suite all green in its two parts (101 and 71, sign-in counted in both). `npm test` 242 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.
  - The pictures in `docs/fix/shots/A/after/` still show the old colours.

- CI on 52660ff (2026-12-23, run 51295452804, the first with F-193 to F-195 and F-023): `checks` and `measure` green, `test:e2e` 169 passed and 2 failed, only the desktop frame-time test on `/log` at 66.7 ms and `/recipes` at 66.6 ms (question 10).

- D3 of critic round 2, the edge of fields (2026-12-23): fixed as the new row F-196 (tests 75d27d9 and 81b1430, fix 47bfff7).
  - `--input` is now `oklch(0.63 0 0)` in light, `oklch(0.52 0 0)` in dark and `oklch(0.63 0.03 73.6)` in strawberry. It has at least 3:1 on the page, on cards and in sheets, where it had 1.15 to 1.57.
  - `measure` counts field edges under COL-02 now (`collectFields` in `marks.mjs`): text fields, select lists and switches, at rest. On the old code it found 23 faint ones per theme, 69 in all; now 0. The baseline did not change, because the fix came before the counts were saved.
  - Red proof in `docs/fix/red/F-196.txt`. The new `e2e/field.spec.ts` checks 12 views in all three themes, plus the sign-in page, at phone width.
  - `--input` used to be see-through in dark, and other parts borrowed it as a light tint. Those parts now use `foreground` at 5, 8 or 15%: the fill of fields, and the fill and edge of outlined buttons. They look the same in the pictures. Disabled fields use `--muted`.
  - What looks different besides the fields: toggles share the stronger edge (Lose/Maintain/Gain, Warm-up). Outlined buttons keep their faint edge, because their text already says what they are. A critic round should judge whether the two look right side by side.
  - A switch that is off also reaches 3:1, and so does its thumb on the track. Only the unit test shows that, because the switches in the test data are on. No picture shows one that is off.
  - Not covered: `ButtonGroupSeparator` uses `--input` too, but no screen uses it. In strawberry, the pink background drifting behind the search field of My foods is not part of the calculation.
  - Seen in the picture `after/newexercise-dark.png`, there before too: Muscle group and Equipment are about 32 px high, although the screen asks for 44 (`h-11`). The select's own `data-[size=default]:h-8` probably wins. It is a tap target, so phase C or critic round 3 should take it; whether a row names it was not checked.
  - A slip: 75d27d9 was committed although the guard had refused it, because the guard and the commit were started together. It had reworded one assertion's message, and the new version accepted see-through colours. 81b1430 brings back the refusal of a see-through background, which is where it matters, and the guard passes. Always wait for the guard's answer before starting `git commit`.
  - Browser suite all green in its two parts (114 and 71, sign-in counted in both). `measure`: no count changed. `npm test` 244 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on f33f014 (2026-12-23, run 51298404566, the first with F-196): fully green, the frame-time test included. Question 10 still stands, because that test fails now and then.

- D6 of critic round 2, today in "Which day?" (2026-12-23): fixed in `src/components/ui/calendar.tsx`, so it holds for every calendar where one day can be picked (test ef39617, fix f63089e) [F-002]. That was the last one for the grader; D4 waits for question 11.
  - A picked today now has a ring in the colour of its digit, 2 px inside the edge, as `DAY_MARK` draws it. When it is not picked it keeps its grey ring.
  - Red proof in `docs/fix/red/F-002-picker.txt`: on the old code the picked today had no ring of its own in any theme (0 where 3 is asked); the state that is not picked passed. The new test is in `e2e/today.spec.ts`, at phone width.
  - The pictures are `whichday-today-*.png` in `docs/fix/shots/F-002/`. The picked ones in dark and strawberry were looked at after the fix.
  - Not covered: picking a range of days, which no screen does, and a picked today under a mouse. For critic round 3, read from the code and not checked: in dark, `dark:hover:text-foreground` may give the digit of a picked day a light colour on a light fill while the mouse is on it.
  - Browser suite all green in its two parts (114 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 244 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- "After" pictures for Gate A, taken again (2026-12-23): all 42 in `docs/fix/shots/A/after/` now show the app as of f63089e, with the new text colours, strawberry's locked green and the clearer field edges.
  - 24 files changed: all 14 in strawberry, and ten in dark or light. Five were looked at: privacy and terms in strawberry (the contact address is painted over in both), Profile in light, a workout in dark, Progress in strawberry. The legal pages in dark and light are identical to the earlier files, which were checked before.
  - Seen by eye, not measured, for critic round 3 to judge: on Progress in strawberry the pink dots of the single weigh-ins are faint next to the trend line. F-105 is about chart marks and may cover them.

- CI on da1d571 (2026-12-23, run 51300545798, the first with D6): `checks` and `measure` green, `test:e2e` 183 passed and 2 failed, only the desktop frame-time test on `/log` at 83.3 ms and `/recipes` at 66.7 ms (question 10).

- Critic round 3 for phase A (2026-12-23): written to `docs/fix/critic/A-3.md`. Nothing was fixed.
  - The red proofs for round 2 are real: with the components and the theme file from 1f98396, 18 of 19 browser tests and 5 of 6 unit tests failed. Two of the 18 stopped on E1 below and prove nothing. No test was weakened.
  - **The browser suite is red from now on (E1).** Ten tests open the first food logged today, and the test data ends on 2026-12-22. Every earlier green run was before 04:00 on 2026-12-23, when the app's day changed. This answers the open question of whether the suite passes on a later day: it does not. CI will show the same ten failures on every push until this is fixed. `measure` freezes the clock and is not affected.
  - The other seven: the search field's edge on My foods against strawberry's drifting pink (E2), the cut focus ring of Back in the add sheet's steps (E3), filled days under a mouse in dark (E4), and four that belong to phases C and D (E5 to E8: large text and small targets).
  - The cut-off run 18 left a finished scratch spec and no commit. It was checked, corrected and used. It is empty again.
  - Scratch pictures go to `scripts/fix/measure/out/`, which is gitignored. A folder of their own would stay behind in `git status`, because runs cannot delete files.
  - In a scratch test, switch transitions off before changing the theme, or a colour is read half way through its fade.
  - No app code changed, so `measure` was not run. The first part of the suite had only the ten failures above, and the second part passed, 72 of 72. `npm test` 244 pass, `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes. The test users were seeded again at the end.

- E1 of critic round 3, the browser suite's clock (2026-12-23): fixed as the new row F-197 (test 7cbbbfc, fix b706c6c). The browser suite now runs on the last day of the test data, 2026-12-22 at 13:00 in Edmonton, whatever the real date is.
  - `playwright.config.ts` starts the app server with `scripts/fix/measure/clock.mjs`, as `measure` does. `e2e/test.ts` freezes the browser's clock in the same way, through the one function in `scripts/fix/measure/freeze.mjs`. The moment and the zone are `SEED_NOW` and `SEED_ZONE` in `seed-data.mjs`, and `measure` uses them too.
  - **Every spec must import `test`, `expect` and the types from `./test`, not from `@playwright/test`.** A test in `clock.spec.ts` fails otherwise; it does not look at scratch specs (`zz-…`), so use `./test` there yourself.
  - Only `new Date()` is frozen. `Date.now()`, timers and animation frames stay real, so sign-in and the frame-time tests are not affected. The database's own clock is real too, so rows a test writes have a `created_at` after the frozen day.
  - `today.spec.ts` no longer picks a time zone from the real clock. No assertion, limit or timeout changed.
  - To test the hours from 00:00 to 04:00 (F-027), set `timezoneId` to a zone where the frozen moment falls in them, such as `Asia/Dhaka` (02:00), and load the page twice, because the server learns the zone from a cookie. Not tried yet. The older note about picking a zone by the real time no longer applies.
  - Red proof in `docs/fix/red/F-197.txt`. The screen cut that output, so it names seven of the ten older failures; critic round 3 lists all ten.
  - Browser suite all green in its two parts (116 and 72, sign-in counted in both), run at about 06:30 on 2026-12-23, after the app's day had changed. After that only a parameter in `e2e/test.ts` was renamed for lint, and the clock and today specs passed again. `measure` gave "baseline: ok, 0 lower". `npm test` 244 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass. No app code changed.
  - Answer to a question left open under F-196: the 32 px high Muscle group and Equipment lists are named by F-024 (phase B).

- CI on 7d4dcf4 (2026-12-23, run 51329278559, critic round 3): `checks` and `measure` green; `test:e2e` was still running when this run ended. It should be red on the ten tests of E1, because that commit came before the fix.
  - Read again in the next run: `test:e2e` failed on 11 tests, the ten of E1 and the desktop frame-time test on `/log` (question 10).

- CI on b00f7a3 (2026-12-23, run 51333115243, the first with F-197): fully green, 187 browser tests passed, the frame-time test included. So the frozen clock works on GitHub too. Question 10 still stands, because the frame-time test fails now and then.

- E3 of critic round 3, the cut focus ring of Back (2026-12-23): fixed in all five places (test d46da6d, fix b59e2a8) [F-002].
  - The five steps had the same button written out five times. It is one component now, `src/components/step-back.tsx`, and draws its ring inside. Use it for any new step in a sheet.
  - `focus.spec.ts` has five new views: the amount, label and describe steps of the add sheet, the amount step of a recipe's ingredient, and the form for a new exercise. On the old code Back failed in all five, and nothing else in those steps did. Red proof in `docs/fix/red/F-002-back.txt`; the screen cut the start of that output, and the file says what was not seen.
  - The pictures are `*step-*.png` in `docs/fix/shots/F-002/`. The amount step in light (before and after) and the new exercise in dark (after) were looked at. The layout did not move in the amount step.
  - Not covered: the scan step, the label step once a label is read, the describe step after an estimate, and widths other than phone. The size of Back (75 × 28) did not change; that is E7, phase C.
  - The new views are only in `focus.spec.ts`, not in `OVERLAYS`, so `measure` and the other specs still do not open these steps.
  - Browser suite all green in its two parts (121 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 244 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 333ced1 (2026-12-23, run 51335649012, the first with E3): fully green, the frame-time test included. Question 10 still stands, because that test fails now and then.

- E2 of critic round 3, the edge of fields in strawberry (2026-12-23): fixed in `src/app/globals.css` only (test c5ef160, fix de610d6) [F-196]. Strawberry's `--input` went from `oklch(0.63 0.03 73.6)` to `oklch(0.55 0.03 73.6)`. Light and dark did not change.
  - The new test in `theme-contrast.test.mts` works out the strongest pink from the three `--orb` colours in `globals.css`, laid over each other at full strength. The old edge had 2.28 there. Red proof in `docs/fix/red/F-196-pink.txt`.
  - The test leaves out the fine grain that lies over the pink. A throwaway browser test measured painted pixels instead. On My foods, six pictures over about 20 seconds gave 3.38 to 3.76 in the darkest spot. With the three shapes laid on top of each other by hand it was 3.18, and 3.05 against the single darkest pixel. So the limit holds with the grain, but only just: anyone who makes the pink stronger must darken `--input` too.
  - Toggles and switches share the colour. In the pictures of My foods, Profile and the set form in strawberry they look right, only a little darker. No picture shows a switch that is off.
  - The two pictures `weighin-dark.png` and `weighin-light.png` in `docs/fix/shots/F-196/after/` changed as well. The likely reason is the frozen clock, because the older ones were taken before F-197.
  - Not measured: text, icons and focus rings that sit straight on the pink, such as page titles. For critic round 4 to judge.
  - Browser suite all green in its two parts (121 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 245 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 698484b (2026-12-23, run 51338032338, the first with E2): `checks` and `measure` green, `test:e2e` 190 passed and 2 failed, only the frame-time test on `/log` and `/recipes`, at 66.8 and 66.7 ms (question 10).

- E4 of critic round 3, the number of a filled calendar day under a mouse (2026-12-23): fixed in `DAY_MARK` in `src/lib/ui.ts` only (test 626e1b0, fix 74fc2ff) [F-005]. Progress, Train and the calm month view share it. That was the last one for the grader.
  - Red proof in `docs/fix/red/F-005-hover.txt`: 3.53 in dark on Progress and Train, where 4.5 is needed. Every other state in the new test passed before too: days without a mark, filled days outside the month, and a picked day in "Which day?". They guard against a repair that breaks them.
  - The class the critic named was not the whole cause: every ghost button turns its text to the normal colour and lays grey over what is behind it. So on a marked day the button now stays clear, and the fill itself gets lighter: 90% in the month, like a main button, and 30% instead of 40% outside it.
  - This changes light and strawberry a little too. There the grey used to hide the whole fill, so a logged day looked empty under a mouse; now it keeps its colour.
  - Not covered: the calm month view, which uses the same constant, a logged today under a mouse, and widths other than phone. Four of the 48 pictures `*-hover-*.png` in `docs/fix/shots/F-005/` were looked at.
  - Browser suite all green in its two parts (124 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower"; it cannot see this fault. `npm test` 245 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- E5 to E8 of critic round 3 are in the backlog (2026-12-23), so nothing is lost: E5 in the title of F-074, E6 in F-077, E8 in F-075 and F-184, and E7 as the new row F-198 (phase C). There are 198 rows now. The map of review rows did not change.

- "After" pictures for Gate A, taken again (2026-12-23): all 42 in `docs/fix/shots/A/after/` now show the app as of 74fc2ff.
  - 17 files changed: all 14 in strawberry, My foods in dark and light, and Progress in dark. Why those last three differ was not looked into; no change since the last set was aimed at them.
  - Five were looked at: privacy and terms in strawberry (the contact address is painted over in both), My foods in dark and strawberry, and Progress in dark. They look right. The legal pages in dark and light are identical to the earlier files, which were checked before.

- CI on fc9430f (2026-12-23, run 51340630476, the first with E4): `checks` and `measure` green; `test:e2e` was still running when this run ended, so the result has to be read again.

- Critic round 4 for phase A, the last one (2026-12-23): written to `docs/fix/critic/A-4.md`. Nothing was fixed.
  - The red proofs for round 3 are real: with the old code from da1d571, the five Back tests, two of the three hover tests and the unit test for the pink failed. "Which day?" passed, as expected. No test was weakened.
  - Five missed problems, G1 to G5: red delete buttons lose their red under a mouse (G1), a disabled main button in strawberry has 2.71 where 3 is needed (G2), the sign-in error on the drifting pink drops to 4.27 where 4.5 is needed (G3), the empty part of the rate slider can hardly be seen (G4), and chart bars have corners of 3 and 6 px (G5).
  - The open points of round 3 are settled: other text, icons, fields and focus rings on the pink pass, and so does a logged today under a mouse. The dots of single weigh-ins belong to F-105; in strawberry they have 1.60.
  - Two ways of measuring worth keeping. To tell the page from a sheet of the same colour, give `<html>` a colour of its own for a moment and look for it in `layers`. To see the whole drift of the pink quickly, pause its animations and set `currentTime`, instead of waiting.
  - A scratch test sent into the page as a function must call `globalThis["collectTexts"]`, because an imported name is renamed when the test is compiled.
  - No app code changed, so the normal browser suite and `measure` were not run. `npm test` 245 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes. The test users were seeded again at the end.

- CI on fc9430f, read again (2026-12-23, run 51340630476): `checks` and `measure` green, `test:e2e` red only on the desktop frame-time test on `/log` and `/recipes`, both at 66.7 ms (question 10). CI on 57e02bb (run 51342575295, critic round 4): fully green, that test included.

- G1 of critic round 4, red delete buttons under a mouse (2026-12-23): fixed as the new row F-199 (test 5bb10e9, fix 19765e1).
  - `Button` has a new property, `tone="destructive"`, in `src/components/ui/button.tsx`. It goes with the ghost and outline variants. **Use it for a red button instead of the class `text-destructive`**, which loses to the variant's own hover colour. All five places use it now: Delete in the food detail, Delete food, Delete my account, Delete session (also Discard session) and Delete this set.
  - Under a mouse the red is mixed with 15% of the normal text colour: darker in light and strawberry, lighter in dark. The plain red has only just 4.5 on the page colour, so it would be too faint on the darker hover fill.
  - The five callers had to change too, because a button cannot tell from a class that it is red. The colours stand in one place.
  - A button whose confirmation is open keeps the same deeper red. That comes from the code; no test looks at it.
  - Red proof in `docs/fix/red/F-199.txt`; the screen cut the middle of that output. The new test in `e2e/contrast.spec.ts` asks in all three themes that the button is red at rest and under a mouse, has 4.5 there, and that its background answers. Three of the 15 "after" pictures in `docs/fix/shots/F-199/` were looked at.
  - Not covered: widths other than phone, and Delete recipe, which uses the filled red button and was never affected.
  - The "after" pictures for Gate A show buttons at rest, so this did not change them.
  - Browser suite all green in its two parts (129 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower"; it cannot see this fault. `npm test` 245 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 0afc638 (2026-12-23, run 51345037758, the first with F-199): `checks` and `measure` green, `test:e2e` failed only on the desktop frame-time test on `/log` at 83.2 ms and `/recipes` at 66.8 ms (question 10).

- G2 of critic round 4, the text of a disabled main button (2026-12-23): fixed as the new row F-200, in `src/components/ui/button.tsx` only (test 19afe56, fix afdbcfe).
  - A disabled button is now shown at 60% strength instead of 50%, in every theme and every variant. In strawberry its text had 2.71; it now passes the 3 this project asks for. Dark and light passed before and still do.
  - Red proof in `docs/fix/red/F-200.txt`. The five tests in `e2e/contrast.spec.ts` cover Profile, the recipe, New recipe, the describe step and Create an exercise. They also fail when a disabled button is stronger than 70%, so that it keeps looking disabled.
  - `measure` has a new rule, `COL-07 other themes`, with a count for light and for strawberry on every view. It stands apart from `COL-07`, which stays dark only, because its saved counts may not change shape. On the old code it counted 3 (Profile, the recipe and New recipe, in strawberry); now all 56 new counts are 0. The describe step and Create an exercise are not views of `measure`, so only the tests see those.
  - Not covered: disabled fields, select lists, switches and toggles still use 50%. None was found too faint on the measured views. Widths other than phone were not tested.
  - Four of the 30 pictures in `docs/fix/shots/F-200/` were looked at. The "after" pictures for Gate A still show the old strength on Profile and the recipe; they are taken again after G5.
  - The helper `wear` in `contrast.spec.ts` changes the theme for all tests there. No assertion changed.
  - Browser suite all green in its two parts (134 and 72, sign-in counted in both). `measure --save`: 0 lower, 56 new. `npm test` 246 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on ce675e0 (2026-12-23, run 51347671032, the first with F-200): `checks` and `measure` green; `test:e2e` was still running when this run ended, so its result has to be read again.

- G3 of critic round 4, the error on the sign-in and new-password pages (2026-12-23): fixed under F-194 (test 0b1fb39, fix 0f740de). The error now stands in the registry's `Alert`, whose card colour is solid, so the drifting pink is no longer behind the text. The red did not change.
  - Red proof in `docs/fix/red/F-194-pink.txt`: both new tests in `e2e/contrast.spec.ts` had 3.51 in strawberry, where 4.5 is needed. Dark and light passed before too. The test paints the page in the three pinks at full strength, all overlapping, which is worse than the drift ever gets; it leaves out the fine grain.
  - The critic named three places. The third, on the "Sent to" screen of sign-in, could never show: every way to that screen clears the error first. It was removed instead of changed.
  - `Alert` also has the role `alert`, so screen readers should now read the error out when it appears. That was not tested with one.
  - A trap for later: `AlertDescription` inside a red `Alert` fades the red to 90%, which was not checked for contrast. Put the text straight into `Alert`, as here.
  - The new-password test fakes the answer to the save, so the test user keeps its password. The sign-in test opens `/login?error=expired`; a wrong password shows its message in the same place but was not tested. Widths other than phone were not tested either.
  - Two of the six "after" pictures were looked at: sign-in in strawberry and the new password in dark. The Gate A pictures do not include these pages.
  - Browser suite all green in its two parts (136 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower"; it does not open these pages. `npm test` 246 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on ce675e0, read again (run 51347671032), and on 3b39ca7 (run 51349995499, the first with G3), both 2026-12-23: `checks` and `measure` green, `test:e2e` red only on the desktop frame-time test (question 10 has the numbers).

- G4 of critic round 4, the rate slider on Profile (2026-12-23): fixed as the new row F-201, in `src/components/ui/slider.tsx` only (test ec95902, fix 83cd283).
  - The empty part now has the colour of field edges (`--input`), so it has at least 3:1 against the card in all three themes. It had 1.18 in dark, 1.19 in light and 1.21 in strawberry.
  - Choice made: the filled part is 8 px thick and the empty part stays 4 px, in every theme. In strawberry the green and `--input` are about equally dark (estimated from their values, not measured), so colour alone might not show where the filled part ends.
  - Red proof in `docs/fix/red/F-201.txt`. The new test in `e2e/field.spec.ts` checks both colours against the card and the two thicknesses.
  - `collectFields` in `marks.mjs` counts slider tracks now, so `measure` and the F-196 test on `goals` see them too. On the old code COL-02 on `goals` rose from 0 to 1 in each theme; now it is 0 again, so the baseline did not change. It also skips anything marked `data-disabled`.
  - Not covered: a vertical or disabled slider, which no screen uses, widths other than phone, and the slider at its lowest and highest value. Two of the six "after" pictures were looked at: the slider in strawberry and in dark.
  - Browser suite all green in its two parts (137 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 246 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.
  - Runs may not write files through a shell heredoc; use the edit tools.

- G5 of critic round 4, the corners of chart bars (2026-12-23): fixed under F-012 (test 4b9b9bf, fix ea6870e). The bars on Trends and Train are square now. That was the last one for the grader of phase A.
  - Red proof in `docs/fix/red/F-012-bars.txt`: both new tests in `e2e/shape.spec.ts` failed on the old code, where every drawn bar had corners of 3 or 6 px. They read the outline the chart library draws, at phone width, in the system's theme only; the outline does not depend on the theme.
  - The two pictures after the fix, `bars-*.png` in `docs/fix/shots/F-012/after/`, were looked at. The shortest bars on Train (4.5 sets) are easy to read.
  - Not covered: widths other than phone.
  - Browser suite all green in its two parts (139 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower"; it does not look inside charts. `npm test` 246 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- "After" pictures for Gate A, taken again (2026-12-23): all 42 in `docs/fix/shots/A/after/` show the app as of ea6870e, after the last critic round.
  - 26 files changed: all 14 in strawberry, and Food, My foods, Profile, the recipe, Train and Trends in dark and light. Why Food and My foods differ was not looked into.
  - Six were looked at: privacy and terms in strawberry (the contact address is painted over in both), Train in strawberry, Trends and Food in dark, Profile in light. The legal pages in dark and light did not change; they were checked before.

- CI on 2ca94c1 (2026-12-23, run 51352578603, the first with F-201): `checks` and `measure` green; `test:e2e` was still running when this was written, so its result has to be read again.

- F-008, 12 px between cards (2026-12-23): done as Kristian asked (test f774db8, fix a881da8). Neighbouring cards are 12 px apart where they were 24, and so are the two columns on Train and Progress from 1024 px wide.
  - The change is in `PAGE` and `PAGE_SPLIT` in `src/lib/ui.ts`, plus the calendar column of `train-home.tsx`. It applies to all blocks, not only cards. The title bar, the search field on My foods, the ring legend and "Add exercise" still sit 8 px above what follows them.
  - The test now asks for exactly 12 px where nothing stands between two cards, on eight screens at phone width, and on Train and Progress at 1280 px too. The old assertions are gone with Kristian's approval, which is in the row. Red proof in `docs/fix/red/F-008-12px.txt`.
  - The review's rule LAY-06 asks for a gap larger than the card's padding (16 px). Kristian's choice of 12 px sets that aside, so "8 → 0" in the row is measured against 12 px.
  - A slip on the way: two edits glued class names together (`space-y-3pb-…`), and the new test caught it before the commit. The unit test for class names was not run on that version. Check class lists with `git diff --word-diff=porcelain -U0 src` after editing them.
  - Pictures in `docs/fix/shots/F-008/`: `before/` shows the original 8 px, except the two `*-wide.png`, which show 24 px. `after/` shows 12 px; its addsheet, entrydrawer, foods and thememenu pictures are older. Train wide, Progress and Food were looked at.
  - All 42 Gate A "after" pictures were taken again; 30 files changed. Four were looked at: privacy and terms in strawberry (the contact address is painted over in both), a workout in dark and Profile in light.
  - Seen in the Profile picture, there before too: the title block sits right above the first card, closer than the cards to each other. No row was looked up for it.
  - Browser suite all green in its two parts (139 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 246 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 2ca94c1 (run 51352578603, read again) and on 5e85362 (run 51355049533, the first with the square chart bars), 2026-12-23: `checks` and `measure` green, `test:e2e` red only on the desktop frame-time test (question 10 has the numbers). GitHub had no run for 9e3edd6 when this was written.

- F-017, set table at 200% text (2026-12-23): load and reps no longer draw over each other, and Edit set stays on screen (test bdc3832, fix 0fed084). Bug B-01, the first row of phase B.
  - The change is in `src/components/train-screen.tsx` only. When a card is narrower than 20rem, which large text causes, the columns take the room their content needs instead of fixed widths. At normal text size the picture looks the same as before.
  - At 200% on a phone a load such as "120 lb" wraps onto two lines, the warm-up mark is plain text without its grey pill, and the table starts 8 px from the card's edge, further left than the lift's name. There was no room for more.
  - The first version made the Load field of the form for changing a set even narrower than it was. The fields of that form, and of Add set, now wrap onto a second row at large text.
  - Red proof in `docs/fix/red/F-017.txt`: both tests in the new `e2e/large-text.spec.ts` failed on the old code. They run at phone width, at 390 and 360 px for the table and 390 px for the form. The next rows about 200% text (F-028, F-030, F-031) can go in the same file.
  - Counts: A11Y-06 fell from 27 to 1 on `workout` and from 7 to 1 on `setform`. None up. `measure` does not count CNT-08; the test is its proof, with a "1002.5 lb" load and a "Load / side" heading.
  - What is left: the session's title is cut (F-080), and Add set in the set form runs off screen at 200%. No row named the second, so it is now in the title of F-042 (phase C).
  - Not covered: a "1002.5 lb" load at 360 px, text sizes between 100% and 200%, and themes other than the system's. If a table does not fit, it scrolls sideways.
  - Gate B still has to run the repro of B-01 on the Vercel preview.
  - Browser suite all green in its two parts (141 and 72, sign-in counted in both). `npm test` 246 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI (2026-12-23): the newest result is still b66e431 (run 51491047799), fully green. GitHub had no run for a01086c when this was written.

- F-018, today's bar on Trends (2026-12-23): it is now an outline without a fill, and the caption says "Outlined bar is today so far" (test defa779, fix d4fac71). Bug B-02.
  - The bar used to be faded. A faded bar looks lighter in light and strawberry, but darker in dark, so no word about lightness could be true everywhere. An outline also marks today by shape, as rule COL-03 asks.
  - The change is in `src/components/day-bars.tsx`, which draws both charts, and the caption in `trends-screen.tsx`.
  - Red proof in `docs/fix/red/F-018.txt`. The test in `e2e/colour.spec.ts` checks the caption, the hollow bar and its outline at 3:1, for both charts in all three themes, at phone width only. The check that earlier days are solid was not seen failing, so it is only a guard.
  - Counts: COL-02 on `trends` fell from 4 to 2 in light and from 2 to 0 in strawberry, because the faded bar was under 3:1. That was part of F-105, which stays open for the rest. None up. CNT-07 and COL-03 are not counted by `measure`; the test is their proof.
  - Pictures in `docs/fix/shots/F-018/`; dark before and after, and strawberry after, were looked at. The Gate A pictures of Trends show the older bar.
  - Read from the code and not checked: with fewer than five logged days no chart is drawn, but the notes about the dashed line and today's bar still appear. No row was looked up for it; a phase B critic round should judge it.
  - Gate B still has to run the repro of B-02 on the Vercel preview.
  - Browser suite all green in its two parts (142 and 72, sign-in counted in both). `npm test` 246 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 8427a5f (2026-12-23, run 51506910948, the first with F-017): `checks` and `measure` green; `test:e2e` was still running when this was written, so its result has to be read again.
  - Read again in the next run, together with 5afb614 (run 51508490310, the first with F-018): on both, `checks` and `measure` are green and `test:e2e` is red only on the desktop frame-time test. On 8427a5f that was `/log` and `/recipes`, both at 66.7 ms; on 5afb614 `/log` at 66.7 ms, with 212 passed (question 10).

- F-019, the set form (2026-12-23): Add set and Save now stay off for every value the server refuses, and a message under the fields says what is wrong (test 4f8801a, fix 715c0d4). Bug B-03.
  - `setFaults` in `src/lib/training.ts` holds the limits and the messages. The form and the server action both call it, so they cannot disagree. The messages name the field as the screen does ("Reps left", not RIR) and say "whole number".
  - Two rules are stricter on the server than before. "Reps left" must be a whole number, because its column is an integer and 1.5 would have failed in the database. Reps start at 1 instead of 0; the form already refused 0.
  - The message appears while typing, because the button turns off at the same moment. An empty field shows no message, only a button that is off, as before.
  - The limit for a load is shown in the reader's unit: 3,000 lb or 1,360 kg. Only the unit test covers kg.
  - `Input` lost its strong focus ring when marked invalid; a faint red one took its place. It now keeps the focus ring and only its border turns red (`src/components/ui/input.tsx`). `textarea.tsx` and `select.tsx` still have the old classes; no screen marks those invalid. Change them the same way in the row that first does (F-036 may).
  - Red proof in `docs/fix/red/F-019.txt`, including the faint ring. The new `e2e/set-form.spec.ts` runs at phone width and never submits. That the server action itself refuses such a value was not tested, only the function it calls.
  - Part of F-036 (no field shows an error beside it) is done for this form. F-036 stays open for the rest.
  - The fix commit renamed one test, because coverage cannot read a name with double quotes in it. No assertion changed.
  - `measure` counts neither FRM-05 nor USA-05; the tests and the pictures in `docs/fix/shots/F-019/` are the proof. Dark, strawberry and 200% text after the fix were looked at.
  - Gate B still has to run the repro of B-03 on the Vercel preview.
  - Browser suite all green in its two parts (145 and 72, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 1477507 (2026-12-23, run 51510517092, the first with F-019): fully green, 216 browser tests passed, the frame-time test among them.

- F-020, the focus of overlays (2026-12-23): every overlay takes the focus when it opens and gives it back to the button that opened it (test 7282f36, fix 04cfbc3). Bug B-04. The second drawer that never took the focus was the entry detail on Food.
  - The new `src/lib/return-focus.ts` remembers what had the focus when an overlay opens. `drawer.tsx` and `alert-dialog.tsx` use it, so every sheet and confirmation is covered. A confirmation with its own Radix trigger keeps Radix's way.
  - If the opener is gone or switched off, as after deleting an entry, the focus goes to the nearest link or button left around it. If something else took the focus during closing, it stays there.
  - On a phone the sheet itself takes the focus, not its first field, so no keyboard pops up. Sheets that focus a field of their own still do.
  - Red proof in `docs/fix/red/F-020.txt`: all 21 tests failed on the old code. They are in `e2e/focus.spec.ts`: nine overlays with Esc at 390 and 1280 px, then the close button and Back on the add sheet, then a deleted entry (taken back with Undo).
  - INT-08 also wants overlays to open within 300 ms. That half is not fixed; it is row F-066 (phase D). "13 → 0" in the row is about the focus only. `measure` counts none of these rules; the tests are the proof.
  - Not covered: Safari, which does not focus a button when it is tapped, so there is nothing to return to; closing by dragging or by tapping the backdrop; a screen reader; and Back on overlays other than the add sheet.
  - Pictures in `docs/fix/shots/F-020/`: `*-open` and `*-closed`. `before/` lacks the closed picture for foodsave, newrecipe, addingredient and exercisepicker. Looked at after the fix: add sheet, Which day? and weigh-in closed, Which day? and entry detail open. On Progress the ring around a weight sits tight and touches the "+1.3" beside it; no row was looked up for that.
  - Gate B still has to run the repro of B-04 on the Vercel preview.
  - Browser suite: the first part ran with `--fully-parallel` and passed 155 tests; three in `routes` failed and seven did not run, because each worker opened the same workout. After seeding again, `routes` and the second part passed together (86, sign-in counted). `measure` gave "baseline: ok, 0 lower". `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 3dac9a2 (2026-12-23, run 51513121402, the first with F-020): `checks` and `measure` green, `test:e2e` 234 passed and 2 failed, only the desktop frame-time test on `/log` at 66.7 ms and `/recipes` at 66.8 ms (question 10).

- F-021, F-028 and F-029, calendars that did not give way (2026-12-23): fixed together (test 888a88e, fix 68cb239), because they share a cause: neither the calendars nor what stands around them could shrink, wrap or scroll. Bugs B-05, B-12 and B-13.
  - `CALENDAR_GRID` in `src/lib/ui.ts` is now the one place for a calendar's day size: 44 px, or a seventh of the room where seven do not fit. **It needs a `@container` around it**; `CALENDAR_PAD` brings one, and "Which day?" has its own. All four calendars use it.
  - From 360 px up a day is still 44 px. At 320 px it is about 41 px on the three cards, below the 44 of INT-01, because seven full targets do not fit there. The rings on the month screen are 4 px narrower than their day: 40 px as before, 37 at 320 px.
  - The two buttons at the top of Train stand below each other when they do not fit side by side, at 320 px or with large text, and the text of the first may wrap. "Which day?" scrolls its calendar when the sheet is short, so the button under it always shows.
  - Red proof in `docs/fix/red/F-021.txt`, `F-028.txt` and `F-029.txt`, shortened by hand. 390 and 360 px already passed for F-021, since phase A; only 320 px was red. For F-028 and F-029 the old `src/` was put back for the red run.
  - Counts: A11Y-06 fell on `logmonth` from 31 to 1, `progress` 31 to 1, `train` 34 to 0 and `whichday` 33 to 0. None up. A11Y-07, CHT-09, LAY-02 and LAY-11 are not counted by `measure`; the tests are their proof.
  - Not covered: Train with an open session (one button), "Which day?" in landscape with large text, dragging the sheet by its calendar, and themes other than the system's. At 200% text the last row of "Which day?" is half hidden until it is scrolled.
  - Six of the "after" pictures were looked at: the month screen and Train at 320 px, Which day? at 390 px, Train and Which day? at 200%, and Which day? in landscape.
  - Gate B still has to run the repros of B-05, B-12 and B-13 on the Vercel preview.
  - To get a red proof while the fix already exists: `git add` the new `src/` files, `git restore --source=HEAD --worktree -- src`, run the test, then `git restore --worktree -- src` brings the staged version back.
  - Browser suite all green in its two parts (171 and 72, sign-in counted in both). `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 2096621 (2026-12-23, run 51515536553, the first with F-021, F-028 and F-029): `checks` and `measure` green, `test:e2e` 240 passed and 2 failed, only the desktop frame-time test on `/log` at 83.3 ms and `/recipes` at 66.7 ms. It came before a9f7b63, which skips that test on GitHub. 2270b7f had not been pushed when this was written.

- F-022, chart labels (2026-12-23): the labels on the axes of every chart now have the theme's grey, `--muted-foreground`, in all three themes (test 5b16c77, fix 1f65b59). Bug B-06.
  - Cause: the class in `src/components/ui/chart.tsx` that colours them named `recharts-cartesian-axis-tick`, but the installed version of the chart library calls the text `recharts-cartesian-axis-tick-value`. The class matched nothing, so the library's own `#666` stayed. The one-class fix there covers every chart, so `AXIS_TICK` did not have to change.
  - Red proof in `docs/fix/red/F-022.txt`: all four tests in `e2e/contrast.spec.ts` failed on the old code, with 3.12 in dark. They read every text in every chart on Progress, Trends, Train and a lift's page, in all three themes, at phone width only, and ask for 4.5 and for the theme's grey. The goal line's label and the figures on Train's bars had that grey already.
  - Counts: COL-01 in dark fell to 0 on `progress` (17), `trends` (14), `train` (17) and `exercise` (8), so COL-01 is 0 on every view and theme. None up. COL-05 is not counted by `measure`; the test is its proof.
  - Pictures in `docs/fix/shots/F-022/`; Trends in dark before and after, and Train in strawberry after, were looked at. The Gate A pictures show the older labels.
  - Gate B still has to run the repro of B-06 on the Vercel preview.
  - Browser suite all green in its two parts (175 and 72, sign-in counted in both). `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- F-027, today after midnight (2026-12-23): from 00:00 to 04:00 all four calendars now mark the app's day as today, not the device's date (test a810141, fix 3775e24). Bug B-11.
  - `Calendar` in `src/components/ui/calendar.tsx` now requires `today`, so a new calendar without it fails the type check. All four calendars pass the same day they already used to switch off later days.
  - Red proof in `docs/fix/red/F-027.txt`: all four tests failed on the old code. They are in `e2e/today.spec.ts` and run in the zone `Asia/Dhaka`, where the frozen moment is 02:00 on 23 December. They ask that exactly one day is marked, ringed and read out as today, that it is 22 December, and that it can be pressed.
  - On the old code the three calendars that are part of a page looked right just after loading and only went wrong after paging a month away and back. The likely reason: the page keeps the marks the server drew, and here the server's date was still the 22nd. So the test looks before and after paging. Keep this in mind for any test of something that depends on the browser's clock or zone.
  - `measure` does not count CNT-03; the tests and the pictures in `docs/fix/shots/F-027/` are the proof. Train after the fix, and Which day? before and after, were looked at.
  - Not covered: widths other than phone, themes other than the system's, and a calendar left open while the clock passes 04:00.
  - Gate B still has to run the repro of B-11 on the Vercel preview.
  - Browser suite all green in its two parts (175 and 76, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on d56735c (2026-12-23, run 51519674338, the first with F-022 and with the frame-time test skipped): `checks` and `measure` green; `test:e2e` was still running when this was written, so its result has to be read again.

  - Read again in the next run: fully green, `ci` included.

- F-030, the ring legend at 200% text (2026-12-23): the four names above the month calendar now wrap onto a second row, so none is cut and the page stays as wide as the phone (test 77596f6, fix 361a9af). Bug B-14.
  - The change is one line in `src/components/month-log.tsx`. The hidden weekdays and the rings that covered the dates were already repaired with F-021.
  - Red proof in `docs/fix/red/F-030.txt`: "Calories" and "Fat" were cut and the page was 405 px wide on a 390 px phone. The new test in `e2e/large-text.spec.ts` also checks the seven weekdays, the edges of the card and that no ring covers a date. Those three passed before too, so they are only guards.
  - Counts: A11Y-06 on `logmonth` fell from 1 to 0. None up.
  - Pictures in `docs/fix/shots/F-030/`, at 390 and 360 px and at 100% and 200% text; three at 200% were looked at. At 390 px "Fat" stands alone on the second row.
  - Not covered: the loading screen keeps room for one row of the legend, so at large text the calendar probably moves down a little when the page loads. Read from the code, not measured. Text sizes between 100% and 200% were not tested, nor themes other than the system's.
  - Gate B still has to run the repro of B-14 on the Vercel preview.
  - Browser suite all green in its two parts (176 and 76, sign-in counted in both). `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on d4ed5bf (2026-12-24, run 51521312412, the first with F-027): `checks` and `measure` green; `test:e2e` was still running when this was written, so its result has to be read again.
  - Read again in the next run: all three jobs green. c1aae06 (the first with F-030) is fully green, `ci` included.

- F-031, a recipe at 200% text (2026-12-24): ingredient names no longer cover their amounts and are never cut, the title shows in full, and the four totals no longer run into each other (test bec5805, fix a150a81). Bug B-15.
  - The names covering the amounts were already repaired by F-007 (d151992). Three faults were left on the same screen, and no other row named them for it: names longer than two lines were cut, at normal text size too; the title was cut; and at 200% the totals drew over each other. The guess in the last run that only the bottom bar covered the totals was wrong.
  - The change is in `src/components/recipe-editor.tsx` only. Names and title wrap to as many lines as they need. The totals stand two by two when their card is narrower than 18rem, which large text causes; from 360 px up at normal size they keep one row.
  - Red proof in `docs/fix/red/F-031.txt`: both new tests in `e2e/large-text.spec.ts` failed on the code before the fix, and the first also on the code before F-007, for the fault the review saw.
  - Counts: A11Y-06 on `recipe` fell from 5 to 1. None up. The 1 left is the recipe's name in its own field, which scrolls; the title above it shows the whole name.
  - Pictures in `docs/fix/shots/F-031/`, at 390 and 360 px, 100% and 200%. In `before/`, the `own-names` and `long-names` pictures show the app before F-007, and `top` and `totals` the app just before this fix. Eight were looked at.
  - Left over, seen in `after/recipe-top-200-360.png`: at 360 px and 200% the last digit of "1320" in the field for the cooked weight is partly cut. `measure` looks at 390 px only. No row names it; the phase B critic round should judge it.
  - Not covered: one word longer than the whole row, the page at 320 px (the totals should then stand two by two at normal size, by calculation), and themes other than the system's.
  - Gate B still has to run the repro of B-15 on the Vercel preview.
  - Browser suite all green in its two parts (178 and 76, sign-in counted in both). `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 35b24a1 (2026-12-24, run 51525610577, the first with F-031): fully green, `ci` included.

- F-024, the lists in Create an exercise (2026-12-24): Muscle group and Equipment are now 44 px high instead of 32, and every option in them 44 instead of 28 (test 46833a5, fix b366c57). Bug B-08.
  - Cause: `SelectTrigger` in `src/components/ui/select.tsx` set its height through an attribute class, which outranks a plain `h-11`. The heights are plain classes there now, so a caller's height wins. The small size still gets 28 px by the code, but no screen uses it and it was not measured.
  - The options belong to this row because B-08 names them and no other row does; F-045 is about the theme menu, another component. `min-h-11` is in `SelectItem`, so every select list gets it.
  - All 17 muscle groups no longer fit on a 390 × 844 screen at once, so that list now scrolls. An arrow at the bottom shows it, and the test checks that the End key brings the last option fully into view.
  - "25 → 0" is 2 lists and 23 options, counted by the test. `measure` does not open this form. Red proof in `docs/fix/red/F-024.txt`. The new `e2e/targets.spec.ts` runs at phone width and never submits; the phase C rows about small targets can use it too.
  - Pictures in `docs/fix/shots/F-024/`; four after the fix were looked at. Not covered: 200% text, landscape, desktop width, and how the taller list looks in themes other than the system's.
  - Gate B still has to run the repro of B-08 on the Vercel preview.

- F-003, the measuring helper (2026-12-24): the scrolling list made the F-003 test fail for "Calves", "Adductors" and "Core" in all three themes. The helper was at fault, not the app. It is repaired (test a67caa6, fix d8aa452), and F-003 stays `fixed`.
  - Cause: `isCut` in `scripts/fix/measure/paint.mjs` knew that a scrolling box can bring an item into sight, but then compared the item's place before scrolling with the boxes further out, and called it cut there. It now carries on from where scrolling brings the item.
  - The picture `docs/fix/shots/F-024/after/muscle-group-last.png` shows "Core" with its whole ring. The new test in `e2e/focus.spec.ts` checks both directions: a ring cut by the list, or a list cut by what is around it, still does not count. No existing assertion changed. Red proof in `docs/fix/red/F-003-scroll.txt`. A critic round should judge the repair.
  - Checks for both: browser suite all green in its two parts (180 and 76, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on ab2d433 (2026-12-24, run 51528339619, the first with F-024 and the repaired helper): fully green, `ci` included.

- F-025, the scroll position on Progress (2026-12-24): **the fault does not exist, so no app code changed.** Bug B-09. The row stays `open` until Kristian answers question 14.
  - What happened in the review: it scrolled to the bottom and noted 948. From there the last pinned lift is out of sight, above the top of the screen. Playwright scrolls to such a link before it taps it, and that moved the page to 357. Back then returned to 357, which is where the page was when it was left.
  - Proof on the test data: the bottom is at 978, where the link lies 204 px above the screen. The page stood at 362 at the moment of the tap, and at 362 after Back. When the link was pressed from inside the page, without that scrolling, Back returned to 978.
  - It also held with the page's own Back button, Back pressed at once, a reload of the lift first, a pin taken off and put back, and six minutes away. All but the last were also tried on a slow connection.
  - The guess in the last run was wrong: no loading screen shows on Back.
  - New guard in `e2e/scroll.spec.ts` (6a6623c): both ways back must return to the same place. It passes on the unchanged app, so it is not a red proof and there is no `docs/fix/red/F-025.txt`. With the browser's scroll memory switched off, the same steps gave 0 instead of 362, so it can fail.
  - Not covered: a real phone, Safari, and the Vercel preview.
  - Browser suite all green in its two parts (182 and 76, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 249 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes.

- F-026, why the navigation and the rings are hand-written (2026-12-24): `bottom-nav.tsx`, `calorie-ring.tsx` and `day-rings.tsx` now each say at the top of the file which registry components were considered and why they lost (test b45bfd8, fix bd4e89f). Bug B-10. Only comments changed.
  - The two rings belong to it for the same cause. The review named `day-rings.tsx` for the month screen; `calorie-ring.tsx` said only "a charting library" and never named `Chart`. That sentence moved to the top of the file.
  - The registry was checked on ui.shadcn.com, because `npx shadcn search` was denied in this run. Its list of 66 components has no bottom navigation and no ring. For the navigation, `Tabs`, `NavigationMenu` and `Sidebar` are named. Why they lose rests on AGENTS.md and general knowledge of them, not on reading their source.
  - Red proof in `docs/fix/red/F-026.txt`: all three tests failed. `measure` does not count COD-04; the test is its proof. No pictures, because nothing on screen changed.
  - Not covered: the test holds a fixed list of three files, so a new hand-written component without a reason does not fail it. Several files also have a plain `<button>` (`food-picker.tsx`, `food-shelf.tsx`, `exercise-picker.tsx`, `log-screen.tsx`, `progress-home.tsx`); whether each gives its reason was not checked. The phase B critic round should judge it.
  - Gate B: the repro of B-10 reads the code, so nothing has to be run on the Vercel preview for it.
  - Browser suite all green in its two parts (182 and 76, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on d13b5c2 (2026-12-24, run 51531769437, the first with the F-025 guard): `checks` and `measure` green; `test:e2e` was still running when this was written, so its result has to be read again.
  - Read again in the next run: fully green, `ci` included. On d3c7980 (the first with F-026) `checks` and `measure` were green and `test:e2e` was still running.

- F-032, the box around "Show more" (2026-12-24): the button now has one line above it and nothing on its other sides (test 2ebb8b7, fix fc3e2ab). Bug B-16.
  - The change is one class in `ShowMore` (`src/components/show-more.tsx`), which all five lists use. Train had the box too, though the review did not list it. With keyboard focus all four sides still take the focus colour, as before.
  - Red proof in `docs/fix/red/F-032.txt`: all five tests in the new `e2e/show-more.spec.ts` failed in all three themes. The check with keyboard focus passed before too, so it is only a guard.
  - The test data has too few rows for the button on most screens. The test adds 11 foods, 11 recipes and some workouts for the test user and deletes them by id afterwards. If a run is cut off in between, `with-local-db.mjs seed` clears them.
  - `measure` does not count VIS-08; the test is its proof. Pictures of the five screens in three themes are in `docs/fix/shots/F-032/`; Progress in light before and after, and My foods in strawberry after, were looked at.
  - Not covered: desktop width, where the review saw it. The class does not depend on the width.
  - Gate B still has to run the repro of B-16 on the Vercel preview (question 15).
  - Browser suite all green in its two parts (182 and 81, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on d3c7980 was not read again. CI on ed84674 (2026-12-24, run 51535162041, the first with F-032): fully green, `ci` included.

- Critic round 1 for phase B (2026-12-24): written to `docs/fix/critic/B-1.md`. Nothing was fixed.
  - The red proofs are real: with `src/` from b66e431, all 49 phase B browser tests that ran failed, and so did the unit tests of F-026 and F-019. No test was weakened, and the repaired `isCut` helper is accepted.
  - Eight missed problems, H1 to H8. In H1 to H4 a control that disappears takes the keyboard focus with it: the add sheet's steps, Cancel in the set form, the last "Show more" and removing a lift. H5 and H6 are about 200% text on a phone on its side: "Which day?" hides its calendar, and the Muscle group list starts above the screen (a side effect of F-024). H7: Trends explains a bar when no chart is drawn. H8: figures cut in fields on Profile and the recipe.
  - Because problems were found, a second round follows after the grader.
  - For scratch tests: `-g` with a `|` in it gave no output at all through `with-local-db.mjs`; a pattern such as `-g "F-0[123][0-9]"` works. Several short scratch tests with `--workers=5 --fully-parallel` finish in about a minute.
  - No app code changed, so the normal browser suite and `measure` were not run. `npm test` 252 pass, `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes. The test users were seeded again at the end, and the scratch spec is empty.

- CI on ba15059 (2026-12-24, run 51537463036): fully green, `ci` included.

- F-202, the lost keyboard focus, H1 to H4 of critic round B-1 (2026-12-24): a button that closes, hides or removes itself now hands the focus on (test 9d2bfe5, fix d12aa9d). The shared code is in `src/lib/return-focus.ts`.
  - H1, food sheets: when Label, Describe or Back hides the control in use, the focus goes to the sheet itself. `FoodPicker` does it, so all three sheets have it. Radix does this only for a control that is removed, not for one that is hidden. Scan uses the same code but was not tested, because it needs a camera.
  - H2, set form: Cancel, saving and deleting give the focus back to the button that opened the form, or to its neighbour when that is gone.
  - H3, `ShowMore`: the last press moves the focus to the first new row, and scrolls to it if it is off screen. A press that leaves the button in place does not move the focus or the page, so the button can end up below the screen, as before. Rows on a lift's page hold no link, so the row itself takes the focus there, with the browser's thin outline. A critic may judge that.
  - H4, confirmations with a trigger of their own now go through `useReturnFocus` too. When the opener is gone, its neighbours are tried first, so after removing a lift the next one has the focus. This also applies to overlays opened by state, such as a deleted food entry.
  - Red proof in `docs/fix/red/F-202.txt`: all 20 tests failed. The check that the new row is on screen was added during the fix, and failed against its first version. The test that removes lifts uses a session of its own and deletes it.
  - `measure` does not count A11Y-02; the tests are the proof. Pictures in `docs/fix/shots/F-202/`; five after the fix were looked at. On a desktop the sheet shows a ring around its edge when it has the focus.
  - Not covered: a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (182 and 101, sign-in counted in both). The scrolling in `ShowMore` was added after the first part ran; the second part, which holds its tests, ran after it. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 8063d37 (2026-12-24, run 51540605441, the first with F-202): fully green, `ci` included.

- F-203, "Which day?" with 200% text on a phone on its side, H5 of critic round B-1 (2026-12-24): the sheet now opens with the picked day in view and shows two whole weeks at once, at 667 × 375, 740 × 360 and 844 × 390 (test 24eb76b, fix 8bd0512).
  - The change is in `PickDay` in `src/components/train-home.tsx`. Title, calendar and button share one box that scrolls, with the button pinned to its bottom. A day and the button are at most 14% of the screen's height, so they stop growing with the text where the screen is short. Upright at 390 × 844 and at normal text size their size is unchanged.
  - When the sheet is too short for its month it opens scrolled to the picked day, also at normal text size on a phone on its side. The title and the month's name are then above the visible part; the button names the date. A critic may judge that.
  - Red proof in `docs/fix/red/F-203.txt`. "42 → 0" is the days that no scrolling brought fully into view, counted by the test; `measure` looks at 390 px only and does not see this. The test's first version wrongly counted cut days as shown and was repaired before it was committed.
  - Pictures in `docs/fix/shots/F-203/`; four after the fix were looked at. One showed the pinned button squaring the round corners of the wider modal, which no test had seen. It is repaired, but no test checks it.
  - Not covered: a real phone, dragging or swiping the sheet by touch, moving through the days with the arrow keys, and themes other than the system's.
  - Browser suite green in its two parts (183 and 101, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI on ff087e7 (2026-12-24, run 51543620702, the first with F-203): fully green, `ci` included.

- F-204, the lists in Create an exercise with 200% text on a phone on its side, H6 of critic round B-1 (2026-12-24): both lists now open on screen, at 667 × 375, 740 × 360 and 844 × 390, and a finger brings every option into view (test 0a84d65, fix 0439569). Before, the first option could not be reached.
  - Cause: Radix makes such a list at least five options high, and that minimum wins over its own limit for the screen. `SelectItem` in `src/components/ui/select.tsx` now limits the minimum height of an option to 14% of the screen's height, as F-203 does for a day. On these screens an option at 200% text is 56 px high instead of 88. At normal text size it stays 44, measured at 390 × 844 and 667 × 375.
  - `position="popper"`, which the critic suggested, was not tried. From reading the code it would leave the list only the room on one side of its field, about one option at this size.
  - Equipment had the same fault, though the critic named only Muscle group.
  - Red proof in `docs/fix/red/F-204.txt`: all three tests failed. `measure` looks at 390 px and does not open these lists; the tests are the proof. Pictures in `docs/fix/shots/F-204/`; three after the fix were looked at.
  - The test swipes with real touch events, because Radix puts the list back to the option in focus when a script sets its scroll position. `swipeUp` in `e2e/large-text.spec.ts` can be used again. `Input.synthesizeScrollGesture` moved nothing here.
  - Not covered: a real phone, themes other than the system's, text above 200%, and screens lower than 360 px.
  - Browser suite green in its two parts (200 and 87, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 0d84425 (2026-12-24, run 51546451836, the first with F-204): **red**. `checks` and `measure` are green, `test:e2e` has 281 passed, 4 skipped and 1 failed: F-204 at 740 × 360, line 240 of `e2e/large-text.spec.ts`. For both lists it says "options no swipe brings into view": twelve Muscle groups from "Front delts" on, and "Other" of Equipment. So the lists seem not to have scrolled at all; this is read from a summary of the annotations, which were too long to quote. The other two sizes passed there, and all three pass on this PC. Cause not known yet.

- F-205, the notes on Trends, H7 of critic round B-1 (2026-12-24): "Outlined bar is today so far" and "Dashed line is your goal" now show only when that bar or line is drawn (tests e51f05b and bcbb1b6, fix d6ac11e).
  - The change is in `DayChart` in `src/components/trends-screen.tsx`. Both notes need the chart, and the one about the line also needs a goal on two days in a row. "Daily average" stays without a chart, because it is true without one.
  - The second condition is not in the critic's report. The picture of the first fix showed it: five logged days, a goal only today, and the card explained a line that was not there, because one point draws no line. The first test had missed it, since it read the words and never looked at the line. Now the tests also measure the line's length. That is why there are two test commits.
  - For a critic: a goal on a day without a goal beside it is still drawn nowhere on the chart. Only the note was corrected.
  - Red proof in `docs/fix/red/F-205.txt`. Pictures in `docs/fix/shots/F-205/`; four after the fix and one before were looked at. The "before" picture with 5 days was taken before the test stored goals, so it shows no line.
  - `e2e/trends.spec.ts` is the first browser spec with the empty test user. It turns on strict mode for that user, because goal lines need it, deletes its rows after each test and puts the settings back at the end.
  - Not covered: themes other than the system's, and Trends in calm mode.
  - Browser suite green in its two parts (203 and 87, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI on 0e484c1 (2026-12-24, run 51549893763, the first with F-205): **red** again on F-204 at 740 × 360 only, with the same options out of reach. `checks` and `measure` are green. So it was a steady fault and not a flaky test.

- F-206, the red F-204 test on GitHub (2026-12-24): the app was at fault, not the test. The Muscle group list sprang back to its first option while a finger moved it (test 11f7660, fix 458e9d1). It was seen on a phone on its side, at 200% text every time and at 100% text now and then.
  - Cause: when Radix shows a scroll arrow, it scrolls the option in focus back into view. Dragging the first option out of view made the arrow appear, which put the list back, which hid the arrow again. This was logged step by step in a scratch test. At normal speed the roll after the swipe usually got past it; with the browser slowed 8 times no swipe did, as on GitHub.
  - `SelectContent` in `src/components/ui/select.tsx` now moves the focus from the option to the list when a finger moves. Radix does the same itself when a mouse leaves an option. No spring-back was left at 1, 4, 8 and 16 times slower, at 740 × 360 and 844 × 390.
  - The test also taps an option after a swipe, and checks that an arrow key still reaches an option.
  - Red proof in `docs/fix/red/F-206.txt`. The two pictures named `muscle-group-200-swiped.png` in `docs/fix/shots/F-206/` are the before and after, and both were looked at. The other pictures there are leftovers of trial runs and of F-204, because runs may not delete files.
  - Not covered: a real phone, a screen reader, and Safari.
  - F-204 has not been seen green on GitHub yet; the first CI run with 458e9d1 has to show it.
  - Browser suite green in its two parts (187 and 104, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- F-031 again, the cooked weight on a recipe, H8 of critic round B-1 (2026-12-24): Servings and Cooked weight now stand below each other when their card is narrower than 16rem, which large text causes (test aec9fa2, fix 2536658). That was the last one for the grader of round 1.
  - The change is in `src/components/recipe-editor.tsx` only, done the same way as the totals below it. At normal text size the two fields stay side by side at 390 and 360 px.
  - Red proof in `docs/fix/red/F-031-fields.txt`: 10 px of the cooked weight were out of sight at 360 px and 200% text. The other three sizes passed on the old code too, so they are only a guard. `measure` looks at 390 px and did not see this.
  - New pictures `recipe-fields-*.png` in `docs/fix/shots/F-031/`; the two at 360 px after the fix were looked at. The two `recipe-top-200-*.png` in `after/` were taken again.
  - Profile's cut macro figures are now named in the title of F-075 (phase D) and are not fixed.
  - Not covered: a weight longer than four digits, the page at 320 px (by calculation the two fields still fit side by side there at normal size), and themes other than the system's.
  - Browser suite green in its two parts (188 and 104, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 1922ea9 (2026-12-24, run 51552718573, the first with F-206): `checks` and `measure` green; `test:e2e` was still running when this was written, so whether F-204 is green on GitHub has to be read again.
  - Read again in the next run: fully green, `ci` included, so F-204 passes on GitHub since F-206.

- Critic round 2 for phase B (2026-12-24): written to `docs/fix/critic/B-2.md`. Nothing was fixed.
  - The red proofs are real: with `src/` from ba15059, 28 of the 29 tests of F-202 to F-206 and F-031 failed; the other one is a guard. F-206 also failed on the code just before its fix. No test was weakened.
  - Seven missed problems, J1 to J7. J1: buttons that switch themselves off or go away lose the keyboard focus (Next day, Today, next month, Pin, two Save buttons). J2 and J3: with 200% text on a phone on its side, the add sheet shows no food at all, other sheets show slivers, and Save in the weigh-in sheet is cut. J4: a lift's page explains a dashed line that is not drawn. J5: small text in rows is cut at 200%. J6: Tab lands on a hidden arrow in "Which day?". J7: an outline without its bottom line.
  - Because problems were found, a third round follows after the grader.
  - For scratch tests: a `|` in `-g` worked this time. A browser context a scratch test opens itself has the real clock, so Food is empty there; use the `page` that `e2e/test.ts` gives. Let the test write its findings to a file in `scripts/fix/measure/out/`, because long output is cut.
  - No app code changed, so the normal browser suite and `measure` were not run. `npm test` 252 pass, `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes. The test users were seeded again at the end, and the scratch spec is empty.

- CI on d657cfa (2026-12-24, run 51554601821, the first with the second fix of F-031): `checks` and `measure` green; `test:e2e` was still running when this was written, so its result has to be read again.

  - Read again in the next run: fully green, `ci` included. So is 7e850a9 (run 51557014149, critic round 2).

- F-207, buttons that lose the keyboard focus, J1 of critic round B-2 (2026-12-24): fixed in shared code (test ad40129, fix aa01f0d).
  - `Button` in `src/components/ui/button.tsx`: a browser drops the focus of a button that is switched off. While such a button has the focus it now only says it is off (`aria-disabled`, `data-held`) and ignores presses. It is really disabled once the focus moves on, so there is no extra Tab stop. This covers every `Button`, not only the ones the critic named.
  - While held, its focus mark is an outline in the text colour with a small gap, because the ordinary ring would be too faint at 60% strength and merge with the button.
  - `Calendar` in `src/components/ui/calendar.tsx`: every month arrow lost the focus on every press, not only on reaching this month. The parts of the calendar were made anew each time it was drawn, so React rebuilt the whole grid. They now stand outside the component. Keep them there. "Which day?" keeps the focus on its arrows too, where it used to go to the sheet.
  - Today on Food goes away when pressed, so it hands the focus to the date beside it, through `changeAndHandOn` in `src/lib/return-focus.ts`. Use that for any other button that removes itself.
  - Red proof in `docs/fix/red/F-207.txt`: all 10 tests failed. The read-only ones are in `e2e/pressed.spec.ts` (first part of the suite), the ones that save in `e2e/saved.spec.ts` (second part). Those save a changed value and then put the old one back.
  - A slip on the way: an edit glued two class names together, and `npm test` caught it. Run it right after changing a class list.
  - `measure` does not count A11Y-02; the tests are the proof. Six of the "after" pictures in `docs/fix/shots/F-207/` were looked at: Next day, Today, and the save buttons in dark, light and strawberry. The pictures of the calendars show the top of the page or the sheet, so they prove little.
  - Not covered: rows that are plain `<button>` elements and switch off when pressed (`food-picker.tsx`, `exercise-picker.tsx`), and the amount field of an ingredient, which is off while it saves. If such a request fails, the focus is probably lost; read from the code, not tested. Also not covered: an outline on the `row` size (such as Export my data), widths other than phone, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (195 and 107, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI on d8a22c3 (2026-12-24, the first with F-207): fully green, `ci` included.

- F-208, sheets with large text on a phone on its side, J2 and J3 of critic round B-2 (2026-12-24): every button, link and field in them can now be brought fully into view, at 667 × 375, 740 × 360 and 844 × 390 with 200% text and at 844 × 390 with 150% (test 30b7cfc, fix 7efcbfa).
  - The sheets that open at 60% (add sheet, save a food, add ingredient, exercise picker) share one change, `SnappedBody` in `src/components/ui/drawer.tsx`. When such a sheet is less than 16rem high, all of it scrolls as one box, title and buttons too. The size is read by a container query, the `short-sheet:` variant in `globals.css`. Elsewhere nothing changes.
  - Use `SHEET_PANE` from `src/lib/ui.ts` for the part that scrolls in any new step of these sheets. Without it, a second scrolling box is left inside the first.
  - `useStepFocus` also puts such a sheet back to its top on a change of step. So in a short sheet, going back to the search shows the search field and not the old place in the list.
  - The weigh-in sheet always scrolls as one box when it does not fit. The buttons of the entry sheet stop growing at 14% of the screen's height (`SHEET_BUTTON`, shared with "Which day?"), which gives its date field the room it lacked.
  - Red proof in `docs/fix/red/F-208.txt`: all 5 tests failed. `measure` looks at 390 px upright and does not see this; the tests are the proof. Pictures at 740 × 360 in `docs/fix/shots/F-208/`; six after the fix and one before were looked at.
  - For a critic: at 740 × 360 the add sheet opens with its three buttons exactly at the bottom edge, so nothing hints that foods follow below. In the weigh-in sheet Save is half visible at first.
  - **Found, not fixed:** the sheet for editing a food (`edit-food-sheet.tsx`, opened from My foods) probably has the same fault. By calculation its two buttons leave the fields far less than one field's height at 740 × 360 and 200% text. It was not measured, and critic B-2 did not name it. It has no fixed height, so the container query cannot be used there as it is.
  - Not covered: the save-a-food and add ingredient sheets have no test of their own here (they share the changed code), the barcode step, a food with a label already read, dragging the sheet to close it while it is short, themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (200 and 107, sign-in counted in both), run on the final code; only two comments were shortened afterwards. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI on 3cfb078 (2026-12-24, run 51570512990, the first with F-208): `checks` and `measure` green; `test:e2e` was still running when this was written, so its result has to be read again.

- F-209, the note under the chart on a lift's page, J4 of critic round B-2 (2026-12-24): with one session of 11 to 20 reps the note now says "The separate dot is a set of 11 to 20 reps" and gives the same reason as before. From two such sessions on it explains the dashed line (test d902881, fix 7af4cf6).
  - What counts as a line: the chart joins these points across the sessions between them, so any two make one. They need not be neighbours, unlike the goal line of F-205.
  - The critic asked only to hide the note. The "before" picture showed a lone dot at about 172 lb above a "Best" of 129, which nothing would then have explained, so the note describes the dot.
  - The change is in `src/components/exercise-screen.tsx` only. The chart itself did not change.
  - Red proof in `docs/fix/red/F-209.txt`: the case with one long set failed. The cases with none and with two passed on the old code too, so they are only guards. `measure` does not count CNT-07; the tests are the proof. In `docs/fix/shots/F-209/`, `one-long-set.png` was looked at before and after the fix, the other pictures were not.
  - `e2e/exercise.spec.ts` is new. It adds four sessions of a lift the test data does not use (Leg press) in the test data's long break, and deletes them after each test.
  - Not covered: themes other than the system's, widths other than phone, and a single session with several long sets, where the dot is the best of them.
  - Browser suite green in its two parts (200 and 110, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.

- CI on 3cfb078, read again (2026-12-24): fully green, `ci` included, so F-208 passes on GitHub. On a166437 (the first with F-209) `checks` and `measure` are green; `test:e2e` was still running when this was written, so its result has to be read again.

- F-210, small text cut in rows, J5 of critic round B-2 (2026-12-24): at 200% text the second line of a row now takes as many lines as it needs (test 1a93195, fix a510bd2).
  - The two-line limit is gone from `ItemDescription` in `src/components/ui/item.tsx`, for every list, because most rows lead nowhere that shows the rest. The exercise picker's rows can therefore grow past two lines too; none did in the views tested.
  - Train's rows are still cut on one line on purpose. They bring their own `truncate`, and the test leaves them out.
  - My foods had the same fault, which the critic did not name: at 360 px the Open Food Facts badge was cut and the calories stood in a column one word wide. The badge now goes to a line of its own when there is no room beside the figures (`food-shelf.tsx`, and the same row in `food-picker.tsx`).
  - Red proof in `docs/fix/red/F-210.txt`: the lift's page failed at 390 and 360 px, Trends and My foods at 360 px. The other six tests passed before too, so they are only guards. At 100% text nothing was cut before or after.
  - Difference from the critic: Trends was cut at 360 px only here, not at 390.
  - Counts: A11Y-06 on `exercise` fell from 6 to 1. The 1 left is the lift's title, which is F-080. None up.
  - Pictures in `docs/fix/shots/F-210/`; five after the fix and three before were looked at.
  - Not covered: themes other than the system's, a real phone, online search results, and the ingredients found by Describe. The last two use the same shared component.
  - Browser suite green in its two parts (209 and 110, sign-in counted in both), run on the final code. `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings, coverage and guard pass.
  - A test's name may not hold `"` or `||`: both break the backlog table and coverage.

- CI on a166437 (the first with F-209) and on 0357301 (the first with F-210), read on 2026-12-24: both fully green, `ci` included.

- F-211, Tab in a sheet on a phone on its side, J6 of critic round B-2 (2026-12-24): when Tab goes around a sheet, the sheet now scrolls to the control that gets the focus (test 5b08711, fix d5b180e).
  - Cause, read in the code of Radix: at the last control it moves the focus to the first one, or back, and tells the browser not to scroll.
  - The add sheet and the exercise picker had the same fault at 200% text, in both directions, though the critic named only "Which day?".
  - `showFocused` in `src/components/ui/drawer.tsx` does it for every sheet. It acts only when the focus moves within the sheet, and only for the keyboard. The first version also acted when a sheet opened. From 768 px wide that scrolled "Which day?" away from the picked day, and the F-203 test caught it.
  - Red proof in `docs/fix/red/F-211.txt`: three of the five tests failed. The entry sheet and the weigh-in sheet passed before too, so they are only guards. `measure` does not count LAY-09; the tests are the proof. Four of the ten "after" pictures in `docs/fix/shots/F-211/` were looked at (three of them as taken with the first version), and one "before".
  - The touch area around the sheet's handle is see-through and reaches over the content. A test that asks what is on top at a point has to look past `[data-vaul-handle-hitarea]`, as `focusInView` in `e2e/large-text.spec.ts` does.
  - **Found, not fixed: in the entry sheet on Food, Shift+Tab gets stuck on the meals.** From there it never goes on, however often it is pressed; Tab works. Seen with a log of 16 presses at 740 × 360 and 100% text. The size of the screen should not matter, but that was not tried. The F-211 test leaves out Shift+Tab for this sheet because of it. See "Next".
  - For a critic: from 768 px wide, "Which day?" opens with the focus on the previous-month arrow, which is out of sight on a low screen, because Radix focuses the first control. It was so before. Focusing the picked day would solve it.
  - Not covered: the sheets for saving a food, a new recipe, an ingredient and editing a food have no test of their own here (they use the same drawer), nor do the later steps of the add sheet, confirmations, themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (214 and 110, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI on 51b1d1f (the first with F-211), read on 2026-12-24: `checks` and `measure` green; `test:e2e` was still running when this was written, so its result has to be read again.

- F-202 again, the outline after the last "Show more", J7 of critic round B-2 (2026-12-24): the row that gets the focus now shows its whole outline (test a6f0e33, fix 0e595f1).
  - On a lift's page the row draws its ring inside its edge with round corners, like the rows of every other list (`exercise-screen.tsx`). A new list whose rows hold no link needs the same classes on its `li`.
  - Recipes had a second fault, which the critic did not name: the focused row lay partly behind the bottom navigation. `ShowMore` compared the row with the window's edge only. It now asks what is on top at the row's lower edge.
  - The test floods a picture of the row from its middle and fails when the flood gets past the ring. So it sees round corners and things lying on top, which `isCut` does not.
  - Red proof added at the end of `docs/fix/red/F-202.txt`: Recipes and a lift's page failed in all three themes. Foods, Progress and Train passed before too, so they are only guards. `measure` does not count this; the tests are the proof.
  - Pictures `*-outline-*.png` in `docs/fix/shots/F-202/`; two before and two after the fix were looked at. The 15 pictures `<view>-<theme>.png` in `after/` come from the F-032 test and do not belong to this row: the picture run had no `-g`, and moving them away was denied.
  - For a critic: nothing in the app keeps a focused control clear of the bottom navigation in general (there is no `scroll-padding` on the page). Whether Tab alone can leave one behind it was not tried.
  - Not covered: widths other than phone, 200% text, a real phone and Safari.
  - Browser suite green in its two parts (214 and 115, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 51b1d1f, read again (2026-12-24): fully green, `ci` included. On 623942d (the first with J7) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-212, Shift+Tab in sheets (2026-12-24): Shift+Tab now goes around every sheet, from the moment it opens (test 80622a9, fix ef9b6ca).
  - Two faults with one cause: Radix takes Shift+Tab round to the last control only when it recognises the first one. In the entry sheet the first one is the group of meals, not the button in it that has the focus, at any width. And on a phone a sheet holds the focus itself when it opens, so Shift+Tab was stuck there in the entry sheet and in "Which day?". The second fault is new; the last run had seen only the first.
  - `goRoundBackwards` in `src/components/ui/drawer.tsx` covers every sheet, on phones and from 768 px. `ToggleGroup` did not change. Pages with a `ToggleGroup` (Profile, Progress) hold no focus back, so they should not have this fault; that was read from the code, not tested.
  - The new test opens eight overlays at 390 and 1280 px and asks that Shift+Tab reaches every control Tab reaches. A new recipe is left out, because it has one control until it has a name. The F-211 test now presses Shift+Tab in the entry sheet too.
  - Red proof in `docs/fix/red/F-212.txt`: three of the 16 tests failed, and F-211 for the entry sheet. The other 13 passed before too, so they are only guards. `measure` does not count A11Y-02; the tests are the proof. In `docs/fix/shots/F-212/`, the entry sheet at phone width was looked at before and after: no control had the focus before, now Delete has it.
  - Not covered: the sheet for editing a food, the later steps of the sheets, themes other than the system's, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (230 and 115, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint passes, coverage and guard pass.

- Answers from Kristian (2026-12-24): the answers under questions 14 and 15, and question 16, were added to this file by someone else while this run was working. The run did not write them and committed them unchanged. F-025 is `wontfix` as the answer asks. The notes this run got named only gates 0 and A as approved, so check the runner notes for C before relying on question 16.

- CI on 623942d, read again (2026-12-24): fully green, `ci` included. On f7d15e3 (the first with F-212) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-213, the sheet for editing a food (2026-12-24): with large text on a phone on its side, its fields can now be reached and seen (test cc8fd79, fix 1bdb6e8). The calculation in the F-208 entry was right: at 200% text no field ever showed in full, at any of the three sizes, and at 740 × 360 Delete food was cut too.
  - The whole sheet is now one scrolling box. The two buttons are pinned to its end, and on a screen less than 20rem high they scroll with the rest. In the pictures at 390 × 844 nothing changed.
  - The rule is two utilities in `src/app/globals.css`, `sheet-actions` and `sheet-scroll`. The sheet is as tall as its content, so the container query of F-208 cannot be used. A sheet of that kind with two pinned buttons can use both; `sheet-scroll` holds room for about 8rem of buttons.
  - The tests open a counted and a scanned food at 667 × 375, 740 × 360 and 844 × 390 with 200% text, 844 × 390 with 150% and 740 × 360 with 100%. They look for controls that never show in full and press Tab and Shift+Tab through the sheet. A third test asks that Save changes stays in view on an upright phone.
  - Red proof in `docs/fix/red/F-213.txt`: two of the three tests failed. The upright one passed before too, so it is only a guard. `measure` does not open this sheet; the tests are the proof. Pictures in `docs/fix/shots/F-213/`; two before and four after the fix were looked at.
  - For a critic: on a short screen the sheet opens without its buttons in view, and only the cut text hints that more follows. At 740 × 360 with 100% text the buttons stay pinned and leave about 140 px for the fields.
  - Not covered: the confirmation after Delete food, dragging the sheet with a finger, the keyboard of a real phone, themes other than the system's, and Safari.
  - Browser suite green in its two parts (233 and 115, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- The runner notes of this run name gates 0, A and C as approved, which agrees with question 16.

- CI on f7d15e3, read again (2026-12-24), and on bebe082 (the first with F-213): both fully green, `ci` included.

- Critic round 3 for phase B (2026-12-24): written to `docs/fix/critic/B-3.md`. Nothing was fixed.
  - The red proofs are real: with `src/` from d657cfa, 31 of the 56 tests of F-207 to F-213 and of the outline in F-202 failed, and at least one for each row. The other 25 are guards. No test was weakened.
  - Seven missed problems, K1 to K7. K1: without a connection, the two catalog searches crash the screen. K2: changing the amount of an ingredient loses the keyboard focus. K3: Add set is cut off at large text. K4: Create in the New recipe sheet cannot be reached with large text on a phone on its side, which round 2 had wrongly called good. K5: confirmations are taller than a small phone at large text. K6: the sheet for editing a food opens without a field in view on a phone on its side. K7: Protein and Carbs overlap on Food at large text.
  - Because problems were found, the fourth and last round follows after the grader.
  - For scratch tests: `page.route` with `abort()` on POST requests stands in for a lost connection. One search of Health Canada's catalog for "chicken" went out over the internet, through the app itself.
  - No app code changed, so the normal browser suite and `measure` were not run. `npm test` 252 pass, `check:ui` clean, lint 0 errors and the same 27 warnings, coverage passes. The test users were seeded again at the end, and the scratch spec is empty.

- F-214, the catalog searches without a connection, K1 of critic round B-3 (2026-12-24): the sheet stays open, the typed search stays, and "No connection. Try again." shows under the button (test bccf9d8, fix 2668bac).
  - Cause: `reach` left out `status` and `message`, which only the two searches read. It now sends all the fields, like `post`. The other callers of `reach` read `error` or `source`, which it already sent.
  - A failed search used to replace its button with the message, so the only way to try again was to type something else. The button now stays, keeps the focus and works again. This is so for every error of these searches, such as too many requests, but only the lost connection is tested.
  - The message is an alert for screen readers (`SearchError` in `food-picker.tsx`). It was not tried with one.
  - Red proof in `docs/fix/red/F-214.txt`: all six tests failed, each because the sheet was gone. `measure` does not count RES-01; the tests are the proof. In `docs/fix/shots/F-214/`, one picture before and two after the fix were looked at.
  - The search field takes the focus 120 ms after a sheet opens. A test that presses something sooner loses its focus, so wait for the field first, as `e2e/offline.spec.ts` does.
  - Two uses of `px-5` fell away, so the allowlist `docs/fix/off-scale.json` shrank from 18 to 16 for that file.
  - Not covered: choosing a search result without a connection (it shows a pop-up message; by reading only), a connection lost halfway through an answer, large text, themes other than the system's, a real phone and Safari. F-172 checks the other pages and sheets.
  - Browser suite green in its two parts (239 and 115, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 2bbe3bc (critic round 3, no app change), read on 2026-12-24: `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.
  - Read again in the next run: fully green, `ci` included. On 3179462 (the first with F-214) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-215, the amount of an ingredient and the food search, K2 of critic round B-3 (2026-12-24): none of the three loses the keyboard focus any more (test 8045a07, fix a83967d).
  - The amount (`recipe-editor.tsx`): the field and the button beside it stay on while an amount is saved, so Tab reaches the button. Enter saves and keeps the focus. A second amount can now be typed before the first is answered; the last one counts. After a failed save the field shows the stored amount again, unless something newer was typed. Removing an ingredient still switches the row off.
  - Enter in the food search (`food-picker.tsx`) moves the focus to the list of results, so the field lets go of the phone's keyboard as before. The next Tab reaches the first result, and no longer Scan. The list shows a ring while it has the focus.
  - A catalog search that is answered gives the focus to its first result, or to the line that says nothing was found, through `useAnswerFocus` in `src/lib/return-focus.ts`. It does so only if the focus was lost with the button.
  - Red proof in `docs/fix/red/F-215.txt`: all nine tests failed; the messages of five were cut off in the output. `measure` does not count A11Y-02; the tests are the proof. In `docs/fix/shots/F-215/`, five pictures after the fix and one before were looked at.
  - The tests fake a catalog's results without the internet: they send the search on with one letter, which the server answers with an empty list by itself, and put made-up foods in that answer. See `e2e/pressed.spec.ts`.
  - For a critic: Enter in the amount used to put the phone's keyboard away, and the focus now stays in the field, so the keyboard probably stays up until the next tap. Check it on a real phone at Gate C. The dividers between the rows cross the ring around the list.
  - Not covered: a save that fails while a newer amount is on its way (by reading only), removing an ingredient while its amount is being saved, choosing a catalog result (its button switches off, so a failed choice probably loses the focus), widths other than phone, themes other than the system's, a screen reader and Safari.
  - One use of `px-5` fell away, so `docs/fix/off-scale.json` shrank from 16 to 15 for that file.
  - Browser suite green in its two parts (246 and 117, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 3179462, read again (2026-12-24): fully green, `ci` included. On 65720fd (the first with F-215) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-216, the buttons of the set form at large text, K3 of critic round B-3 (2026-12-24): Add set shows in full, and nothing in the form slides sideways (test a6abffa, fix f7a76ac).
  - Cancel and the main button now stand below each other at full width when the form is narrower than 16rem, which large text causes. At 100% text nothing changes at 390 and 360 px. The change is in `src/components/train-screen.tsx` only.
  - The form for changing a set had the same fault, which the critic did not name: at 200% text it pushed the whole set table sideways, by 18 px at 390 px and 45 at 360. It is fixed by the same change.
  - The limit of 16rem also stacks the buttons at 150% text on 390 px, where they still fitted side by side.
  - The test covers both forms at 390 and 360 px with 100, 150 and 200% text, and at 412 px with 200%. Red proof in `docs/fix/red/F-216.txt`: both tests failed. The sizes that passed before are only guards.
  - Counts: A11Y-06 on `setform` fell from 1 to 0. None up. F-042 (phase C) no longer names this fault in its title; its small targets stay open.
  - Pictures in `docs/fix/shots/F-216/`; two before and four after the fix were looked at.
  - Not covered: widths under 360 px, phones on their side, text sizes other than those three, themes other than the system's, a real phone and Safari. For a critic: in the form for changing a set at 200% and 360 px, the delete button stands alone on its own row.
  - Browser suite green in its two parts (248 and 117, sign-in counted in both), run on the final code. `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 65720fd, read again (2026-12-24): fully green, `ci` included. On 0133bd9 (the first with F-216) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-217, Create in the New recipe sheet, K4 of critic round B-3 (2026-12-24): with large text on a phone on its side the sheet now scrolls, so Create can be reached (test f343216, fix 57503ad).
  - `FittedBody` in `src/components/ui/drawer.tsx` puts one scrolling box around the content of every sheet that is as tall as its content, on phones and from 768 px. A new sheet of that kind gets it by itself. The weigh-in sheet's own box was the same thing and is gone.
  - "Which day?", the entry sheet and the sheet for editing a food keep a box of their own, which shrinks first. Four new tests check that New recipe, "Which day?", the entry sheet and the weigh-in sheet never have one scrolling box inside another. The sheet for editing a food is not in that list; its F-213 tests still pass.
  - Red proof in `docs/fix/red/F-217.txt`: one of the five tests failed, at all four sizes on its side. The upright size and the four tests about boxes passed before too, so they are only guards. `measure` does not open sheets on a phone on its side; the test is the proof.
  - Pictures in `docs/fix/shots/F-217/`; one before and three after the fix were looked at.
  - For a critic: at 740 × 360 and 200% text the sheet opens with Create fully out of sight, and nothing hints that more follows. Enter in the field and Tab both work.
  - Not covered: swiping this sheet with a finger, the keyboard of a real phone, the new box from 768 px wide with large text, themes other than the system's, and Safari.
  - Browser suite green in its two parts (253 and 117, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 0133bd9 (F-216) and b83247c (F-217), read on 2026-12-24: both fully green, `ci` included.

- F-218, confirmations taller than a small phone, K5 of critic round B-3 (2026-12-24): every confirmation is now at most as high as the screen and scrolls when its question needs more (test 9eaaee3, fix 13016fa).
  - The change is in `AlertDialogContent`, which all confirmations use. The limit is the full screen height (`max-h-dvh`). With the suggested margin of 2rem, 64 px at 200% text, questions that used to fit opened with their buttons out of sight, for example Delete recipe at 740 × 360.
  - Radix takes Tab from the last button round to the first without scrolling to it, so Cancel could have the focus out of sight. `showFocused`, made for the sheets in F-211, does this scrolling. It moved from `drawer.tsx` to `src/lib/show-focused.ts` for both, and now also works when the overlay itself is the box that scrolls. The F-211 tests still pass.
  - The test opens four confirmations (Delete food, recipe, session and account) at five sizes with 200% text and at 390 × 844 with 100%. It checks that the question starts in view, that a finger brings every line and both buttons into view, and that Tab and Shift+Tab reach only buttons that show. The red button is never pressed, and requests that would change data are blocked.
  - Red proof in `docs/fix/red/F-218.txt`: Delete food and Delete recipe failed. Delete session and Delete my account passed before too, so they are only guards. `measure` opens Delete recipe only at 390 px, where it fits; the test is the proof.
  - Pictures in `docs/fix/shots/F-218/`; one before and three after the final fix were looked at.
  - For a critic: at 320 × 568 and 200% text, Delete food opens with its text in full and both buttons just below the edge. Nothing hints at them, and Cancel has the focus out of sight until Tab is pressed.
  - Not covered: removing an ingredient, an exercise, a set or an entry (the same component), other text sizes, themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (257 and 117, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI on f9acd47 (F-218), read on 2026-12-24: fully green, `ci` included.

- F-219, the sheet for editing a food on a phone on its side, K6 of critic round B-3 (2026-12-24): it now opens with the field Name in full view (test 3084768, fix 090a6b7).
  - On a screen at most 450 px high, `sheet-actions` and `sheet-scroll` in `src/app/globals.css` no longer pin the two buttons. They come after the last field instead. The rule of 20rem for large text stays beside it.
  - The suggested higher limit in rem could not work: 932 × 430 failed too, for a scanned food, and any limit in rem above 430 px also unpins the buttons on an upright phone of 844 px at 200% text, which the F-213 test forbids. So the new limit is in px.
  - The test opens a counted and a scanned food at 667 × 375, 740 × 360, 844 × 390 and 932 × 430 with 100% text. It also checks that every control can still be scrolled into full view.
  - Red proof in `docs/fix/red/F-219.txt`: both tests failed. The counted food at 932 × 430 passed before too, so that size is only a guard for it. `measure` does not open this sheet; the tests are the proof. Pictures in `docs/fix/shots/F-219/`; one before and two after the fix were looked at.
  - For a critic: on such a screen Save changes is out of sight until the sheet is scrolled to its end. At 740 × 360 the next field is cut by the edge, which hints that more follows; at 932 × 430 nothing is cut.
  - Not covered: large text at the first view (F-213 checks only that everything can be reached), the keyboard of a real phone, themes other than the system's, and Safari.
  - Browser suite green in its two parts (259 and 117, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 66d3af2 (the first with F-219), read on 2026-12-24: **red, but no test failed.** `checks` and `measure` are green. `test:e2e` stopped before any browser test, because the local database could not start: "failed to bind host port 0.0.0.0:54322/tcp: address already in use". So F-219 has not been seen green on GitHub yet; the next CI run has to show it. This happened once. If it comes back, look for what holds the port on GitHub's machine; it was not looked into.

- F-220, the three macros on Food at large text, K7 of critic round B-3 (2026-12-24): Protein, Carbs and Fat now stand below each other when their card has less than 16rem of room, so the headings no longer run into each other (test b219f97, fix 7472058). That was the last one for the grader of round 3.
  - The change is in `src/components/log-screen.tsx` only, done like the fields in `recipe-editor.tsx`. At 100% text the three stay side by side at 412, 390 and 360 px.
  - The test found a second fault the critic did not name: at 150% and 200% text, figures such as "111 / 230 g" broke over two lines. The same change solves it. It is also why the three stack at 150% already, where the headings alone still fitted.
  - Difference from the critic: at 412 px and 200% the headings did not overlap here, only the figures broke.
  - F-074 stays open: it is about the tool buttons above, a separate cause.
  - Red proof in `docs/fix/red/F-220.txt`; the screen cut the middle of that output. Counts: A11Y-06 on `log` fell from 6 to 5, none up. The other five are the tool buttons (F-074).
  - Pictures in `docs/fix/shots/F-220/`; one before and three after the fix were looked at.
  - For a critic: the card is taller at large text. At 320 px and 100% text the three should stack too, by calculation (254 px of room, where 256 are needed); that width was not tested.
  - Not covered: calm mode, a finished day with "over" or "short" under the figures, the loading screen's height at large text, other themes than the system's, a real phone and Safari.
  - Browser suite green in its two parts (260 and 117, sign-in counted in both), run on the final code. `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- Critic round 4 for phase B, the last one (2026-12-24): `docs/fix/critic/B-4.md`. The red proofs of F-214 to F-220 are real (23 of 29 tests failed on the old code, the other six are guards), and no test was weakened. Six missed problems, M1 to M6.
  - The worst is M1: turning a phone on its side while a sheet is open wipes what was typed in five of the seven sheets tried, on phones at least 768 px wide that way.
  - Nothing in `src/` or in a committed test changed, so the browser suite, `measure`, unit tests and lint were not run again. Types, coverage and guard pass. The test users were seeded again at the end, and the scratch spec `e2e/zz-critic.spec.ts` is empty.

- CI on 3a4ba52 (the first with F-220), read on 2026-12-24: `checks` and `measure` are green. `test:e2e` was still running when this was written, so it has to be read again. It is also the first run that can show F-219 green on GitHub.
  - Read again in the next run: fully green, `ci` included, so F-219 and F-220 are green on GitHub. On 813ebde (critic round 4, no app change) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-221, turning the phone with a sheet open, M1 of critic round B-4 (2026-12-24): nothing typed in a sheet is lost any more (test daa99e1, fix e6763bb).
  - The change is in `Drawer` in `src/components/ui/drawer.tsx`, for every sheet. It chooses between sheet and modal when it opens and keeps that choice until the next opening. It is also kept while closing, so that the sheet still slides away.
  - The test types in the seven places the critic named, opened upright and opened on its side, turns the phone and turns it back. The text and the keyboard focus stay each time.
  - Red proof in `docs/fix/red/F-221.txt`: five of the nine tests failed, the same five sheets as the critic found. New recipe, the weigh-in and the two tests below are only guards.
  - The F-204 test at 844 × 390 opens its sheet upright, so it now measures the sheet and no longer the modal. A new test opens the lists of Create an exercise in the modal, at 200% text. A second one checks that a sheet opened after a turn gets the shape for that side.
  - `measure` does not turn the phone; the tests are the proof. Pictures in `docs/fix/shots/F-221/`; one before and four after the fix were looked at.
  - Seen in a picture: in Describe, opened upright with the focus in Calories, that field is below the edge after turning. It keeps its text and the focus.
  - Not covered: turning a real phone with its keyboard up (add it to the phone checklist for Gate C), a photo or an estimate in Describe, a label that has been read, large text while turning, themes other than the system's, and Safari. By reading: two sheets round their bottom corners from 768 px wide, which a phone's sheet that was turned now gets too.
  - Browser suite green in its two parts (261 and 125, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 813ebde is fully green, `ci` included. On f1222f7 (the first with F-221) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-222, days that could not be loaded, M2 of critic round B-4 (2026-12-24): Food, its month, Progress and Train now say "Couldn't load this day" or "this month" with a Try again button, and no longer call such days empty (test bd0ab16, fix c4a5fb8).
  - One shared change: `useStretch` in `src/lib/stretch.ts` loads older days for all four screens and keeps a failure, and `src/components/not-loaded.tsx` is the message. While days are still loading, it says "Loading this day". Food hides the ring, the macros and the meals of such a day, because adding food there would look like the day's first entry.
  - On Progress the chart says "Couldn't load older weigh-ins" under itself when the chosen window needs them. If every weigh-in is older than the first six months and did not load, the page says so instead of "No weigh-ins yet"; that case is by reading, not tested.
  - **A second fault, found by reading:** the month screen of Food asked for older months in a form the server refuses, so months more than six back never loaded, even with a connection. Fixed in the same commit, because Try again could not work without it. The logmonth test covers it.
  - After Try again works, the focus goes to what is nearest to the button. An entry or weigh-in already on screen is not added twice when its day loads.
  - Red proof in `docs/fix/red/F-222.txt`: all five tests failed; the screen cut the middle of that output. Pictures in `docs/fix/shots/F-222/`; one before and six after the fix were looked at.
  - `measure` does not cut the connection; the tests are the proof.
  - Not covered: large text, a phone on its side, themes other than the system's, a wide screen, a screen reader, a real phone and Safari. Also left as they were: on the oldest month that did load, the few days of the month before it look empty; and on Progress a day of a month that did not load can still be tapped, which opens it as a new weigh-in and would replace one that is already stored.
  - Browser suite green in its two parts (265 and 126, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: f1222f7 (F-221) is fully green, `ci` included. On 968cedf (the first with F-222) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-223, the names of estimated items, M3 of critic round B-4 (2026-12-24): in Describe, the name of an estimated item now wraps beside its grams field and is always shown whole. At 200% text the field moves below the name (test 2925598, fix 52af184).
  - The change is in `src/components/add-sheet.tsx` only, done like the ingredients in `recipe-editor.tsx`: a width in rem decides when the field moves down.
  - The test makes up the estimator's answer with four items: a short name, 28 letters, 53 letters, and one without a weight ("as served"). It checks 390, 360 and 320 px at 100% and 200% text, and 390 px at 130%: nothing covers anything else, nothing is cut, and all text stays in its row.
  - Red proof in `docs/fix/red/F-223.txt`: the test failed at all seven sizes. With 53 letters the overlap was there at 390 px and normal text too, as the critic had calculated. `measure` does not open this step with an estimate; the test is the proof.
  - Pictures in `docs/fix/shots/F-223/`; one before and four after the fix were looked at.
  - Seen in the pictures, and left to its own row: the grams field is 32 px high (F-198, phase C).
  - Not covered: one very long word (the code breaks it, by reading), a phone on its side, a wide screen, themes other than the system's, a real estimate, a real phone and Safari.
  - Browser suite green in its two parts (266 and 126, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 968cedf (F-222) is fully green, `ci` included. On a24e943 (the first with F-223) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-224, steps in a sheet that take away the pressed button, M4 of critic round B-4 (2026-12-24): the keyboard focus now goes on to what replaces the button in all four cases (test 2b92450, fix 252fb94).
  - A label that has been read: to Name. This happens only when the button was reached with the keyboard. After a tap the focus stays on the sheet as before, because a field with the focus would bring up the phone's keyboard over the numbers to check. A label without a name still puts the cursor in Name either way, as it did.
  - Remove for a photo in Describe: to Upload beside it.
  - Look up and Try again for a barcode: to the line "Looking up that barcode" while it runs, and to Try again when it fails.
  - New helper `changeAndGoTo` in `src/lib/return-focus.ts`, for a change that arrives later and brings a field. `useAnswerFocus` there now also takes a button.
  - Red proof in `docs/fix/red/F-224.txt`: three of the four tests failed. The fourth, that a tap leaves the keyboard down, is only a guard. `measure` does not open these steps; the tests are the proof.
  - Pictures in `docs/fix/shots/F-224/`; one before and all four after the fix were looked at.
  - Not covered: a barcode that no database has or that is found (the step changes then), a label that could not be read (by reading, its buttons stay), a label read in the recipe's sheet and on My foods (the same component), a screen reader, a real phone and Safari.
  - Browser suite green in its two parts (270 and 126, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: a24e943 (F-223) is fully green, `ci` included. On 09bde75 (the first with F-224) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-225, a catalog result that cannot be added, M5 of critic round B-4 (2026-12-24): the pressed result keeps the keyboard focus while it is being added and after it has failed, so Enter tries again (test 0322afb, fix e7d85a7).
  - The code that lets `Button` keep its focus while it is off (F-207) moved to `src/lib/held.ts`: `useHeld` for the behaviour and `HELD` for the look. `Button` uses it unchanged.
  - The results of both catalogs and of the food search are now one component, `PickRow` in `src/components/food-picker.tsx`. So the search rows keep their focus too, until the next step hides them; `useStepFocus` then moves it on.
  - A second Enter while the first request runs sends nothing; the test counts the requests.
  - In `e2e/pressed.spec.ts` the made-up catalog answers of the F-215 tests moved into a helper, `searchCatalog`. Their checks are the same.
  - The allowlist of the design-scale lint shrank: `px-5` in `food-picker.tsx` from 15 to 13, 87 older uses in all.
  - Red proof in `docs/fix/red/F-225.txt`: both tests failed. `measure` does not open these results; the tests are the proof.
  - Pictures in `docs/fix/shots/F-225/`; one before and two after the fix were looked at.
  - Not covered: a product without nutrition (the same path, by reading), the recipe's sheet and My foods (the same component), a result that is added successfully, a screen reader, a real phone and Safari. The exercise picker's rows still switch off, but their sheet closes at once.
  - Browser suite green in its two parts (272 and 126, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 09bde75 (F-224) is fully green, `ci` included. On 7acebd2 (the first with F-225) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-226, "Vitamins and minerals" after a label has been read, M6 of critic round B-4 (2026-12-24): the button wraps onto two lines at 200% text on 360 and 320 px, and the step no longer slides sideways (test 43d283b, fix a0ce2f7).
  - The change is in `LabelStep` in `src/components/food-picker.tsx` only. At 100% text the button is still 28 px high (F-198, phase C, makes it larger).
  - The made-up label answer and photo of the F-224 tests moved from `e2e/pressed.spec.ts` to `e2e/label.ts`, so both specs use them. No check changed.
  - Red proof in `docs/fix/red/F-226.txt`: the step slid by 57 px at 320 px, as the critic measured, and by 17 px at 360 px, which the critic had not named.
  - The test runs without the zoom of a phone. With it, the Food page behind the sheet is wider than the phone at 200% text (F-074, phase D), the phone zooms out, and that hides the fault. Without it, Chrome's scrollbar takes 15 px, so the sheet is 305 px wide where the test says 320.
  - F-077 stays in phase D: its buttons are other ones and need their own change.
  - Pictures in `docs/fix/shots/F-226/`; one before and three after the fix were looked at. Also seen there, and left as they were: at 200% text on the narrowest sheet, "150" in Sodium is cut at its edge and the sheet's title reaches the right side, with its arrow out of sight.
  - `measure` does not open this step; the test is the proof. Not covered: the fields behind the button at large text, themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (273 and 126, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 7acebd2 (F-225) and 7406105 (F-226) are both fully green, `ci` included.

- F-033, offline notice (2026-12-24): "You're offline. Changes won't save." now shows on every screen, in every sheet and in every confirmation while the browser has no connection (test 5fbb09c, fix 6fd5398).
  - One component, `src/components/offline-notice.tsx`, used in the app's layout, `drawer.tsx` and `alert-dialog.tsx`. On a page it is a bar at the top that stays while scrolling. Sheets draw their own, because they blur the page behind and hide it from screen readers. Nothing is covered: the content moves down.
  - The `role="status"` element is always there and empty while online, because a screen reader announces only what changes inside a region it knows. `getByRole("status")` therefore now also finds that empty element.
  - Pop-up messages sit lower while offline (`sonner.tsx`), so that they do not cover the bar.
  - Decision: the controls stay on. The rule asks that the user knows that actions will not save, and the notice says so. Switching them off would also stop what works offline, such as searching the saved foods and typing a set. A critic round may judge this.
  - The notice trusts `navigator.onLine`: a phone on a network without internet counts as connected and sees no notice. The messages of F-214 and F-222 still cover failed requests there.
  - Next has an experimental `useOffline` option that notices this too, but it also holds back saves until the connection returns. That would make "Changes won't save" untrue and change F-214, so it was not used.
  - Red proof in `docs/fix/red/F-033.txt`: all 25 tests failed. `measure` does not count RES-01 or USA-01, so "23 → 0" rests on the tests and the pictures in `docs/fix/shots/F-033/`; eight of the "after" pictures were looked at. The contact address is in none of the four privacy and terms pictures; all four were looked at.
  - Seen in a picture: at 200% text on 320 px the notice in the add sheet takes five lines. It scrolls away with the sheet's content only when the sheet is short.
  - Not covered: sign-in, wide screens, themes other than the system's, a screen reader, a real phone and Safari. Searching the shadcn registry is not allowed for runs; `Alert`, already here, is used.
  - Browser suite green in its two parts (298 and 126, sign-in counted in both). `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: d52ebb1 (F-033) is fully green, `ci` included.

- F-034, opening a page offline (2026-12-24): a page opened without a connection now says "Couldn't load this page", with a Try again button, in the app's colours and at the same address. It also loads by itself when the browser says the connection is back (test e238866, fix 45349cd).
  - The run before this one reached its usage limit and left the work uncommitted: `src/app/layout.tsx`, `src/proxy.ts`, the three new files below, `measure.mjs`, the spec and the pictures. This run read all of it, kept it unchanged, made the red proof and ran every check.
  - `src/app/sw.js/route.ts` is a small service worker, made at build. It carries the page from `src/lib/offline-page.ts` inside itself and caches nothing. It answers only when opening a page (a GET navigation) fails; saves and data requests are not touched. `src/components/offline-worker.tsx` registers it, in production builds only.
  - The page asks for no other file. Its colours are read from `globals.css` at build, and the build fails if a palette is not found.
  - `src/proxy.ts` lets `/sw.js` through without a login.
  - `measure.mjs` now blocks service workers, because their requests can get past its block on writes.
  - Red proof in `docs/fix/red/F-034.txt`: all 13 tests failed on the old code. `measure` does not count INT-05 or RES-02, so "3 → 0" rests on the tests and the pictures in `docs/fix/shots/F-034/`; one before and five after the fix were looked at.
  - The page also shows when the phone has a connection but the app cannot be reached. A first visit that is itself offline still gets the browser's page, because the worker is not installed yet.
  - Not covered: the Vercel preview, the installed app, a phone on its side, a wide screen, a screen reader, a real phone and Safari.
  - Browser suite green in its two parts (311 and 126, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: on 1bd7980 (the first with F-034) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-035, a half-typed set (2026-12-24): what is typed in the set form is now kept in the browser, so it comes back, with its form open, after a reload, a closed tab or leaving the workout (test 2eb011e, fix a3d0a45).
  - The new `src/lib/set-draft.ts` keeps one draft per workout in `localStorage`. Where the browser refuses storage it is kept in memory, until the page is closed.
  - A draft remembers what the server held when it was typed. If the set was changed, or a set was added elsewhere since, the draft is dropped, so it cannot be saved over the new values.
  - It is cleared when the set is saved or deleted, by Cancel, when the session is finished, left with Done or deleted, and at sign-out or deleting the account.
  - A save that failed uses the same draft, so its numbers survive a reload too. `SlotSection` no longer has its own `unsaved`.
  - `useReturnFocusInline` in `src/lib/return-focus.ts` now takes the id of the button that opens the form, because nobody pressed it when the form reopens by itself. After Cancel the focus goes to that button.
  - Changed behaviour: leaving a form without Cancel, for example by opening another one, keeps what was typed until something is typed in the other form.
  - Red proof in `docs/fix/red/F-035.txt`: six of the seven tests failed; the seventh, blocked storage, is a guard. That run came before one correction to the warm-up check, which the file explains. The final tests were not run on the old code.
  - `measure` does not count GYM-06 or RES-04, so "2 → 0" rests on the tests and the pictures in `docs/fix/shots/F-035/`; both "after" pictures and one "before" were looked at.
  - Not covered: switching between lb and kg with a draft (the load is converted, by reading), clearing at account deletion and with Done, two tabs on one workout (the last one typed in wins), a phone that really closes the app, a screen reader and Safari. If a set was just sent when the page reloads, and the server stores it after the page was read, the form can come back for a set that is already stored.
  - Browser suite green in its two parts (317 and 127, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 252 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI, read on 2026-12-24: 1bd7980 is fully green. On 79904c7 (the last commit of F-035) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-036 and F-037, errors beside fields (2026-12-24): a field now says below itself what is wrong with it, and stays marked until it is repaired (test 9aa892c, fix 3d35577). The two rows went together because they share one cause: no field checked what was typed.
  - `src/lib/faults.ts` holds the limits and the messages. `validateEntry` and `saveGoals` in `src/app/actions.ts` use the same limits, which did not change; the server's messages did, to match the fields.
  - `src/components/checked-input.tsx` holds `CheckedInput` (the registry's Input with its message) and `useChecked` for fields that are laid out differently. A wrong value is named while typing, because the button goes off at that moment too. A blank field is named only after it was changed and left, or after Enter.
  - Used in: the amount of an entry, a food and an ingredient, a described food, a label that was read, a food that is corrected, a recipe, a new recipe, a new exercise, the weigh-in and the goals. The set form had this since F-019; its tests in `e2e/set-form.spec.ts` cover the workout part of the row.
  - Changed behaviour: a wrong amount of an ingredient stays on screen, and is not saved, instead of jumping back. What the estimator answers when it has no numbers is shown under its button instead of in a pop-up. A day in the future is refused in the entry detail before anything is sent. "Vitamins and minerals" stays open while something in it is wrong.
  - Goals: a wrong goal no longer moves the other goals. Turning Strict mode off puts wrong goals back to the saved ones, because hidden fields could not be repaired. In kg the limits of the goal weight are rounded inwards.
  - Failed saves and lost connections are still pop-ups, on purpose: they are not about one field.
  - `InputGroup` no longer draws a red ring when its field is wrong, only the red border, as `Input` does.
  - Red proof for both rows in `docs/fix/red/F-036.txt`: all 16 browser tests failed, and so did the unit tests. Two browser tests were corrected afterwards, which the file explains; the final versions were not run on the old code.
  - `measure` does not count FRM-04, FRM-05 or USA-09, so "14 → 0" and "1 → 0" rest on the tests and the pictures in `docs/fix/shots/F-036/`. About ten "after" pictures were looked at. One, at 200% text, shows Upload in Describe running off the screen; it did before too, and is F-077.
  - Not covered: the goal weight in kg and a new exercise without a name (by reading only), a sheet with a message above a real keyboard, a screen reader, a real phone and Safari.
  - Seen, and left to F-171: `updateEntryQty` has no upper limit on the server, stored foods have no upper limits, `saveLabelFood` does not check its numbers, and `addEntry` takes an amount from 0.001 to 100,000 while the field only asks for more than 0.
  - Browser suite green in its two parts (333 and 127, sign-in counted in both), run on the final code. `measure` gave "baseline: ok, 0 lower". `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 79904c7 (F-035) is fully green, `ci` included. On 88a203d (F-036 and F-037) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-038, search fields and Close in the add sheet (2026-12-24): both are 44 px targets now (test f360b60, fix 0a73aaf).
  - `InputGroupInput` in `src/components/ui/input-group.tsx` is as tall as its group with the borders, so all five search fields were repaired in one place. They look the same as before.
  - The weigh-in field was 48 px tall inside a border of 32 px, so it answered to taps outside of what is drawn. Its border is 48 px now, which makes that sheet 16 px taller.
  - Close is the `icon-xl` button. Its cross sits 2 px further to the right than before, because the margin that would keep it in place is not on the spacing scale. The header is as tall as before.
  - The grams field of an estimate is still 32 px tall; it belongs to F-198. Giving its group a height is enough now.
  - Red proof in `docs/fix/red/F-038.txt`: all seven tests failed. One was corrected afterwards and failed again on the old button. What failed are the sizes, not the taps: Chrome moves a tap that just misses to the nearest control.
  - Pictures in `docs/fix/shots/F-038/`: two before and three after the fix were looked at (weigh-in, Close, Foods).
  - Not covered: the new header at 200% text by eye (the A11Y-06 count did not change), themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (340 and 127, sign-in counted in both), run on the final code. `measure --save` lowered INT-01 on foods, addsheet, foodsave, addingredient and exercisepicker to 0, and no count rose. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 88a203d (F-036 and F-037) and 60f5ca1 (F-038) are fully green, `ci` included.

- F-039, calendar days (2026-12-24): a filled day on Train and Progress is a 44 px target now (test 892ed8a, fix 56c4309).
  - The cause: only filled days were 40 px. Their cell has a clear border of 2 px that keeps the marks apart (`DAY_MARK` in `src/lib/ui.ts`), and the button filled only the room inside it. The button now reaches over the border. Days without a fill were 44 px already.
  - The offset is a fixed 2 px, because the border does not grow with the text. A first version in rem slid off its cell at 200% text; `measure` showed it as a higher A11Y-06, nothing was saved, and the test now checks 200% text too.
  - INT-02 (8 px apart) has no count in `measure`. It is taken as met by the review's own rule, which passes neighbours of a full 44 px. The days still touch each other.
  - At 320 px a day is still 40 px wide, because seven of 44 do not fit.
  - Red proof in `docs/fix/red/F-039.txt`: both tests failed, in their final version.
  - Pictures in `docs/fix/shots/F-039/`: on Progress at 390 px, before and after were compared at 100% (with the first version of the fix) and at 200% text, and look the same. The files without a text size in their name come from the first version; runs may not delete files.
  - Not covered: themes other than the system's in the pictures, the outline of a focused day by eye, a real phone and Safari.
  - Browser suite green in its two parts (342 and 127, sign-in counted in both), run on the final code. `measure --save` lowered INT-01 on progress from 31 to 12 and on train from 10 to 0, and no count rose. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: on 5f39505 (F-039) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-040, weigh-in rows and pinned lift links on Progress (2026-12-24): a weigh-in opens from anywhere on its row, and the links under the pinned lifts chart are 44 px (test 469c499, fix a77ac31).
  - The row in `src/components/progress-home.tsx` is now one button, as on Food. It keeps its name `Edit <date>`, so a screen reader still does not read the weight; that is F-141 (phase D).
  - Found on the way: at 200% text "Yesterday" ran into the weight beside it. It did before too, but `measure` counted it only once the row was a control. The weight now moves below a day that does not fit beside it, and the test checks it.
  - The links in `src/components/lift-chart.tsx` have a box of 44 px. The list keeps 8 px above it, because the chart's axis labels reach below the chart at 200% text. The names stand 8 px lower than before, and the card is 20 px taller, both by calculation.
  - A focused row has round corners, and a tap in the outermost corner misses it then. That is so for every row of this kind.
  - Red proof in `docs/fix/red/F-040.txt`: all four tests failed, in their final version. The checks for the focus after closing and for a short swipe are guards; on the old code no tap opened the sheet, so the first did not run there.
  - Pictures in `docs/fix/shots/F-040/`; two before and four after the fix were looked at. The colours of the two lifts can swap between runs, because the test data pins both at nearly the same moment (not looked into).
  - Not covered: a lift with too few sessions, themes other than the system's, a wide screen, a real phone and Safari.
  - Browser suite green in its two parts (346 and 127, sign-in counted in both), run on the final code. `measure --save` lowered INT-01 on progress from 12 to 0 and A11Y-06 on progress from 1 to 0, and no count rose. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
  - The first part of the suite ran with six workers this time and took 3.5 minutes, build included; the PC has 16 cores.

- CI, read on 2026-12-24: 5f39505 (F-039) is fully green, `ci` included. On 2e71421 (F-040) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-041, small targets on Profile (2026-12-24): the two switches, the rate slider, `lb` and `kg`, and Privacy and Terms all answer over at least 44 px (test 9def1cb, fix 2545457).
  - The switch looks the same; its invisible area is larger (`src/components/ui/switch.tsx`). The slider's box is 44 px high and takes a press anywhere, so its small handle was not enlarged. A larger handle would swallow the steps beside it, because a press on the handle changes nothing. For that reason the invisible area it had is gone; at 200% text it covered the next step.
  - Found on the way: at 200% text the switch for Adaptive expenditure was wholly off the screen. The badge now moves below the name when there is no room. The unit buttons also move below their label at that size. This is part of F-075, which stays open for the rest (A11Y-06 on goals is 3).
  - The measuring changed: `targets.mjs` now counts the invisible area around a control (its `::after`), and for a slider the box that takes the press. On the old code this gave the same counts as before (8 on Profile, "0 lower" everywhere), so the drop comes from the app. It has its own test. Limit: it does not notice when something cuts such an area off; the tests here look up what lies at each point instead.
  - Red proof in `docs/fix/red/F-041.txt`: all seven tests failed, in their final version; the one about the count was run separately on the old `targets.mjs`.
  - Seen on the way: `scrollIntoView` also moves a card sideways, which hides that something is off the screen. Check the right side before anything scrolls. A switch needs about 0.4 s to grow after the text size changes.
  - Pictures in `docs/fix/shots/F-041/`; two before and five after the fix were looked at. The unit buttons are 16 px higher than before, and Privacy and Terms have more room around them.
  - Not covered: 320 px, dragging the handle by touch, themes other than the system's in the pictures, a real phone and Safari.
  - Browser suite green in its two parts (353 and 127, sign-in counted in both), run on the final code. `measure --save` lowered INT-01 on goals from 8 to 0 and A11Y-06 on goals from 6 to 3, and no count rose. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 2e71421 (F-040) is fully green, `ci` included. On 07a324a (F-041) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-042, the set form's buttons and the exercise names in a workout (2026-12-24): Warm-up, Cancel, Add set, Save and Delete this set are 48 px tall, and an exercise's name answers over at least 48 px (test 8659516, fix 15417cc).
  - Why 48 and not 44: the review's rule GYM-03 asks for 48 px or more during a workout, and fails only what is under 44. The fields of this form were 48 already.
  - The name has an invisible area of 16 px above and below it, so the header of a card is as tall as before. That area also covers the line with the muscles, so pressing that line opens the lift too.
  - Red proof in `docs/fix/red/F-042.txt`: four of the six tests failed, in their final version. The two of the form at 200% text passed on the old code, because its buttons grow with the text; they are guards only. The kept output is cut off, so the messages of two failing tests are missing.
  - Pictures in `docs/fix/shots/F-042/`; two before and four after the fix were looked at. The add form is 8 px taller and the edit form 12, by calculation.
  - Left as it is: Cancel touches Add set and Save, because they are one `ButtonGroup`. GYM-03 asks for 8 px between targets, but fails only a delete that is closer than that, and this one is at least 8 px away (tested). Pressing Cancel by mistake does lose what was typed. No row names this; a critic round may want to judge it.
  - Also left: the button that opens the form, the pencils and Remove are 44 px. That passes the rule but is under the 48 it asks for.
  - Not covered: 320 and 360 px, themes other than the system's in the pictures, a real phone and Safari.
  - Browser suite green in its two parts (359 and 127, sign-in counted in both), run on the final code. `measure --save` lowered INT-01 on workout from 4 to 0 and on setform from 3 to 0, and no count rose. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- F-043, the buttons in confirmations and on the 404 page (2026-12-24): Cancel and the button that confirms are 44 px tall in every confirmation, and so is Go to Food (test 340b0f8, fix ff7c66e).
  - The change is in `src/components/ui/alert-dialog.tsx`, which every confirmation uses, and in `src/app/not-found.tsx`. A caller's own classes now go through the button, so they win over its height.
  - Red proof in `docs/fix/red/F-043.txt`: the three tests at 100% text failed. The three at 200% passed on the old code, because the buttons grow with the text; they are guards only. Part of the kept output about Cancel is missing.
  - Pictures in `docs/fix/shots/F-043/`; one before and three after the fix were looked at. The confirmation is 24 px taller on a phone.
  - Not covered: the two buttons side by side from 640 px, 320 px, themes other than the system's in the pictures, a real phone and Safari.
  - Browser suite green in its two parts (365 and 127, sign-in counted in both), run on this fix. `measure --save` lowered INT-01 on deleterecipeconfirm from 2 to 0 and on notfound from 1 to 0, and no count rose. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 07a324a (F-041) is red on one test, `F-041 the rate slider answers over 44 px at 200% text`: after the tap at the top the slider had not moved. The other 474 passed.

- F-227, that red test (2026-12-24): the test was at fault, not the app (test 01364cc, fix bd736e8).
  - Cause: buttons and switches grow with a transition when the text size changes, and push down what is below them. A scratch test showed the slider moving 168 px in 130 ms. The test read its place during that time and tapped where it no longer was.
  - The failure itself was not repeated here: 50 runs with 12 workers passed. The cause rests on the movement that was measured and on the failure being at 200% only. CI has to confirm it.
  - `resize()` in `e2e/targets.spec.ts` now waits until every transition has ended. No assertion, limit or timeout changed. The new test compares the places of all controls on Profile right after `resize()` and 0.6 s later; it failed four times out of four before (`docs/fix/red/F-227.txt`).
  - After it, only `targets` was run again (three times over, all green, and once on the final code), because nothing else changed. There are no pictures, because the app did not change.
  - Not changed: `large-text`, `size`, `offline`, `offline-page`, `set-form`, `toast`, `calendar` and `field-errors` set the text size themselves, some without waiting. If one of them fails on GitHub at 200% only, look for this first.

- CI, read on 2026-12-24: on 1dce9e2 (F-042) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again. It still has the old `resize()`, so the slider test can be red there too.

- F-044, the meal buttons of an entry (2026-12-24): Breakfast, Lunch, Dinner and Snacks are 44 px tall (test 48c4fed, fix b3410e1). One class in `src/components/log-screen.tsx`.
  - The fifth small target that `measure` counted was the group around the four, which was as low as they were. It is gone with the same change.
  - Red proof in `docs/fix/red/F-044.txt`: the test at 100% text failed. The one at 200% passed on the old code, because the buttons grow with the text; it is a guard only.
  - Pictures in `docs/fix/shots/F-044/`; one before and two after the fix were looked at. The drawer is 4 px taller.
  - Seen on the way: at 200% text the meal names run out of their buttons, and part of "Breakfast" cannot be read. F-078 names only Delete, so this is a new row, F-228 (phase D).
  - Not covered: 320 and 360 px, moving an entry by tapping another meal, themes other than the system's in the pictures, a real phone and Safari.
  - Browser suite green in its two parts (368 and 127, sign-in counted in both), run on this fix. `measure --save` lowered INT-01 on entrydrawer from 5 to 0, and no count rose. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
  - New helper on this PC: `node scripts/fix/measure/out/small.mjs <view>` lists every control of a view with its size.

- CI, read on 2026-12-24: 1dce9e2 (F-042) is red on two tests, both at 200% text; the other 479 passed. One is the rate slider (F-227). The other is `F-042 the exercise names in a workout answer over 48 px at 200% text`: 3.6 px between Barbell overhead press and its Remove, where 8 is asked for. That commit has the old `resize()`, and the test reads the name's place before Remove's, so a Remove that is still growing in between would give this. That is the likely cause, not a proven one; the test passes here. On 321bdb5, which has the repaired `resize()`, `checks` and `measure` are green and `test:e2e` was still running.

- F-045, the items of the dropdown menus (2026-12-24): every item is at least 44 px tall (test da5f738, fix e51704f).
  - The change is in `src/components/ui/dropdown-menu.tsx`, for the plain, checkbox and radio item and the submenu trigger. The app uses only the plain and the radio item. The meal menu of the add sheet no longer needs its own height.
  - The items still touch each other. INT-02 is taken as met by the review's own rule, which passes neighbours of a full 44 px (as for F-039).
  - Red proof in `docs/fix/red/F-045.txt`: one of the seven tests failed, the Appearance menu at 100% text. The other six passed on the old code and are guards only.
  - Pictures in `docs/fix/shots/F-045/`; one before and four after the fix were looked at. The Appearance menu is 64 px taller. On a phone on its side at 200% text it shows about one and a half items and scrolls.
  - For tests with a menu: make the text larger before the menu opens (`openMenu()` in `e2e/targets.spec.ts`). Larger text moves the button off the screen, and an open menu goes with it.
  - Not covered: turning the phone or changing the text size while a menu is open, scrolling the menu with a finger, themes other than the system's in the pictures, a real phone and Safari.
  - Browser suite green in its two parts (375 and 127, sign-in counted in both), run on this fix. `measure --save` lowered INT-01 on thememenu from 4 to 0, so INT-01 is 0 everywhere, and no count rose. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 321bdb5 (F-043 and F-227) is fully green, `ci` included, so the repaired `resize()` works on GitHub too. On c597075 (F-044) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-046, the first two of nine screens: Trends and the exercise page (2026-12-24): from 1024 px up both have two columns and are as wide as Progress (test 24c6087, fix 4cd008b). The row stays `open` for the other seven.
  - Trends has the two charts on the left, and the foods and the note about entries typed by hand on the right. The exercise page has its chart on the left and the sessions on the right. The order in the page is the one from the phone. This also settles LAY-05.
  - New in `src/lib/ui.ts`: `PAGE_SPLIT_STACKED`, for a split screen with a back arrow, and `COLUMN`, for a column of several cards. `PageSkeleton` has `aside` for the loading picture: one block in the side column, next to at most two blocks.
  - The sentence shown for a lift with too few sessions said that the sets are "below". It now says "listed", because on a desktop they are beside it. This also changes the phone.
  - Red proof in `docs/fix/red/F-046.txt`: six of the eight tests failed. The two for 390 and 768 px passed on the old code and are guards only. Part of the kept output is missing, among it the messages of both exercise tests.
  - Pictures in `docs/fix/shots/F-046/`; one before and four after the fix were looked at. The pictures at 390 and 768 px are the same files before and after.
  - Left as it is: the list on the right is longer than the charts, so the page is empty under them, as on Train (VIS-04).
  - Not covered: large text on a desktop, the empty states and the sentence for too few sessions in a picture, widths over 1440 px, themes other than the system's and Safari.
  - Browser suite green in its two parts (383 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: c597075 (F-044) is fully green, `ci` included. On 10de543 (F-045) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-046, the third of nine screens: Food (log) (2026-12-24): from 1024 px up the day (links and ring) stands on the left and the meals on the right, as wide as Progress (test 286f319, fix 9d8bc2b). This also settles CHT-09 on log: the ring fills 47% of its card instead of 23%. The row stays `open` for the other six.
  - The narrow column is on the left here, because the ring comes before the meals in the page. New in `src/lib/ui.ts`: `NARROW_FIRST`, added to `PAGE_SPLIT_STACKED`. `PageSkeleton` has `narrowFirst`, and `aside` may now be taller than the two blocks beside it.
  - The title bar spans both columns, but padding keeps its arrows over the day's column. The message for a day that could not be loaded stands in the wide column.
  - The loading picture shows the four meals as one block, on the phone too. Its height is the same as before.
  - Red proof in `docs/fix/red/F-046.txt`, under the first part: five of the six tests failed. The one for 390 and 768 px passed on the old code and is a guard only. Part of the kept output is missing.
  - Pictures in `docs/fix/shots/F-046/`; one before and three after the fix were looked at. The pictures at 390 and 768 px are the same files before and after.
  - Left as it is: the page is empty under the ring, and in a meal the calories stand far from the name.
  - Not covered: large text on a desktop, the Today button, the card for a new account and a day that could not be loaded at this width in a picture, widths over 1440 px, themes other than the system's and Safari.
  - Browser suite green in its two parts (389 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 10de543 (F-045) is fully green, `ci` included. On 27c0fdf (F-046, Trends and exercise) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-046, the fourth of nine screens: the month screen (logmonth) (2026-12-24): from 1024 px up the month before stands beside the chosen month, in the same card (test 46630ba, fix 63083b2). This also settles CHT-09 there: the day marks fill the card instead of its middle. The row stays `open` for the other five.
  - Why two months: the legend is too little for a column, and it is only there in strict mode. A card as wide as one calendar would leave the desktop emptier than before. The second month uses the days the screen already loads. The page keeps its width of 720 px, because two months with full-size days fit it. Kristian has not seen this choice yet.
  - The chosen month is on the right, so the address and the phone work as before. The left month has the arrow back and the right one the arrow on; each turns both. The days around each month are hidden here, or the same day would show twice.
  - If the older month could not be loaded, the message says "the month before". Both months are the shared `Calendar`; `useMediaQuery` adds the second one, so the phone does not draw it. After a full page load on a desktop it appears a moment later, in room that is kept free for it.
  - Red proof in `docs/fix/red/F-046.txt`, last part: four of the five tests failed. The one for 390 and 768 px passed on the old code and is a guard only.
  - Pictures in `docs/fix/shots/F-046/`; one before and three after the fix were looked at. The pictures at 390 and 768 px are the same files before and after.
  - Found on the way, not repaired: a day's label with its ring values never reaches a screen reader, because `DayRingsButton` lets the calendar's own label replace it. It says only the date. New row F-229 (phase D).
  - Not covered: calm mode (without rings) at this width, the loading picture with a test (it is unchanged), a swipe on a desktop, widths over 1440 px, themes other than the system's and Safari.
  - Browser suite green in its two parts (394 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI, read on 2026-12-24: 27c0fdf (F-046, Trends and exercise) is fully green, `ci` included. On 79edc9d (F-046, Food) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-046, the fifth of nine screens: the workout (2026-12-24): from 1024 px up the exercises stand two in a row, as wide as Progress, with Add exercise and Finish (or Done) side by side under them (test 8199e4e, fix af1e312). The row stays `open` for the other four.
  - Why row by row and not a list with a side column: beside the list there would be only two buttons. Row by row keeps the order of Tab. A set form that opens moves only the rows under it, and a new exercise moves no card. The price is empty room under the shorter card of a row. Kristian has not seen this choice yet.
  - New in `src/lib/ui.ts`: `EVEN_COLUMNS`, added to `PAGE_SPLIT_STACKED` for a list of equal cards. `PageSkeleton` has `even` for the loading picture. The note about a session left open and the empty session span both columns.
  - Load and reps are now about 310 px apart at 1440 px, where it was about 485 (read from the pictures). F-047 is its own row and still open.
  - Red proof in `docs/fix/red/F-046.txt`, last part: six of the seven tests failed. The one for 390 and 768 px passed on the old code and is a guard only. The messages of the two tests at 1440 px are missing from the kept output.
  - Pictures in `docs/fix/shots/F-046/`; one before and three after the fix were looked at. The pictures at 390 and 768 px are the same files before and after. There is no before picture of the open form.
  - At 200% text and 1024 px each card has the room of a phone at 200%: a load such as "120 lb" breaks over two lines there, but nothing is cut off.
  - Not covered by a test or a picture: an odd number of exercises, an empty session, the note about a session left open, adding and removing an exercise at this width, widths over 1440 px, themes other than the system's and Safari.
  - Browser suite green in its two parts (401 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 79edc9d (F-046, Food) and 1fa0436 (F-046, the month screen) are fully green, `ci` included.

- F-046, the sixth of nine screens: the recipe (2026-12-24): from 1024 px up the name, the numbers and the notes about the yield stand on the left, and the ingredients with the buttons on the right, as wide as Progress (test 35f6d38, fix adcebf7). The row stays `open` for the other three.
  - A note about the yield now appears under the numbers and no longer pushes the ingredients down.
  - Found and repaired on the way: at 200% text and 1024 px the narrow column of every split page took 704 px, which left the meals on Food 25 px and the charts 66. Its width is now at most 45% of the page (`PAGE_SPLIT` and `NARROW_FIRST` in `src/lib/ui.ts`, and the title bar of Food). This also changes Progress and Train at large text; their pages were not looked at in that state. At normal text nothing moves.
  - The tests make the text larger in the page itself, which does not move the 1024 px limit for two columns. A larger font size set in the browser should move it, so a reader there may get one column instead; this was not tried.
  - The last check of the large-text test first asked for 351.5 px for the narrow column. The page has too little room for that at 200%, so it became a share of the page (over 40%) before the test was committed.
  - Red proof in `docs/fix/red/F-046.txt`, last three parts: all nine tests failed on the old code, except the guard for 390 and 768 px. Part of the kept output is missing.
  - Pictures in `docs/fix/shots/F-046/`; six after the fix and one before were looked at. The pictures at 390 and 768 px are the same files before and after.
  - Left as it is: at 200% text the three links on Food run into each other in the narrow column. That is F-074 (phase D); test it on a desktop too. On a desktop the loading picture's right block is shorter than the real ingredients, because its height is the phone's.
  - Not covered: a recipe without ingredients, the sheet and the confirmation at this width, the note "Cannot check the yield", widths over 1440 px, themes other than the system's and Safari.
  - Browser suite green in its two parts (411 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: on 8a3b9c4 (F-046, the workout) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- CI, read on 2026-12-24: 8a3b9c4 (F-046, the workout) is fully green, `ci` included. On 734c497 (F-046, the recipe) `checks` and `measure` are green; `test:e2e` was still running when this was written, so it has to be read again.

- F-046, the seventh of nine screens: Profile (goals) (2026-12-24): from 1024 px up the goals stand on the left and Appearance, Sign out, the two data buttons and the Privacy and Terms links on the right, as wide as Progress (test 9f4ecb4, fix 3caff37). The row stays `open` for foods and recipes.
  - Found and repaired on the way: in the narrow column at 200% text "Delete my account" was cut off, as it already was on a phone. Its text now takes a second line. That part of F-075 is done, which lowered A11Y-06 on goals from 3 to 2; the rest of F-075 is still open.
  - The loading picture shows the cards on the right as one block, on the phone too. `aside` of `PageSkeleton` now also works without a title bar (`back={false}`). The picture still has no room for the title, so the page moves down about 50 px when it arrives, and the goals card is taller than its block for an account with strict mode. Both were so before.
  - Red proof in `docs/fix/red/F-046.txt`, last two parts: four of the five tests about the columns failed on the old code; the one for 390 and 768 px is a guard. The two tests about the account buttons failed with the new columns in place but without the wrapping button. On the old code only the one at 390 px should fail, because at 1024 px the text had room there. The before picture `goals-1024-account.png` therefore shows the state in between.
  - Pictures in `docs/fix/shots/F-046/`; one before and six after the fix were looked at. The pictures at 390 and 768 px at normal text are the same files before and after. They show only the test user's address.
  - Left as it is: with strict mode on, the page is empty under the right column.
  - Not covered: strict mode off at this width, the Appearance menu in the narrow column (F-048 is about its width; look again before starting it, the menu is as wide as its button and so already narrower), widths over 1440 px, themes other than the system's and Safari.
  - Browser suite green in its two parts (418 and 127, sign-in counted in both), run on this fix. `measure --save`: 1 lower, none higher. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- F-046, the last two of nine screens: My foods and Recipes (2026-12-24): from 1024 px up the rows stand two in a row in their one card, and the page is as wide as Progress (test 3d3a9fa, fix 90ab30c). All nine screens are done, so the row is `fixed`.
  - New in `src/lib/ui.ts`: `PAGE_WIDE`, a page with one long list, and `ROW_PAIRS`, for that list. `PageSkeleton` has `wide`. Row by row keeps the order of Tab. Kristian has not seen this choice yet.
  - `divide-y` leaves out only the last row's line, so `ROW_PAIRS` takes it from the row beside it too. An odd last row stands alone in the left half.
  - With larger text a short food beside a tall one starts at the top of its row and can be tapped over the whole height. A short recipe can be tapped only over its own height, because the box for the swipe does not stretch.
  - Red proof in `docs/fix/red/F-046.txt`, last part: eight of the ten tests failed on the old code; the two for 390 and 768 px are guards only. Part of the kept output is missing.
  - Pictures in `docs/fix/shots/F-046/`; seven after the fix and one before were looked at. The pictures at 390 and 768 px are the same files before and after.
  - Not covered: "Show more" with these pairs, a swipe on a recipe at this width, the empty states, long lists, widths over 1440 px, themes other than the system's and Safari.
  - Browser suite green in its two parts (428 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 734c497 (the recipe) and fab6440 (Profile) are red, but no test is reported as failed. `test:e2e` was stopped after 30 minutes, the limit of the job, because the suite has grown. `checks` and `measure` are green on both.
  - Repaired in 5f137a6 without raising the limit: `ci.yml` runs the suite in three jobs with Playwright's `--shard`, each with its own database. On this PC each part passed on its own after a `seed`, in 7.6, 8.9 and 7.7 minutes. CI has not run on this yet.
  - The three parts hold one test more here than the two lists in step 7, because of ignored scratch files, `e2e/zz-*.spec.ts`, which only this PC has.

- CI, read on 2026-12-24: 3ae6817 (F-046, My foods and Recipes) is fully green, `ci` included. It is the first run with the browser suite in three parts; each took about 12 minutes of the 30 it may take.

- F-048, the width of the Appearance menu (2026-12-24): from 768 px up the menu is as wide as its longest theme, 170 px at normal text (test 657887d, fix a7ce58c). On a phone it stays as wide as its row.
  - The change is one class in `src/components/theme-toggle.tsx`. `DropdownMenuContent` itself also takes the width of its button, so without a class of its own a menu is as wide as its button too. The meal menu of the add sheet still works that way and was not touched; the review did not fail it.
  - At 1024 px and 200% text "Strawberry matcha" used to break over two lines, because the menu was held to the narrow column. It now stays on one line, and the menu may end a few px to the right of its row.
  - A minimum width of 192 px was tried and left out: it grows with the text and left the menu half empty again at 200%.
  - Red proof in `docs/fix/red/F-048.txt`: six of the seven tests failed on the old code; the one for the phone is a guard only.
  - `measure` does not count LAY-03 or VIS-04, so "2 → 0" rests on the tests and the pictures in `docs/fix/shots/F-048/`; one before and three after the fix were looked at.
  - The menu now covers only part of the cards under it, so pieces of them show beside it while it is open. "Sign out" and the data buttons look half hidden then, as under any menu.
  - Not covered: choosing a theme with the mouse at this width, a phone on its side after the fix beyond the F-045 tests, themes other than the system's in the pictures, and Safari.
  - Browser suite green in its two parts (435 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 255 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: eb2f822 (F-048) is fully green, `ci` included; the three browser parts took 10 to 11 minutes each.

- F-171, the limits of the fields against the server (2026-12-24): the check found real differences, and the forms and the server now read the same limits (test 900fa99, fix c1ae6ed). The limits and messages are in `src/lib/faults.ts`; `rangeFault` is the check for a number, for the server.
  - An amount goes from 0.001 to 100,000 everywhere. The server refused anything else for a new entry, while the field allowed it. Changing an entry and the amounts of ingredients had no upper limit on either side; they have the same limits now, and the server's old messages for them changed to match the fields.
  - Changing an entry can no longer make it bigger than one entry holds (such as 20,000 cal). Adding a food had this rule already.
  - A weigh-in under 0.1 is refused beside the field. The server rounds to one decimal, so it became 0, which the database refuses. The limit is 0.1 in kg too.
  - The names of foods and recipes stop at 200 characters. Longer ones could be saved, but an entry refuses them, so such a food could never be logged. The name of a copied recipe is shortened to fit.
  - `saveLabelFood` now checks the name and the six main numbers. It does not check sugars, vitamins and minerals.
  - Left as it is, because the form and the server agree: the figures of a stored food, servings, the cooked weight, a serving size and a weigh-in have no upper limit. A described food already had the limits of the server.
  - New row F-230, phase D, by reading only: a label's serving name of more than 40 characters becomes a unit that the log refuses.
  - Red proof in `docs/fix/red/F-171.txt`: all ten browser tests and the unit test failed on the old code.
  - `measure` does not count FRM-05, so "6 → 0" (the six screens of the row) rests on the tests and the pictures in `docs/fix/shots/F-171/`; one before and three after the fix were looked at.
  - Not covered: the server's side of the new limits, which was only read and type-checked, because these tests save nothing; the weigh-in in kg; the shortened name of a copy; a real phone and Safari.
  - Browser suite green in its two parts (445 and 127, sign-in counted in both), run on the final code. `measure --save` changed nothing: 0 lower, none higher. `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: 351bccc (F-171) is fully green, `ci` included.

- F-172, what happens when a request fails (2026-12-24): the check found real faults, and all of them came from one place, `src/lib/reach.ts` (test 6952a21, fix 9f01624).
  - Every failure was called "No connection. Try again.", also when the server broke. It now says "Something went wrong. Try again." then, and "The app was updated. Reload to continue." on a page opened before a deploy, where trying again can never work.
  - An action that ends by going to another page counted as failed. So deleting the account worked, and the sign-in page then said "No connection. Try again." (`docs/fix/shots/F-172/before/account-deleted.png`).
  - Sign out had no way to report a failure: the page went away, came back without a message, and typed goals were lost. It now says what failed and keeps them. It is an ordinary button now, no longer a form.
  - Delete my account threw away a half-typed set even when it failed. It now waits for the answer. Sign out still does not (question 17).
  - Checked and right already: the other 18 actions in `e2e/failed.spec.ts` keep what was typed and stay on their page. Pages that read data when they open go to the error page when a read fails (`must` in `src/lib/supabase/server.ts`); this was only read, not tried.
  - Found by reading, new row F-231 (phase D): `historyFor` in `src/app/train/[id]/page.tsx` drops its errors, so every lift looks new.
  - Red proof in `docs/fix/red/F-172.txt`: all 20 tests failed. Three of them first had mistakes in the test, which that file explains.
  - The test for the account makes its own user in the local database and deletes it. If it stops halfway, that user stays there; nothing else uses it.
  - INT-05 is not counted by `measure`, and the review never graded these screens, so the row says "not graded → 0". It rests on the tests and the pictures in `docs/fix/shots/F-172/`; three before and three after the fix were looked at.
  - Not covered: the month, trends, appearance menu and goals hint send nothing when used, apart from older months (F-222); Save as food, creating an exercise, finishing a session, and deleting with Undo were only read; the failures are made up in the browser, not by a broken server; a real phone and Safari.
  - Browser suite green in its two parts (465 and 127, sign-in counted in both), run on the final code. `measure --save` changed nothing: 0 lower, none higher. `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: e033e15 (F-172) is red, but no test failed. `checks`, `measure` and two of the three browser parts are green. The third stopped before any test, because the local database could not start: port 54322 was already in use, as on 66d3af2.
  - Likely cause, not proven: Linux lends ports from 32768 up to outgoing connections, and the ports of the local database (54320 to 54329) lie in that range, so one of the many connections of a job can hold one. `ci.yml` now reserves those ten ports before the database starts. It could not be tried here. If the message comes back, the cause is another one.
  - The third part has therefore not been seen green with F-172; the next CI run has to show it.

- F-198, small targets in the steps of the food sheets (2026-12-24): Back, "Vitamins and minerals" and the grams field of an estimate answer over at least 44 px (test 0691457, fix 3b1c730).
  - Two switches of 28 px that no row named belong to the same cause and are repaired too: servings or grams on the amount step, and g or ml when a food is corrected. The row's title now names them.
  - Back is really 44 px high, in all five steps that use it; on a very low screen it stops growing with the text, like the other buttons of a sheet (`SHEET_BUTTON`). What is below it moved down 8 px.
  - "Vitamins and minerals" is still drawn 28 px high and has an invisible area around it. The F-226 test asks for exactly 28 px, and changing that needs Kristian's approval.
  - At 200% text the switch on the amount step already ran past its field. Label and switch now stand below each other when they do not fit.
  - Red proof in `docs/fix/red/F-198.txt`: six of the ten tests failed. The other four, at 200% text, are guards only.
  - "7 → 0" is counted by the test: Back, "Vitamins and minerals", the grams field and the four buttons of the two switches. `measure` does not open these steps and changed nothing.
  - Pictures in `docs/fix/shots/F-198/`; five after the fix and two before were looked at.
  - Not covered: the scan step (its controls are 44 px high in the code), Back in the recipe's ingredient step (the same component), the estimate step's other faults at 200% text (F-077), widths other than 390 px, themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (475 and 127, sign-in counted in both), run on this fix. `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: b00e6bd (F-198 and the reserved ports) is fully green, `ci` included; the three browser parts took 11 to 13 minutes each. The database started in every job. One green run does not prove that the reserved ports were the cause.

- F-047, load and reps of one set on wide screens (2026-12-24): load and reps of a set now start 144 px apart at 1440, 1024, 844 and 768 px, where it was 312, 200, 467 and 391 px (test 39547c6, fix f3e5294).
  - The change is two classes in the table heading in `src/components/train-screen.tsx`. In a card at least 24rem wide Load has a width of its own (9rem) and the spare room goes to the column of Edit, whose pencil stays at the right edge.
  - Narrower cards, those of a 390 px phone included, keep the old widths. The columns line up from one exercise to the next, as before.
  - Red proof in `docs/fix/red/F-047.txt`: four of the five tests failed on the old code; the one for the phone is a guard only. The checks at 200% text passed before too.
  - `measure` does not count VIS-02 or VIS-08, so "2 → 0" rests on the tests and the pictures in `docs/fix/shots/F-047/`; three after the fix were looked at.
  - For a critic: at 768 px and 200% text "120 lb" breaks over two lines although there is spare room in the row. Such a narrow card shares the room out by itself, and this row did not change that. In a wide card the pencil now stands far from RIR.
  - Not covered: loads long enough to wrap beside "Warm-up", themes other than the system's, a real phone on its side and Safari.
  - Browser suite green in its two parts (480 and 127, sign-in counted in both), run on this fix. `measure` gave "baseline: ok, 0 lower". `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-24: on bf72f40 (F-047) `checks`, `measure` and the three browser parts are green, the browser parts in 12 to 13 minutes. The closing `ci` job was still queued.

- F-049, picker dialogs half empty on desktop (2026-12-24): from 768 px up the add sheet, Save a food, Add ingredient and the exercise picker are as tall as what is in them (test ee22fc6, fix 5d4bcf3). On opening, 461 px were empty under the text in Save a food and Add ingredient; now it is 57 px, which is the message's own 40 px of room and the edge of the sheet. The room between the last field and the button of a new exercise went from 359 px to at most 48.
  - The change is in `src/components/ui/drawer.tsx`, for every sheet with snap points. `short-sheet` measures a box of a given height, which a dialog as tall as its content is not, so an invisible box around it (`ModalRoom`) gives the 85% of the screen that the dialog may take.
  - These dialogs hang from the place where their top edge was before, so the search field stays put while results change. The other dialogs still stand in the middle.
  - Red proof in `docs/fix/red/F-049.txt`: 15 of the 21 tests failed on the old code. The other six are guards: a long list scrolls inside, a click beside or under closes, the dialog still fades out, the phone sheets keep their height, and two at 200% text.
  - The limit for empty room in the tests was 48 px at first and became 60 before the test commit, because 48 left out the room a message has around itself. The red proof was taken again with the final tests.
  - `measure` does not count VIS-04, so "4 → 0" rests on the tests and the pictures in `docs/fix/shots/F-049/`; seven after the fix were looked at.
  - For a critic: a dialog now changes its height with every letter typed and at every step, so its lower edge jumps. A click where the dialog was a moment ago closes it.
  - Not covered: the steps Scan, Label, Describe and the amount on wide screens, except by the older tests that open them; results from Health Canada and Open Food Facts, themes other than the system's, and Safari.
  - Browser suite green in its two parts (501 and 127, sign-in counted in both), run on this fix. `measure` gave "baseline: ok, 0 lower". `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI, read on 2026-12-24: on 8525ae5 (F-049) `checks` and `measure` are green; the three browser parts were still running when this was written, so they have to be read again.

- Critic round 1 of phase C (2026-12-24), in `docs/fix/critic/C-1.md`. It judged 8525ae5 and fixed nothing.
  - The red proofs are real: with `src/` put back to 7406105, 191 phase C tests failed. The 37 that passed are guards, or tests that do not depend on `src/`. No test was weakened.
  - Eight missed problems, N1 to N8. The worst: an emptied goal silently becomes 0 (N1), a tab pressed offline throws the open screen away (N2), and the offline bar covers the focused control (N3).
  - `src/` is back as it was. No app code changed, so the full browser suite and `measure` were not run on it again.

- CI, read on 2026-12-24: 8525ae5 (F-049) is fully green, `ci` included. On f72c4f9 (critic round 1, no app change) `checks` and `measure` are green; the three browser parts were still running when this was written, so they have to be read again.

- Rows for critic round 1 of phase C (2026-12-24): N1 to N8 are F-232 (N1), F-233 (N3), F-234 (N2), F-235 (N4), F-236 (N6), F-237 (N5), F-238 (N8) and F-239 (N7), in the order the grader takes them.

- F-232, an emptied goal on Profile, N1 of critic round C-1 (2026-12-24): Daily calories, Protein, Carbs and Fat now say "Enter the daily calories" and the like when they are left blank, Save stays off, and no other goal moves (test daebf25, fix a6e8a3c).
  - The change is in `src/components/goals-form.tsx`. While any of the four is blank or wrong, the goals are not fitted to each other; that happens once all four can be used again. A typed 0 and a blank goal weight stay allowed.
  - Two more places turned a blank goal into 0 and are repaired with it: the button for the suggested target now takes the saved split when a macro is blank or wrong, and turning Strict mode off puts a blank goal back to the saved one, as it did for a wrong one.
  - In `src/components/checked-input.tsx`, a field that was filled in by something other than typing, such as that button, no longer shows its message at once when it is emptied again. No test covers that small change on its own.
  - Red proof in `docs/fix/red/F-232.txt`: all three tests failed. `measure` does not count FRM-04 or FRM-05, so "4 → 0" (the four fields) rests on the tests.
  - Pictures are the four `goal-blank-*.png` in `docs/fix/shots/F-232/before` and `after`; one before and two after the fix were looked at. The other pictures in `after/` come from the F-036, F-037 and F-129 tests, which ran along with it; runs may not delete files.
  - For a critic: while a macro is blank, the total beside "Macros" counts only the other two. When Daily calories is left blank by pressing the button for the suggested target, the message appears and pushes that button down 28 px during the press; the test leaves the field first, so whether a press with a finger still counts was not tried.
  - Not covered: themes other than the system's, large text with these new messages (the F-036 test covers the same places with other messages), a screen reader, a real phone and Safari.
  - Browser suite green in its two parts (504 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
  - The first part took 4.7 minutes with six workers, the second 4.8.

- CI, read on 2026-12-25: f72c4f9 (critic round 1) and 25b04c2 (F-232) are fully green, `ci` included.

- F-233, the offline bar over the focused control, N3 of critic round C-1 (2026-12-25): while the bar shows, the page keeps room for it, so a control reached with Shift+Tab stops below the bar (test 487a706, fix cc6e945).
  - The change is in `src/components/offline-notice.tsx`: `scroll-padding-top` on the page, as high as the bar plus 4 px for the focus ring. It follows the bar's height, which grows with the text, and goes away with the connection back. Sheets have a notice of their own that covers nothing.
  - Red proof in `docs/fix/red/F-233.txt`: nine of the twelve tests failed on the old code. The other three are guards: foods and goals at 1440 px, and the connection that drops while a control at the top edge has the focus, which the bar already pushed down.
  - `measure` does not count LAY-09 or this part of A11Y-03, so "9 → 0" is the number of walks in which the bar covered a control: eight of ten pages and widths, and Profile at 200% text on 320 px.
  - Pictures in `docs/fix/shots/F-233/`; one before and five after the fix were looked at. `workout-focus.png` belongs to the guard.
  - The new helper `coveredFocus` in `e2e/press.ts` also tells what the bottom bar covers. No test asks for that yet; it is F-069.
  - Not covered: recipe, trends, train, the month, privacy and terms; going forward with Tab; themes other than the system's; a real phone and Safari.
  - Browser suite green in its two parts (516 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 1e0d934 (F-233) is fully green, `ci` included.

- F-234, a tab pressed offline, N2 of critic round C-1 (2026-12-25): the open screen now stays as it is, and a message such as "Progress can't load while you're offline." says why (test 0d34ac6, fix 9448b7f). Once the connection is back, the tabs work again.
  - The change is in `src/components/bottom-nav.tsx`, for the phone bar and the desktop rail: `onNavigate` stops the tab when the browser says that it is offline.
  - Cause: the four tabs are fetched ahead, but the code of the charts on Train and Progress is not. The chart crashed, `src/app/error.tsx` tried again after a second, and that failed request made Next.js load the page in full, which the app's worker answers with "Couldn't load this page". Pressing the tab one is on made such a request at once.
  - What it costs: before, Food and Profile opened offline from the copy fetched ahead. Now no tab opens offline. Next.js keeps such a copy for five minutes and does not tell whether it is still good, so letting some tabs through would lose the app again later. Kristian has not seen this choice yet.
  - Next.js has a setting for this, `experimental.useOffline`. It was not used, because it also holds back every save until the connection returns, and the F-172 and F-214 tests ask for "No connection. Try again." at once.
  - Red proof in `docs/fix/red/F-234.txt`: all five tests failed. `measure` does not count INT-05 or RES-02, so "5 → 0" is the number of tests, each one screen at one width.
  - Pictures in `docs/fix/shots/F-234/`; one before and two after the fix were looked at.
  - For a critic: while the message shows, it covers the title bar of the screen on a phone, as every pop-up message does.
  - Not covered: a phone on a dead network that still counts itself as connected, where a tab can still lose the app; the links inside screens (new row F-240); foods, recipes, trends and train, which use the same bar; themes other than the system's; a screen reader, a real phone and Safari.
  - Browser suite green in its two parts (521 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: eda47d9 (F-234) is fully green, `ci` included.

- F-240, links and buttons inside screens, pressed offline (2026-12-25): the open screen now stays, and "That page can't load while you're offline." says why (test 1260171, fix 45dbba4). With the connection back they work again.
  - The change is in two shared places: `ScreenLink` in `src/components/screen-link.tsx`, which the tabs use too, and `useScreenRouter` in `src/lib/offline.ts` for buttons, calendar days and the back arrows. The links on the sign-in page have it too, but no test covers them.
  - Of the 22 ways out that were pressed, 14 lost the app before; the list is in `docs/fix/red/F-240.txt`. The other eight opened from a copy fetched ahead.
  - What it costs: those eight no longer open offline either, among them the month, Foods and Recipes from Food. The reason is the one given for the tabs: such a copy lasts five minutes and nothing tells whether it is still good. Kristian has not seen this choice yet.
  - Back to a screen that was open before still works offline; a guard test checks it from Foods to Food. The back arrow is stopped only on a page opened directly, where the screen before it would have to be fetched.
  - Done on a finished workout no longer throws away a half-typed set when it cannot leave. No test covers that.
  - Not changed: a finished workout in the list on Train still leads to "Couldn't load this page" (question 18). `src/app/error.tsx` still tries again after a second while offline; since the links are stopped, that matters only there and on a dead network.
  - Red proof: 22 of the 24 tests failed; the two others are the sign-in and the guard. `measure` does not count INT-05 or RES-02, so "14 → 0" is the number of ways out that lost the app.
  - Pictures in `docs/fix/shots/F-240/`; two before and seven after the fix were looked at. The pictures of the F-034 and F-234 tests in `after/` ran along. `e2e/shots.ts` now hides the contact address of the legal pages in every picture (R11).
  - For a critic: the message does not name the page, except for the tabs. After a save that worked, a connection lost in the same moment leaves the user on the old screen with this message.
  - Not covered: "Set targets" and "Resume session", which use the same link; the swipe back, which calls the same code as the arrow; 1440 px; a dead network that still counts as connected; themes other than the system's; a screen reader, a real phone and Safari.
  - Browser suite green in its two parts (544 and 127, sign-in counted in both), run on this fix. `measure --save` changed nothing: 0 lower, none higher. `npm test` 256 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 8646acb (F-240) is fully green, `ci` included. Its browser parts took 13 to 16 minutes of the 30 they may take.

- F-235, a right value called wrong while it is typed, N4 of critic round C-1 (2026-12-25): a number that more digits can still make right, such as 18 on the way to 180, a 0 or a lone point, now gets 0.7 seconds before its message shows (test 3bf7baf, fix 38f08ab). Leaving the field or pressing Enter shows it at once. No assertion of F-036, F-037 or F-171 changed.
  - The change is in two shared places: `canBecomeRight` in `src/lib/faults.ts` and `useChecked` in `src/components/checked-input.tsx`. Every number field that uses them now passes its `range`.
  - A letter, a minus, a number over the limit, or one whose decimals can no longer reach the limit is still named at once. The button stays off meanwhile, as before.
  - A message that is already on screen stays until the value is right, so the page does not move with every key. Correcting 18 into 180 therefore keeps the message until the last key.
  - The rows of an estimate in the add sheet became a component of their own (`EstimatedItem`), so that their grams use the same check. In the sheet for correcting a food, the line under the serving size gives way only when a message shows.
  - Red proof in `docs/fix/red/F-235.txt`: ten of the eleven browser tests and the unit test failed; the eleventh is a guard for values named at once. `measure` does not count FRM-04, so "10 → 0" is the number of browser tests that failed.
  - The test commit holds a stub of `canBecomeRight` that always answers false, because the app does not build when a test imports something that is missing.
  - Pictures in `docs/fix/shots/F-235/`; three of the four were looked at.
  - For a critic: someone who types slower than one key in 0.7 seconds still sees the message on the way. On a recipe, the advice about the yield still flashes while a cooked weight or an amount is typed ("Only 0% of what went in came out"); it is not a field message, has no row and was not changed.
  - Not covered: the set form, which has checks of its own and still names a lone point in Load at once; goal weight in kg; a screen reader, a real phone and Safari.
  - Browser suite green in its two parts (555 and 127, sign-in counted in both), run on this fix; each took 5.3 minutes. `measure --save` changed nothing: 0 lower, none higher. `npm test` 257 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: dbf9a4c (F-235) is fully green, `ci` included. Its browser parts took 12 to 17 minutes of the 30 they may take.

- F-236, a double click that closed the dialog, N6 of critic round C-1 (2026-12-25): on wide screens the amount of the food now stays open with its field ready to type in (test 932e22b, fix d53d52b).
  - The change is in `src/components/ui/drawer.tsx`, for every dialog on a wide screen. A press outside is ignored when it comes within half a second of a press inside and lands where the dialog was at that first press. Every other press outside closes it as before. The dialogs keep their height from F-049.
  - The ignored press also leaves the focus in the amount; the browser would have taken it away.
  - Red proof in `docs/fix/red/F-236.txt`: eight of the ten tests failed, for the add sheet and Add ingredient at 1440 and 768 px, with 60 and 300 ms between the presses. The other two are guards: a press beside the dialog closes it at once, and one where the dialog was closes it a second later. Its last lines say what changed in the test after that run.
  - `measure` does not count INT-07, so "8 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-236/`; one before and two after the fix were looked at.
  - For a critic: the second press can also land inside the new step. For the eight foods of the add sheet it never hit Add: once it hit the amount "2" at 1440 px, and at 390 px it hit no button. But the fourth row sits at the height of the Add button of a food with a short amount step (518 px, where that button goes from 502 to 544 px at 1440 px), so with other foods a double click may add one unasked. That was not seen happening and has no row.
  - Not covered: a third press more than half a second after the first, which closes the dialog; a dialog that gets shorter while someone types and is pressed at that moment; the exercise picker and Save a food, which use the same code; sheets on a phone, which are not changed; a touch screen and Safari.
  - Browser suite green in its two parts (565 and 127, sign-in counted in both), run on this fix; they took 5.4 and 5.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 257 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 37c4f9a (F-236) is fully green, `ci` included. Its browser parts took 13 to 17 minutes of the 30 they may take.

- F-237, a day marked wrong that is fine, N5 of critic round C-1 (2026-12-25): in the sheet of an entry on Food, a day still to come now stays in the field with "Pick a day up to today" under it, until a day that is fine is chosen (test 411a28c, fix 4e2eda5).
  - The change is in `EntryDetail` in `src/components/log-screen.tsx`, the only date field in the app. `heldDay` is the day in the field while the entry cannot be moved to it; the message follows from it.
  - It also repairs a second fault that the test found: a year could not be typed on a keyboard, because each digit was undone by the stored day. A year left half typed goes back to the stored day when the field is left.
  - Red proof in `docs/fix/red/F-237.txt`: both tests failed. `measure` does not count USA-09, so "2 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-237/`; one before and both after the fix were looked at. "No connection. Try again." in `day-fine.png` is there because the test lets nothing be saved.
  - New row F-241, seen while tracing the keys and not changed here: typing the day "25" sends the move at "2", to the 2nd, and the sheet closes after it is saved.
  - For a critic: a day before the year 2000, or an emptied field, goes back to the stored day without a word when the field is left. Emptying the field used to be undone at once.
  - Not covered: the picker of a real phone and its Clear button, a move that is really saved, themes other than the system's, a screen reader and Safari.
  - For tests: this PC shows a date as year, month, day, and other computers may show the year last; the F-237 test finds out which. With `isMobile` it was not settled whether a date can be typed at all, so the typing test runs without it.
  - Browser suite green in its two parts (567 and 127, sign-in counted in both), run on this fix; they took 5.5 and 5.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 257 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 34de788 (F-237) is fully green, `ci` included. Its browser parts took 13 to 15 minutes of the 30 they may take.

- F-241, the day of an entry that moved it at the first digit (2026-12-25): a day typed on a keyboard now moves the entry only once it is finished, so typing 15 no longer asks for the 1st on the way (test ab70ba5, fix d5d38da).
  - A typed day is sent 1.5 seconds after the last key, or at once with Enter or when the field is left. A day that is chosen without a key, as in the picker, is sent at once, as before.
  - **Decided here:** closing the sheet with a typed day still waiting sends it, because pressing outside is one more way to leave the field. Escape takes it back, and Delete drops it. Kristian has not seen this choice yet.
  - The change is in `EntryDetail` in `src/components/log-screen.tsx`, the only date field in the app. `waitingDay` is the typed day that may still be sent; `keyDown` tells a typed day from a chosen one.
  - Red proof in `docs/fix/red/F-241.txt`: seven of the eight tests failed; the eighth is a guard for a chosen day. `measure` does not count FRM-04, so "7 → 0" is the number of tests that failed. The last lines of the proof name one label that was corrected in the test after that run.
  - Pictures in `docs/fix/shots/F-241/`; one before and one after the fix were looked at. The two `day-*` pictures in `after/` come from the F-237 tests, which ran along.
  - For a critic: nothing on screen says that a typed day is waiting. Someone who pauses for longer than 1.5 seconds between the month and the day still moves the entry too early. While the move runs, the field shows the stored day again, as before.
  - Not covered: the picker opened and used by keyboard, where it is not known whether every arrow key counts as a chosen day; closing by swiping or with the browser's Back; the dialog at 768 px and wider; a move that is really saved; a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (575 and 127, sign-in counted in both), run on this fix; they took 5.5 and 5.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 257 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 872b2bc (F-241) is fully green, `ci` included.

- F-238, Profile that jumped down when it had loaded, N8 of critic round C-1 (2026-12-25): its loading screen now has a title with a line under it, and its two blocks are about as tall as the real ones (test a70fb05, fix 787cdf5).
  - `PageSkeleton` has a new option `title`, which only Profile uses. `aside` now always starts in the second row, because every loading screen that has one also has a title bar.
  - The goals block is 880 px high, between the real 869 px at 1440 px and 890 px on a phone, and the account block 278 px. That is with strict mode and adaptive expenditure on, as the test user has them.
  - Red proof in `docs/fix/red/F-238.txt`: all four tests failed. `measure` does not count INT-04 or LAY-13, so "4 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-238/`; three at 1440 px and one at 390 px were looked at. The other loading screens in `after/` come from the F-046 and F-016 tests, which ran along.
  - For a critic: with strict mode off, which is the default for a new account, the real goals card is far shorter than its block, and the loading screen cannot know which it will be. The block then shrinks as the page loads. On a phone up to about 930 px high the account block starts below the screen, so nothing in sight is pushed down. This case was reasoned from the code, not measured.
  - Not covered: strict mode off, strict mode on without adaptive expenditure, 200% text against the real page, themes other than the system's, and Safari.
  - Browser suite green in its two parts (579 and 127, sign-in counted in both), run on this fix; they took 5.6 and 5.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 257 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: a351cb7 (F-238) is green in `checks`, `measure` and browser parts 1 and 3; part 2 was still running when this run ended.

- F-239, "the numbers above" on Trends, N7 of critic round C-1 (2026-12-25): the note about entries typed in by hand now speaks of "the numbers on this page" (test d53dfb5, fix 83a1e04).
  - "In the charts", as the critic suggested, was not used: the list of foods beside the note shows sums of the same entries, and with only a few logged days there is no chart.
  - Red proof in `docs/fix/red/F-239.txt`: both tests failed. `measure` does not count CNT-09, so "2 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-239/`; both after the fix were looked at.
  - Not covered: the test reads only this note, not the other words on Trends or on other screens.
  - Browser suite green in its two parts (581 and 127, sign-in counted in both), run on this fix; they took 5.6 and 5.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 257 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: a351cb7 (F-238) is fully green, `ci` included. On 76c76b5 (F-239) `checks` and `measure` are green; the browser parts were still running when this run ended.

- Critic round 2 of phase C (2026-12-25), in `docs/fix/critic/C-2.md`. Nothing was fixed.
  - The red proofs are real: with `src/` put back to 8525ae5, 72 of today's tests for F-232 to F-241 failed, from all ten rows. The 10 that passed are named in the report; three of them, of F-233, have never been seen failing. No test was weakened, and the baseline did not change.
  - Nine problems were missed, P1 to P9, now rows F-242 to F-250. The worst: "2,200" typed as a goal becomes 2 calories. P3 comes partly from our own fix F-241, and P4 is what F-236 left open.
  - The question that F-236 left open is answered: a double click on a food can add it at once.
  - `src/` and the tests did not change, so the suites were not run again. The test account was seeded again after the measurements, because some of them saved for real. Coverage and guard pass.

- CI, read on 2026-12-25: 76c76b5 (F-239) and afb6db5 (critic round 2) are fully green, `ci` included. Their browser parts took 12 to 15 minutes of the 30 they may take.

- F-242, "2,200" that became 2, P1 of critic round C-2 (2026-12-25): a comma followed by exactly three digits is now read as a thousand, and any other comma still as a decimal point (test e77cce9, fix b466be4).
  - The rule is `readCommas` in `src/lib/typed-number.ts`. The shared `Input` uses it for every field with `inputMode="decimal"`, so no form was changed. A number that starts with 0 never holds a thousand: 0,125 is an eighth.
  - The text stays as typed until the field is left; then the field shows the number that was read, such as 2200 or 72.5. The form gets that number at every key. A comma typed between two digits no longer sends the cursor to the end.
  - Red proof in `docs/fix/red/F-242.txt`: 19 browser tests and one unit test failed. `measure` does not count FRM-04 or FRM-05, so "20 → 0" is the number of tests that failed. The eight tests about other commas failed only because the comma was replaced on screen at once; the number was right before.
  - `typed-number.ts` came with the test commit, holding the old rule, because a build without it fails its type check.
  - Two expectations were corrected before the test was committed: Profile rounds a goal to a whole number, and 1,250 servings are rightly called too much for one entry.
  - Pictures in `docs/fix/shots/F-242/`; one before and four after the fix were looked at.
  - For a critic: someone who writes decimals with a comma and types exactly three of them, such as 72,500 for 72.5, now gets 72500; the field shows that only once it is left. On the way to 2,200 the form holds 2.2 for a moment, so figures worked out from it change with each key.
  - Not covered: fields for whole numbers (reps, reps in reserve, the grams of an estimate), which do not use this rule, so a comma there is refused as before; the load of a set and the amount of an ingredient in a recipe, which use the same `Input` but have no test of their own for this; a value that is really saved; a real phone's keypad, a screen reader and Safari.
  - Browser suite green in its two parts (600 and 127, sign-in counted in both), run on this fix; they took 5.8 and 5.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 2655391 (F-242) is fully green, `ci` included. Its browser parts took 12 to 15 minutes of the 30 they may take.

- F-243, the app thrown away offline on a new day, P2 of critic round C-2 (2026-12-25): without a connection the open screen now stays, with what was typed in it, and the app starts the new day when the connection is back (test 5c9833f, fix c56ecb6).
  - The change is in `src/components/time-zone-cookie.tsx`, the one place that reloads for a new day. It now checks `navigator.onLine` and also listens for `online`. When the connection returns while the app is in the background, it waits until the app is looked at.
  - What a save would be filed under: offline nothing can be saved, and the reload comes as soon as the browser says it is online. This was reasoned from the code; no test presses a save at that moment.
  - Red proof in `docs/fix/red/F-243.txt`: four tests failed, for Food, Profile, Progress and a workout. The other two are guards that passed before the fix. `measure` does not count INT-05 or RES-02, so "4 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-243/`; one before and two after the fix were looked at.
  - For a critic: the reload when the connection returns drops what was typed on Profile or in a sheet, and it can come while someone is typing. A half-typed set is kept (F-035). F-246 may repair it for Profile and recipes. An app left open past 04:00 without ever leaving the screen now also reloads when a lost connection returns; before, it did not.
  - Not covered: a phone that says it is online before its network works, where the reload can still end on "Couldn't load this page"; Foods, recipes, Trends and Train, which use the same code; the new day itself after the reload, because the test server stays on the first day; a real phone and Safari.
  - Browser suite green in its two parts (606 and 127, sign-in counted in both), run on this fix; they took 5.8 and 5.1 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- Questions 17 and 18 (2026-12-25): the answers were added to this file by someone else while this run was going, and are committed as they were found. This run did not write them and did not act on them.

- CI, read on 2026-12-25: on c461fe1 (F-243) `checks`, `measure` and browser parts 1 and 3 are green; part 2 was still running when this run ended.

- F-251, a finished workout pressed on Train while offline, question 18 (2026-12-25): Train now stays open and says why, as with every other link (test 86b56f9, fix 2dd7b6e).
  - **For Kristian:** the message is "That page can't load while you're offline.", the one all other links show, and not the "No connection. Try again." quoted in the answer to question 18. "Like every other link" was followed. The wording is in one place, `stayWhileOffline` in `src/lib/offline.ts`.
  - The change is in `IntentLink` in `src/components/train-home.tsx`, which now builds on `ScreenLink`.
  - The approved test change: the F-034 test "a workout pressed offline that was never loaded shows a page of the app" is replaced by two F-251 tests, for a tap and for the keyboard. They expect the open screen and the message in place of the error page, and still check that the workout opens once the connection is back. The other F-034 tests are unchanged.
  - Red proof in `docs/fix/red/F-251.txt`: both tests failed. `measure` does not count INT-05 or RES-02, so "2 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-251/`; one before and one after the fix were looked at.
  - For a critic: a workout that was already fetched ahead could have opened offline before, and now does not. That is the choice made for all links in F-234 and F-240.
  - Not covered: a phone that says it is online while its network does not work, where the press still ends on "Couldn't load this page"; wide screens; a real phone and Safari.
  - Browser suite green in its two parts (607 and 127, sign-in counted in both), run on this fix; they took 5.9 and 5.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: c461fe1 (F-243) and 13f4dad (F-251) are fully green, `ci` included.

- F-244, a typed amount lost when the day of an entry changes, P3 of critic round C-2 (2026-12-25): the amount now survives, and Save sends the amount and a day that was just typed (test 84b9e67, fix 0e05c70).
  - The change is in `EntryDetail` in `src/components/log-screen.tsx`. When a day is chosen, or a typed day is sent, the entry moves as before. If its amount was changed but not saved, the sheet now stays open with the amount in it. The amount is not saved with the day, because Save was not pressed. With an unchanged amount the sheet closes as before.
  - Pressing Save while a typed day waits sends the amount first and then the day. If the first fails, the second is not sent. The sheet then stays open with the amount, and the Day field shows the stored day again.
  - The Day field is now read-only and no longer disabled while something is being saved, so it keeps the keyboard focus in a sheet that stays open.
  - Red proof in `docs/fix/red/F-244.txt`: four of the five tests failed; the fifth is a guard for an unchanged amount. `measure` does not count FRM-04 or RES-04, so "4 → 0" is the number of tests that failed.
  - The tests are in `e2e/saved.spec.ts` (second part of the suite), because they really save. Each one puts the entry back.
  - The tests were corrected three times before they were committed: how the order of day, month and year is found, how a row is found by its amount, and how the entry is put back. The red and the green proof were both taken again with the final tests.
  - Pictures in `docs/fix/shots/F-244/`; `day-chosen.png` was looked at before and after the fix. The other pictures in `after/` come from tests of F-172, F-237 and F-241 that ran along. They are clutter: runs may not delete files.
  - For a critic: a press on Edit amount or Save as food while a typed day waits probably does nothing but send the day, because leaving the field switches the button off. The sheet closes after that. This was read in the code, not tried. With the keyboard, Enter on Save is ignored while the day is still being sent; the amount stays, so a second press saves it.
  - Not covered: Save when the amount is stored and the move then fails; closing the sheet with an amount that was not saved, which drops it as before; Save as food with a changed amount; Save pressed by touch while a typed day waits; the dialog at 768 px and wider; a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (607 and 132, sign-in counted in both), run on this fix; they took 5.9 minutes each. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 6078060 (F-244) is fully green, `ci` included.

- F-245, the second press of a double click, P4 of critic round C-2 (2026-12-25): in a sheet, dialog or confirmation, a second press that hits something the first one put there is now ignored (test fbe2c8a, fix 71216af).
  - The change is one new component, `src/components/second-press.tsx`, mounted once in `src/app/layout.tsx`. A press is ignored when it comes within half a second of the last one, within 22 px of it, and lands on another control or on one whose words have changed. The background behind a sheet counts too. A button that stays the same takes every press, and so does a button somewhere else. Keys are never ignored.
  - Typing between the two presses ends the double click. Without that, Save pressed quickly after typing an amount did nothing; the F-244 tests found it, and a new test guards it.
  - It also repairs three faults of the same kind that the row does not name: a double click on Weigh in saved an unlikely weight without waiting for an answer to its question; one on Estimate stopped the estimate; and one on an entry closed its sheet again at 1440 px.
  - **For Kristian:** one older test was changed. The F-222 test in `e2e/weigh.spec.ts` pressed Weigh in and then Save anyway at once, at the same place, which is now a double click. It waits 600 ms before the second press. No assertion, limit or timeout changed.
  - Red proof in `docs/fix/red/F-245.txt`: 18 of the 24 tests failed. The other six are guards; among them is the add sheet at 390 px, where none of its first eight foods lies over a button of the next step. `measure` does not count INT-07, so "18 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-245/`; two before and three after the fix were looked at.
  - For a critic: the weigh-in sheet says "Tap again to save", and somebody who taps again within half a second has to tap once more. Each ignored press starts the half second again. A press that closes a sheet can still be followed by one on the page behind it, because only sheets, dialogs and confirmations are covered; menus are not. `useSecondPress` in `src/components/ui/drawer.tsx` (F-236) stays, for a press outside a dialog that got shorter.
  - Not covered: confirmations, which use the same code but have no test of their own; a real double tap on a phone, a screen reader and Safari.
  - Browser suite green in its two parts (631 and 132, sign-in counted in both), run on this fix; they took 6.4 and 5.4 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: fb160d7 (F-245) is fully green, `ci` included.

- F-246, edits on Profile and recipes lost at a tab press, P5 of critic round C-2 (2026-12-25): they are now kept in the browser and come back with the message "Your unsaved changes are back" and a Discard button (test bd0fb3c, fix 59cb1f1).
  - How saving works did not change: nothing is sent until Save, or the Back arrow of a recipe, is pressed.
  - `useKeptEdits` in `src/lib/kept-edits.ts` does it for both forms. `src/lib/kept.ts` stores it, and now also what `src/lib/set-draft.ts` keeps of a half-typed set. Where the browser refuses storage, it lasts until the app is closed.
  - The edits are dropped when they are saved, discarded or typed back, when the recipe is deleted, when the account is signed out or deleted, and when the server holds other values than when they were typed. Profile's edits also carry the user's id, so they never reach another account.
  - They also survive a reload, so the reload on a new day (F-243) no longer drops them.
  - **For Kristian:** (1) the message with Discard was chosen here; before, pressing a tab was a silent way to drop edits, and now something has to say that they are back. (2) One older test was changed: the F-172 test about signing out and deleting the account in `e2e/failed.spec.ts` turned Strict mode on after every load. It now does so only when it is off, because the switch comes back too. No assertion, limit or timeout changed.
  - Red proof in `docs/fix/red/F-246.txt`: 9 of the 14 tests failed; the other five are guards. `measure` does not count RES-04, so "9 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-246/`; both after the fix and one before were looked at.
  - For a critic: the message covers the title and the Back arrow for a few seconds on a phone, as other messages do. After it is gone, edits can only be undone by typing the old values. A sign-out that fails leaves the edits on screen but no longer kept, as with a set (question 17).
  - Not covered: the drop after deleting a recipe or an account and at an expired login (read in the code), an amount of an ingredient that is wrong or blank when the tab is pressed, edits in sheets, two windows on one form (the last one typed in wins), wide screens, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (643 and 134, sign-in counted in both), run on this fix; they took 6.5 and 6.1 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 9ce6128 (F-246) is fully green, `ci` included.

- F-247, a half-typed set lost to another set's form, P6 of critic round C-2 (2026-12-25): every form of a workout now keeps its own half-typed set (test a904bd9, fix e236e78).
  - The change is in `src/lib/set-draft.ts`. The key is still one per workout, but it now holds a list with at most one draft per form, the one typed in last at the end. After a reload that last one opens; the others are in their forms when these are opened.
  - A draft kept by the version before is read as a list of one, so it comes back after the update and no old key stays behind.
  - Cancel, saving and deleting a set drop only the draft of that form. Finish session, Done and deleting the session drop all of them. Drafts that no longer fit their set are dropped when the workout is opened.
  - Red proof in `docs/fix/red/F-247.txt`: four of the five tests failed; the fifth is a guard for the draft of the version before. `measure` does not count GYM-06, so "4 → 0" is the number of tests that failed. The F-035 tests pass unchanged.
  - Pictures in `docs/fix/shots/F-247/`; one before and one after the fix were looked at.
  - For a critic: nothing on screen says that another, closed form still holds a half-typed set. A new set that fails to save opens its own form over the one being typed in, as before; what was typed there is now kept. When the change of a set is saved while another form is already open, that other form seems to close, because `onSubmit` of the edit form calls `setEditing(null)` as it was when Save was pressed; its draft is kept. This was read in the code, not tried, and F-249 touches the same place.
  - Not covered: Finish session and Done with several drafts (read in the code), a unit switched with several drafts, two tabs on one workout, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (648 and 134, sign-in counted in both), run on this fix; they took 6.5 and 6.0 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 2d24ece (F-247) is fully green, `ci` included.

- F-248, the advice about the yield while a cooked weight is typed, P7 of critic round C-2 (2026-12-25): it now waits until typing has paused for 0.7 seconds, and the ingredients stay where they are meanwhile (test f232333, fix d8f0966).
  - The change is a new hook, `useRested` in `src/components/checked-input.tsx`, with the same pause as the field messages. `src/components/recipe-editor.tsx` reads the advice, "Cannot check the yield" and the raw weight from it. The grams per serving still follow every key.
  - Advice already on screen also stays until the next pause, so correcting a weight moves the page once at most.
  - The critic suggested showing it on leaving the field too. It does not, on purpose: the field is left as another button is pressed, and the page would move under that press. Enter does not bring it sooner either.
  - A stored weight, and one that was typed and not saved, bring their advice at once when the recipe opens.
  - Red proof in `docs/fix/red/F-248.txt`: three of the five tests failed; the other two are guards (the advice after a reload, and Save pressed right after typing). `measure` does not count FRM-04, so "3 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-248/`; one before and both after the fix were looked at.
  - For a critic: for up to 0.7 seconds the old advice stands beside a weight that is already right. Somebody who presses a button just as the pause ends can still have the page move under the press. The field messages do show on leaving the field and may move the page under a press; that was not tried.
  - Not covered: a stored weight that is far off when the recipe opens (read in the code), a wide screen, 200% text while typing, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (653 and 134, sign-in counted in both), run on this fix; they took 6.5 and 6.0 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 3c95cb6 (F-248) had `checks`, `measure` and browser parts 2 and 3 green; part 1 was still running at the end of this run, so read it again.

- F-249, Save on a set pressed twice, P8 of critic round C-2 (2026-12-25): while a changed set is being saved, its form is off and its button says "Saving" (test 40794c4, fix 2ccf93a).
  - The change is in `src/components/train-screen.tsx`. Save, Cancel, Delete and Warm-up are switched off, and the three fields can be read but not changed, so the keyboard focus stays where it was. When the save fails, everything comes back on with what was typed.
  - The card remembers which sets are being saved, not the form. So a form that is left for another one and opened again is still off, and the forms of other sets are not.
  - The fault suspected under F-247 was real and is repaired too: a finished save closed any other form opened meanwhile. It now closes only its own.
  - Red proof in `docs/fix/red/F-249.txt`: all seven tests failed. `measure` does not count INT-03 or INT-07, so "7 → 0" is the number of tests that failed.
  - Three tests let a save reach the local server; they save the set as it was, so the test data stays the same.
  - Pictures in `docs/fix/shots/F-249/`; one before and both after the fix were looked at. "Saving" is a little narrower than the tick and "Save", so the pair of buttons gets about 12 px narrower while it saves.
  - For a critic: Cancel is off too, so on a connection that never answers the form stays off until the request ends. Another form can be opened meanwhile. The fields look the same while they are off.
  - Not covered: Finish session, Remove and Delete session while a set is being saved, 200% text while saving, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (660 and 134, sign-in counted in both), run on this fix; they took 6.6 and 6.1 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 3c95cb6 (F-248) and 7c7a5a3 (F-249) are fully green, `ci` included.

- F-250, a message over the offline bar at 200% text, P9 of critic round C-2 (2026-12-25): a message now starts 8 px under the bar, however high the bar is (test b48f325, fix 038620b).
  - The observer in `src/components/offline-notice.tsx` that keeps room for the bar (F-233) now also puts its height in the CSS variable `--offline-bar` on the page. `src/components/ui/sonner.tsx` uses it while offline: the old distance of 4rem, or the bar plus 8 px when that is more.
  - Where the bar is lower than that, nothing moved: 64 px from the top at 100% text and 128 at 200%, at 390 × 844 and 844 × 390. Four tests guard this.
  - Red proof in `docs/fix/red/F-250.txt`: five of the nine tests failed, each with the message starting 29 px above the bar's lower edge. The other four are the guards. `measure` does not count this part of A11Y-06, so "5 → 0" is the number of tests that failed.
  - The tests were corrected twice before they were committed: the pointer now stays on the message, which was closing while it was measured, and one picture is taken earlier. The red proof was taken again after the first; after the second, only the test it changed was run again.
  - Pictures in `docs/fix/shots/F-250/`; one before and two after the fix were looked at.
  - For a critic: at 320 × 568 with 200% text, the bar and a four-line message together reach to about 390 px, above the bottom bar at about 440. On that size the word "Deleted" in the message with Undo breaks as "Delete" and "d"; that was so before this fix too.
  - Not covered: a message that comes up over an open sheet, several messages at once, a screen narrower than 320 px, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (669 and 134, sign-in counted in both), run on this fix; they took 6.6 and 6.1 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 260 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- Critic round 3 of phase C (2026-12-25), in `docs/fix/critic/C-3.md`. Nothing was fixed.
  - The red proofs are real: with `src/` put back to 76c76b5, 76 of the 96 tests for F-242 to F-251 failed, from all ten rows. The 20 that passed are guards. No test was weakened, and the baseline did not change.
  - Six problems were missed, R1 to R6, now rows F-252 to F-257. The worst: when two sets are sent on a slow connection and both fail, both are gone. R6 comes from our own fix F-246; R1 is what F-247 left open, and R4 what F-245 left open.
  - A seventh point is question 19, because the F-035 test asks for the behaviour.
  - Checked and not a fault: Add set pressed twice, really saved, stores one set.
  - `src/` and the tests did not change, so the suites were not run again. The test account was seeded again after the measurements, because some of them saved for real. Coverage and guard pass.

- CI, read on 2026-12-25: on b2400af (F-250) `checks` and `measure` are green; the three browser parts were still running when this run ended, so read it again.

- CI, read on 2026-12-25: b2400af (F-250) and 40d8071 (critic round 3) are fully green, `ci` included.

- F-252, a set lost on a slow connection, R1 of critic round C-3 (2026-12-25): every new set now has a draft of its own until it is saved, so a save that fails loses neither it nor the set after it (test e8acdda, fix 479323b).
  - `src/lib/set-draft.ts` tells new sets apart by an id and remembers which are on their way, failed or half typed. The form for a new set opens with the oldest one that waits.
  - A set that fails while the next one is typed in the same form does not replace it; the form, its values and the focus stay. The failed set comes after that one is saved, when no other form is open, or when Add set is pressed. In a form where nothing was typed it shows at once, as before.
  - After a reload the failed set comes first and the half-typed one next.
  - A save can arrive and only its answer be lost. On a reload `src/lib/sent-sets.ts` therefore compares the sent sets with the ones the server holds, and does not offer one that is there.
  - A half-typed new set now also comes back when the number of sets has changed meanwhile; before, it was dropped. A changed set still comes back only if the server's set is the same.
  - Red proof in `docs/fix/red/F-252.txt`: five of the six browser tests failed; the sixth is a guard. The five unit tests could not run without their file. `measure` does not count GYM-06 or RES-04, so "5 → 0" is the number of browser tests that failed.
  - Pictures in `docs/fix/shots/F-252/`; one before and two after the fix were looked at. `after/` also holds ten pictures of other rows' tests (`back-from`, `refused`, `reloaded`, `saving`), because that run was not limited to F-252 and a run may not delete files.
  - For a critic: after Cancel nothing says that a failed set still waits, until Add set is pressed. When the answer was lost but the set arrived, the form offers it until the page is reloaded, so it can be added twice; that was so before. While a later set is still being saved, the failed one may still show as a row in the table.
  - Not covered: a failed set that is changed and sent again while another is on its way, a unit switched with several drafts, leaving the workout while sets are being sent, two tabs, a real phone, a screen reader and Safari. Finish session still drops failed sets too (question 19).
  - Browser suite green in its two parts (673 and 136, sign-in counted in both), run on this fix; they took 6.6 and 6.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 265 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 22c1694 (F-252) is fully green, `ci` included.

- F-253, the phone's Back in Describe, R2 of critic round C-3 (2026-12-25): on every step after the first one in the three food sheets, Back now goes to the search, as the arrow in the sheet does (test 718b340, fix 0538853).
  - `Drawer` takes a new prop, `onStepBack`. While it is set, `useSheetBack` keeps a second history entry on top of the sheet's own, so Back takes the step first and the sheet next. `src/lib/sheet-back.ts` now also removes both entries when a sheet is closed from a step.
  - This covers Scan and the amount of a food too. Back on those closed the whole sheet before; now it goes to the search. Escape and a press outside work as before.
  - Describe keeps what was typed, as with its arrow. A label that was read is now kept after Back as well, with its corrections, and comes back when Label is pressed. The arrow still drops it, so there is a way to start a new label.
  - Red proof in `docs/fix/red/F-253.txt`: five of the seven tests failed; the other two guard that closing or the arrow leaves no extra history entry. `measure` does not count RES-04, so "5 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-253/`; one before and three after the fix were looked at.
  - For a critic: nothing on the search says that Describe or Label still holds something, and closing the sheet drops both (F-254). A label still being read when Back is pressed goes on being read, and a message that a label could not be read is still there when Label is opened again. Reloading the page on a step may leave two extra history entries, so the first presses of Back seem to do nothing; an open sheet already left one before. These were read in the code, not tried. Back in Create an exercise still closes its sheet.
  - Not covered: Back on Scan and on the amount of a food, a label reached from a scanned barcode, Back while a label is read or saved, a real phone and its Back gesture, a screen reader and Safari.
  - Browser suite green in its two parts (680 and 136, sign-in counted in both), run on this fix; they took 6.9 and 6.2 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 265 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 07930b6 (F-253) is fully green, `ci` included.

- F-254, what was typed in a sheet that closes by accident, R3 of critic round C-3 (2026-12-25): the sheet for editing a food and Describe now keep what was typed, and show it when they are next opened (test c23d7b4, fix adb1f64).
  - `useKeptEdits` takes `inSheet`. It then shows no message at the top of the screen, because a press there closes the sheet or does nothing. It returns the function that discards the edits instead, and the sheet shows it in a `KeptNotice` (`src/components/kept-notice.tsx`): "Your unsaved changes are back." with Discard. That stays until the edits are saved or discarded, so it is the way to drop them on purpose.
  - A food keeps its edits under its own id, so they come back when the same food is opened. They are dropped when the food was saved, deleted or changed elsewhere.
  - Describe keeps one draft for all meals and days, with the estimate, its weights and the corrected numbers. Closing it with its X keeps the draft too. A draft typed on another day says which day that was, because it would be added to the day that is open.
  - A photo is too large to keep. The notice says that it was not kept.
  - Red proof in `docs/fix/red/F-254.txt`: all ten tests failed. The two tests that press Discard, at two widths each, were corrected afterwards, because they looked for the button inside the words; the corrected ones were not run on the old code. `measure` does not count RES-04, so "10 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-254/`; one before and three after the fix were looked at.
  - After the browser suite only a comment and the layout of the options in `src/lib/kept-edits.ts` changed; type check, lint and `check:ui` were run again, the browser suite was not.
  - For a critic: nothing on the search or in My foods says that a draft or an edit waits. A photo without any words is lost without a word. Discard in Describe leaves a photo that was added after the draft came back. A food's edits do not name the account, so after a login that ran out they could show for another user who sees the same food; signing out removes them. These were read in the code, not tried.
  - Not covered: 200% text and the other themes with the notice in sight, a drag down on a phone, a food deleted with kept edits, a real phone, a screen reader and Safari. A label that was read and Create an exercise are still lost when their sheet closes; that is the new row F-258. The amount of a food, the amount of an entry, New recipe and the weigh-in hold one or two fields each and are not kept either.
  - Browser suite green in its two parts (688 and 138, sign-in counted in both); they took 6.9 and 6.6 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 265 pass, type check and `check:ui` clean, lint 0 errors on `src`, `e2e` and `scripts`, coverage and guard pass.

- CI, read on 2026-12-25: 2857af9 (F-254) is fully green, `ci` included.

- F-255, the second press behind something that has just closed, R4 of critic round C-3 (2026-12-25): when a press closes a sheet, a confirmation or a menu, a second press at the same place within half a second is now ignored, whatever lies behind (test a73467e, fix 11593a4).
  - The change is in `src/components/second-press.tsx` only. Each press remembers whether a sheet or menu was open when it was made. If one was, the second press is dropped as soon as it hits another control, and no longer only when that control is in a pop-up.
  - Another place can be pressed at once, and the same place half a second later. Two guards check this.
  - It also covers two cases that the row does not name, both found by the new tests. A double click on a theme in the Appearance menu opened "Delete your account?" at 390 px. A double click beside a sheet or menu closed it and pressed the page behind, such as Train.
  - Red proof in `docs/fix/red/F-255.txt`: 16 of the 22 tests failed. The other six are the two guards and four places where nothing lay behind the button. A test that was wrong was taken out before the commit; the file says which. `measure` does not count INT-07, so "16 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-255/`; three before and two after the fix were looked at.
  - The delete of an entry is sent when the page closes, even while requests are held back. A test that presses Delete has to press Undo before it ends, or the seeded day runs out of entries.
  - For a critic: lists to choose from (muscle group, equipment) and the hint on Profile use the same code but have no test. A press that closes a form in the page itself, such as Cancel on a set, is not covered, because that is not a pop-up. A press that opens another screen is not covered either. An ignored press on a touch screen may still show the button behind as pressed for a moment.
  - Not covered: confirmations, a real double tap on a phone (the tests use a mouse), a screen reader and Safari.
  - Every browser spec is green on this fix, run in three parts instead of two: `double-click desktop toast offline edits focus` (362), the rest of the first list with `double-click` again (395), and the second list (138), sign-in counted in each. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 265 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI, read on 2026-12-25: on c044631 (F-255) `checks`, `measure` and parts 2 and 3 of the browser suite are green; part 1 was still running when this run ended.

- F-256, a set without load or reps, R5 of critic round C-3 (2026-12-25): the set form now says "Enter the load" or "Enter the reps", and marks the field, once a blank field was left or Enter was pressed (test 50c8a24, fix 88b9ef6).
  - It uses the rule of the other forms, `useChecked`, in `SetForm` in `src/components/train-screen.tsx`. A field that was emptied to type again gets no message while it has the focus.
  - Enter names everything that is missing. Leaving a field also names a blank one before it, so a load that was skipped, or that came back blank after a reload, is named too. Nothing is named until something was typed or Enter was pressed.
  - After a field is left the message waits 0.3 seconds. It pushes the buttons down, so without the wait a press on Cancel that also leaves the field could miss.
  - A blank load where body weight is allowed, and a blank "Reps left", get no message.
  - Red proof in `docs/fix/red/F-256.txt`: four of the six tests failed; the other two are guards. `measure` does not count FRM-04, so "4 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-256/`; one before and two after the fix were looked at.
  - For a critic: the other forms show such a message at once when a field is left, so a press on a button below it might miss there; this was read in the code, not tried. A press held longer than 0.3 seconds can still miss in the set form.
  - Not covered: an exercise that was never done before, whose form opens blank, a load in kg, 200% text with these two messages, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (716 and 138, sign-in counted in both), run on this fix; they took 7.2 and 6.2 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 265 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: c044631 (F-255) and 3f24026 (F-256) are fully green, `ci` included.

- F-258, a label that was read and a half-made exercise, the rest of R3 of critic round C-3 (2026-12-25): both are now kept when their sheet closes, and shown with a `KeptNotice` when they are next opened (test 068c0de, fix fe3f0f6).
  - A label is kept with its corrections, in all three food sheets. One read for a barcode is kept under that barcode: scanning another one starts empty and loses nothing.
  - The Label button brings back a waiting label, one without a barcode first, then the lowest barcode (`firstKept` in `src/lib/kept.ts`). Discard behind Label goes on without that barcode, so the next photo is not saved for a packet that is no longer at hand. After a scan, Discard keeps the barcode.
  - The arrow in the sheet still drops a label for good, as F-253 left it.
  - Create an exercise keeps the name and both lists. The phone's Back and the arrow there go to the search, and neither drops anything.
  - Red proof in `docs/fix/red/F-258.txt`: seven of the nine tests failed; the other two are guards. `measure` does not count RES-04, so "7 → 0" is the number of tests that failed.
  - One test was corrected before it was committed: at 390 px the step fills the screen, so there is no outside to press. The red proof was taken again after that.
  - Pictures in `docs/fix/shots/F-258/`; three after the fix were looked at, none from before. In `before/`, `exercise-1440.png` is from the first red run, after a press outside, and the others are from the last one.
  - For a critic: a photo still being read when the sheet closes is lost, and so is a message that a label could not be read. A kept exercise comes back even when another name was just searched, and Discard then puts the searched name in. Back in Create an exercise empties the search, as before. Nothing on the search says that a label or an exercise waits. A label whose barcode was saved some other way since stays kept until Label is pressed. These were read in the code, not tried.
  - Not covered: Discard after a scan, two labels waiting at once, a drag down on a phone, signing out (it clears by the same prefix as F-246), 200% text and the other themes with the notice in sight, a real camera, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (725 and 138, sign-in counted in both), run on this fix; they took 7.3 and 6.6 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 265 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: on b867df1 (F-258) `checks`, `measure` and parts 2 and 3 of the browser suite are green; part 1 was still running when this run ended.

- F-257, a lasting way to discard edits that came back, R6 of critic round C-3 (2026-12-25): Profile and a recipe now show a "Discard changes" button near Save for as long as edits that came back are neither saved nor discarded (test 413a609, fix 07fe48c).
  - `useKeptEdits` now returns the function that discards the edits on whole screens too, not only in sheets. The button is `DiscardChanges` in `src/components/kept-notice.tsx`. The message at the top stays as it was, because the F-246 tests ask for it.
  - For Kristian: this is a new control. On Profile it stands to the left of Save, on a recipe below the row with Save. It is not there while somebody types for the first time, only after edits came back.
  - The places were chosen for a double click: once the button has gone, only Save (then switched off) or a line of text lies under the second press.
  - Red proof in `docs/fix/red/F-257.txt`: all eight tests failed. `measure` does not count RES-04, so "8 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-257/`; five after the fix were looked at, none from before. They showed the button wider than its card on Profile at 360 px and 200% text, which the first version of the test missed. The button now breaks its words over two lines, and the test checks the card too.
  - For a critic: on a recipe at 360 px and 200% text, the row with Save, Duplicate and Delete runs off the right of the screen. Our change did not cause that; it was seen in `recipe-large-text.png` and not measured. For the first seconds both the message and the button offer to discard. A recipe's button is far below the fields on a phone.
  - Not covered: Discard after a save that failed, the other themes, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (733 and 138, sign-in counted in both), run on this fix; they took 6.3 and 6.5 minutes, the first with 8 workers. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 265 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: b867df1 (F-258) is fully green, `ci` included. On c7d2d06 (F-257) `checks` and `measure` are green; the three browser parts were still running when this run ended.

- Critic round 4 of phase C, the last one (2026-12-25), in `docs/fix/critic/C-4.md`. Nothing was fixed.
  - The red proofs are real: with `src/` put back to b2400af, 56 of the 68 browser tests for F-252 to F-258 failed, from all seven rows. The 12 that passed are guards. No test was weakened, and the baseline did not change.
  - Seven problems were missed, S1 to S7, now rows F-259 to F-265. The worst: on a slow connection a described food can be added twice (F-259), a set whose answer was lost is offered again and stored twice (F-260), and after a login ran out the next account sees what was typed in Describe (F-261).
  - F-259, F-261, F-263 and F-264 come from our own fixes F-254 and F-258. F-265, a recipe's buttons at 200% text, belongs to phase D with the others of its kind.
  - Checked and not a fault: a workout left while a set is on its way shows that set once and offers nothing.
  - `src/` and the tests did not change, so the browser suite and the measurement were not run again. The test account was seeded again, because some measurements saved for real. `npm test` 265 pass; coverage and guard pass.

- F-259, a food or an exercise saved twice, S1 of critic round C-4 (2026-12-25): a described food, a label and a new exercise are now sent once, also when their sheet is closed and opened again before the answer (test d4f3e3d, fix 97d2b0a).
  - The form that is opened again shows what was sent, with its button off and reading "Adding", "Saving" or "Creating", and no offer to discard. If the save fails, the button works again and the notice comes back. If it succeeds, the form goes on as if the sheet had never been closed.
  - The shared part is `useKeptSave` in `src/lib/kept-edits.ts`. It remembers outside the forms what is on its way, and gives the answer to the form that is there by then.
  - When the sheet stands on the search by then, the search stays as it is and a message says what was saved. Before, the old form sent the sheet to another step or emptied the search. A label saved after its sheet was closed gets the message "Saved ...", which is new.
  - Red proof in `docs/fix/red/F-259.txt`: all twelve tests failed. `measure` does not count INT-07 or RES-04, so "12 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-259/`; one before and three after the fix were looked at.
  - For a critic, read in the code and not tried: after a reload while a save is on its way, the draft is offered again and can be sent twice, because the memory of it ends with the page. What is changed in the reopened form while it is on its way is dropped when the save succeeds, as in a form that was never closed. An amount being added when the sheet is closed (`QtyStep`) still sends a reopened sheet back to an empty search. A new exercise closes a sheet that was opened again, whatever step it is on. The edits of a food can be sent twice, which stores the same numbers twice, and closes the sheet of another food opened since.
  - Not covered: a label for a barcode, leaving the screen while a save is on its way, a wide screen, the other themes, 200% text, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (745 and 138, sign-in counted in both); they took 6.6 and 6.1 minutes. After the first part one line in the exercise form and a name in the label form changed; `edits` (50) and the second part ran on the final code, the rest of the first part did not. The changed line, which puts the searched name back in a reopened form, has no test. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 265 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: c7d2d06 (F-257) and 104d4ea (critic round 4) are fully green, `ci` included.

- F-260, a set that arrived although its answer was lost, S2 of critic round C-4 (2026-12-25): the form still offers such a set, but sending it again no longer stores it twice (test f1ff1e1, fix 47067bb).
  - A set that is sent again with the same numbers carries `SentAgain` (`src/lib/sent-sets.ts`): how many sets the exercise had at the first try, and how many equal ones since then are not this one. `logSet` compares that with the stored sets before it adds one. If the set is there, nothing is added and the message says "That set was already saved", which is new.
  - The form is not closed by itself, because the F-252 test expects it right after the failure.
  - `logSet` is a server action, so this is the one part outside the screens. The database did not change (R8), and there is no extra request.
  - A draft now keeps its last try while its numbers are changed, so changing them and changing them back is recognised too. With other numbers it is stored as a set of its own, beside the first one.
  - Red proof in `docs/fix/red/F-260.txt`: three of the five browser tests failed; the other two are guards. The two unit tests could not run without their function. `measure` does not count GYM-06 or INT-07, so "3 → 0" is the number of browser tests that failed.
  - Pictures in `docs/fix/shots/F-260/`; both were looked at.
  - For a critic, read in the code and not tried: Add set on the offered set, with its numbers corrected, leaves the first one in the table as well, and nothing says so. If a set was deleted between the two tries, the count from the first try is too high and the set can be stored twice. An equal set that was saved before the first try, but is still remembered because another one failed, counts as one of the others, so the set can be stored twice then as well. With loads in kg, a suggestion that changed in between can give a load that differs by a fraction, which is not recognised. If the first request is still being handled when the second arrives, both are stored.
  - Not covered: a load in kg, a reload between the two tries with changed numbers, two tabs, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (745 and 143, sign-in counted in both), run on this fix; they took 6.5 and 6.8 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.

- CI, read on 2026-12-25: on f0c19db (F-259) `checks`, `measure` and parts 2 and 3 of the browser suite are green; part 1 was still running when this run ended.

- F-261, what the last account typed after its login ran out, S3 of critic round C-4 (2026-12-25): when another account signs in, everything the last one typed and did not save is dropped before a screen can show it (test a6014da, fix c357ee3). The same person who signs in again still finds it all.
  - The browser notes whose drafts it holds, by account id, under `kept-by` in its storage (`keepOnlyFor` in `src/lib/kept.ts`). `KeptOwner` in the root layout compares that with the account of the page. This covers every way to sign in, because each one loads the whole page.
  - The layout reads the account from the login cookie in `src/lib/claimed-user.ts`, without asking the database. The token is not verified there, so nothing about access may depend on it. It is a file of its own because runs may not edit `src/lib/supabase/`. Signing in and the proxy did not change (R8).
  - Drafts from before this version have no owner. The first account that opens the app after the update takes them over, so nobody loses a half-typed set to the update.
  - Red proof in `docs/fix/red/F-261.txt`: one of the two tests failed, with all seven kinds of draft left behind; the other is a guard. `measure` does not count RES-04, so "1 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-261/`; both were looked at.
  - For a critic, read in the code and not tried: a tab of the first account that is still open while the second signs in in another tab can keep typing, and what it keeps then counts as the second account's. The browser's Back to a page of the first account was not looked at. The cookie for the open workout is not cleared by another login, so Train may point the next account at a workout that is not theirs.
  - Not covered: signing in by an email link or by creating an account, a browser that refuses storage, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (747 and 143, sign-in counted in both), run on this fix; they took 7 minutes each. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: f0c19db (F-259) is fully green, `ci` included. On 369f39a (F-260) `checks`, `measure` and parts 2 and 3 of the browser suite are green; part 1 was still running when this run ended.

- F-262, the press that misses below an emptied field, S4 of critic round C-4 (2026-12-25): the first press on a button now works, and the message comes up once that press has landed (test 1aa1cf9, fix 03f0269).
  - The shared part is `afterPress` in `src/lib/after-press.ts`. It runs at once when nothing is being pressed, so Tab and Enter still name a fault without a wait. During a press it waits for the release and its click.
  - The critic suggested the 0.3 seconds of the set form (F-256). A press that is held longer still missed there, so the set form uses `afterPress` too, and its timer is gone.
  - `useChecked` covers every field with a message. The messages that come after a pause in typing, and the advice about the yield, wait for the press as well.
  - Red proof in `docs/fix/red/F-262.txt`: all eleven tests failed, for a click, a long press and a tap. `measure` does not count FRM-04 or LAY-13, so "11 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-262/`; one before and two after the fix were looked at. They are 1600 px tall, because the tests show the field and the button together.
  - For a critic, read in the code and not tried: a message that is due between a finger's touch and its release can still move the page, because a tap reports its press only at the end.
  - Not covered: the other forms by a press of their own, a wide screen, 200% text, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (758 and 143, sign-in counted in both), run on this fix; they took 7.1 minutes each. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 369f39a (F-260) is fully green, `ci` included. On 86e8041 (F-261) `checks`, `measure` and parts 2 and 3 of the browser suite are green; part 1 was still running when this run ended.

- F-263, Discard in Describe while an estimate runs, S5 of critic round C-4 (2026-12-25): Discard now stops the estimate as well, so its answer no longer fills the emptied form (test b3278fd, fix 1934198).
  - The fix is in `CustomStep` in `src/components/add-sheet.tsx`: Discard calls `discardInFlight`, as Stop and a new photo already did.
  - The label step was read and does not have this fault: its Discard shows only once the label was read, and nothing is running then.
  - Red proof in `docs/fix/red/F-263.txt`: the one test failed, with "Rice bowl" and 260 calories in the discarded form. `measure` does not count RES-04, so "1 → 0" is the number of tests that failed.
  - Pictures in `docs/fix/shots/F-263/`; both were looked at.
  - For a critic, read in the code and not tried: a photo added after the words came back stays when they are discarded, and so does the message of an estimate that failed.
  - Not covered: a wide screen, the other themes, 200% text, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (759 and 143, sign-in counted in both), run on this fix; they took 7.1 and 7 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 86e8041 (F-261) is fully green, `ci` included. On 60a4761 (F-262) `checks`, `measure` and parts 2 and 3 of the browser suite are green; part 1 was still running at the last look.

- F-264, a photo without words, S6 of critic round C-4 (2026-12-25): a photo added in Describe is now still there when the sheet is opened again, with or without words (test c818dde, fix 88947d8).
  - The photo stays in memory only (`keepPhoto` and `keptPhoto` in `src/lib/kept.ts`), because it is too large for the browser's storage. `forgetKept` and `forgetAllKept` drop it, so saving, Discard and signing out do too.
  - After the page was loaded again the photo is gone, and the notice says "The photo you added was not kept.", also without words. It stays until Discard, or until another photo is added.
  - Discard now takes away a photo that was added since the words came back, which F-263 had left open. A photo that is still being read when Discard, Remove or Close is pressed no longer turns up afterwards.
  - Red proof in `docs/fix/red/F-264.txt`: six of the seven tests failed; the one about signing out is a guard. `measure` does not count RES-04, so "6 → 0" is the number of tests that failed.
  - One test was corrected before it was committed: it closed Describe with Escape, which by design does not close it. It uses the phone's Back now, and the red proof was taken again after that.
  - Pictures in `docs/fix/shots/F-264/`; one before and all three after the fix were looked at. `photo-gone.png` has no picture before, because the old code failed the test ahead of it.
  - For a critic, read in the code and not tried: a photo still being read when the sheet closes is lost without a word. With two tabs, a draft written in one can come back in the other beside a photo of that other tab. The message that a file could not be opened stays after Discard. An open tab holds the photo in memory until it is saved, discarded or loaded again.
  - Not covered: the photo's memory itself after signing out (the test sees only that Describe is empty), a large photo from a real camera, 200% text, the other themes, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (766 and 143, sign-in counted in both), run on this fix; they took 7.4 and 7.1 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 60a4761 (F-262) is fully green, `ci` included. On 1b1f202 (F-263) `checks`, `measure` and parts 2 and 3 of the browser suite are green; part 1 was still running at the last look.

- CI, read on 2026-12-25: 1b1f202 (F-263) and 5e9590f (F-264) are fully green, `ci` included.

- F-124, deleting a recipe from the list (2026-12-25): while it is being deleted, its row says "Deleting" with a spinner, and can be neither opened nor deleted again (test df02d41, fix 253d41f). The first row of phase D.
  - The change is in `src/components/recipe-list.tsx`: each row is a component of its own, `RecipeLine`, that knows whether it is being deleted, so the other recipes stay on.
  - A double click on Delete in the question also sent two requests, because the question still takes a press while it fades out. The second one is now ignored.
  - A delete that fails says why, and the row comes back on. That message was there before.
  - Red proof in `docs/fix/red/F-124.txt`: all four tests failed. `measure` does not count INT-03 or INT-07, so "2 → 0" is the two review rules, shown by the tests.
  - Pictures in `docs/fix/shots/F-124/`; one before and two after the fix were looked at.
  - A recipe can be swiped with a finger only. With a mouse the browser drags the link itself, so on a desktop a recipe is deleted on its own page. `swipeLeft` in `e2e/press.ts` therefore uses touch events. `holdSaves` moved there from `e2e/set-form.spec.ts`, unchanged.
  - For a critic, read in the code and not tried: the confirmations for a food, the account, a session, an exercise and an ingredient do not ignore a second press, so a double click there probably sends two requests as well. The place to repair them all is `ConfirmAction` in `src/components/confirm-action.tsx` and the question in `recipe-editor.tsx`; that would be a new row, F-266. Also, if the keyboard focus is on a recipe's row when it goes, nothing takes it over; on a recipe's own page the Save button says "Saving" while the recipe is being deleted.
  - Not covered: two recipes deleted at once, 200% text, the other themes, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (769 and 144, sign-in counted in both), run on this fix; they took 6.8 minutes (ten workers) and 7.3. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: on 9d3797f (F-124) `checks`, `measure` and parts 2 and 3 of the browser suite are green; part 1 was still running at the last look.

- F-050, the chosen theme in the Appearance menu (2026-12-25): it has a check mark now, its words are as heavy as the others, and it is marked as chosen for screen readers, `role="menuitemradio"` with `aria-checked` (test 823a283, fix ebea7c3).
  - The change is in `src/components/theme-toggle.tsx`, which uses `DropdownMenuRadioGroup` and `DropdownMenuRadioItem` now.
  - The check mark of a `DropdownMenuRadioItem` moved from the right end to before the words (`src/components/ui/dropdown-menu.tsx`). On the right it needs more room at 200% text than the F-048 test allows, and on a phone it would be far from its word. The meal menu of the add sheet uses the same item, so its check mark moved too; Kristian has not seen that yet.
  - The check mark is 4 px from the edge and 4 px from the icon at normal text. With more, the menu is 2 px too wide at 1024 px and 200% text, and slides away from its row.
  - The unused `inset` of `DropdownMenuRadioItem` is gone, because its padding would lie under the check mark. That took one use off the list of allowed off-scale spacing; 86 are left.
  - Three older tests (F-045, F-048 and F-255) looked for the role `menuitem`. They accept both roles now; no assertion changed.
  - Red proof in `docs/fix/red/F-050.txt`: all three tests failed. `measure` does not count SHP-08, TYP-05 or USA-01, so "3 → 0" is the three review rules, shown by the tests.
  - Pictures in `docs/fix/shots/F-050/`; one before and three after the fix were looked at. The check pictures and `addsheetmenu-100.png` have no picture before: the old code failed the tests ahead of the first, and the last was only taken after.
  - For a critic, seen in a picture and not measured: at 200% text on a phone "Strawberry matcha" takes two lines.
  - Not covered: the check mark with "System" chosen in each theme, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (772 and 144, sign-in counted in both), run on this fix; they took 5.3 minutes (ten workers) and 6.6. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 9d3797f (F-124) and ea0e571 (F-050) are fully green, `ci` included. Part 1 of the browser suite took 26 and 28 minutes there, close to the limit of 30; see "Next", point 1.

- F-057, Delete beside a safe button (2026-12-25): on a recipe, Profile, an entry, a weigh-in and in the sheet for editing a food, Delete now has a row to itself, at least 12 px from every other button, and says what it does in words (test 9db5acb, fix f247a82).
  - The run before this one was cut off before it committed. It left the tests, the fix, the red proof, the pictures and the lower baseline. This run read all of it, kept it, and ran every check again. The suite then showed a fault in that fix: with two rows of buttons pinned in the entry sheet, a phone on its side at 200% text left no room for the meals and the day (F-208 and F-211 failed).
  - Repaired as in the sheet for editing a food: the whole entry sheet is one scrolling box now, with `sheet-scroll` and `sheet-actions`. On an upright phone the buttons stay pinned; on a screen at most 450 px high they come after the last figure. `scroll-pt-4` is there because a browser that moves the focus to a date field shows only its digits.
  - Recipe: the red block in the row of Save is now "Delete recipe" in red words, below the note under Save. It is 32 px down, so that it does not slide to where "Discard changes" was once that has gone (F-257); two tests guard this.
  - Profile: "Delete my account" is a card of its own. The loading screen is 14 px taller for it.
  - Entry: Delete stands under Edit amount, so the sheet is 56 px taller. Weigh-in: Delete stands under Save, with words and in red; it was a grey icon beside it. A food: 12 px under Save changes, where it was 4. The review did not name that last one.
  - One older test was changed: the F-046 test in `e2e/desktop.spec.ts` lists the cards of Profile, and "Delete my account" is one of them now. No assertion, limit or timeout changed.
  - Red proof in `docs/fix/red/F-057.txt`: all five tests in `e2e/targets.spec.ts` failed; the two in `e2e/edits.spec.ts` are guards. `measure` does not count INT-02, LAY-08, USA-05 or VIS-10, so "9 → 0" is the review's rows about Delete, shown by the tests. A11Y-06 on the entry sheet fell from 8 to 5.
  - **Not repaired, though the review put them in the same rows:** the 1 px between a recipe's "Ingredients" heading and its rows, the rate's right edge on Profile (both LAY-08), and the filled Gain and lb buttons that are as strong as Save on Profile (VIS-10). They are not about Delete and were not measured again. A critic round should judge them.
  - Pictures in `docs/fix/shots/F-057/`; ten after the fix and one before were looked at. The ones in `after/` with 100, 200 or 740 in their name come from the F-208 and F-211 tests and have no picture before.
  - For a critic: on a phone on its side the entry sheet now opens without Edit amount or Delete in view; at 740 × 360 and 200% text nothing is cut by the edge to hint that more follows. Not measured: "Delete this set" in a workout keeps its place, 8 px or more from Warm-up and Cancel (F-042).
  - Not covered: 200% text in these tests (the F-208, F-213 and F-046 tests open some of these places), themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (779 and 144, sign-in counted in both), run on the final code; they took 7 and 7.3 minutes. `measure --save` gave 1 lower and 0 new on top of the drop of the run before. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
  - `.github/workflows/ci.yml` now runs the browser suite in five parts, each with its own database. The limit of 30 minutes did not change.

- CI, read on 2026-12-25: 5b19971 (F-057) is fully green, `ci` included. Its five browser parts took 14, 16, 16, 8 and 12 minutes.

- F-058, the last button of a confirmation (2026-12-25): Delete, Remove, Discard and "Delete account" are pale red with red words now, no longer filled like a main action (test 39a0b22, fix b2d9b18).
  - The change is in `ConfirmAction`, which every confirmation but one shares, and in the question on a recipe's own page. Cancel, the order of the buttons and where the focus starts did not change.
  - The `destructive` variant of `Button` was too faint for this: 3.4 to 4.3 where 4.5 is needed. Its words are now 20% nearer to the text colour, and its fill under a mouse is lighter (15%, and 25% in dark; it was 20% and 30%). Nothing else in `src/` uses that variant. No colour of the theme changed.
  - Red proof in `docs/fix/red/F-058.txt`: all seven tests failed. They cover a food, a recipe from the list and from its page, an ingredient, the account, a session and an exercise, in three themes, at rest, under a mouse and with the focus ring. `measure` does not count these rules, so "11 → 0" is the review's rows about the confirm button, shown by the tests.
  - **Not repaired, though the review put them in the same rows:** on a recipe, the trash buttons of the ingredients are grey while "Delete recipe" is red (COL-04), and the amounts of the ingredients start at different places (VIS-03). They were not measured again. A critic round should judge them.
  - Pictures in `docs/fix/shots/F-058/`; one before and four after the fix were looked at.
  - Not covered: "Discard this session?" (the same component, not opened in a test), 200% text with the new colour, a real phone, a screen reader and Safari. Kristian has not seen the pale red yet.
  - Browser suite green in its two parts (786 and 144, sign-in counted in both), run on this fix; they took 6.9 and 7.1 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: f79171f (F-058) is fully green, `ci` included. Its slowest browser part took 16 minutes.

- F-059, recent foods before anything is typed (2026-12-25): Add ingredient lists the eight foods logged last, and Save a food the eight saved last (test 3897fe6, fix 21a3761).
  - Add ingredient: under "Recent", newest day first, taken from the last 60 entries. The recipe itself and the foods it already has are left out. The recipe's page reads those entries in one more query, beside the ones it had.
  - Save a food: under "Recently saved". It lists what is already in My foods, not what was logged, because a food that is logged is saved already, or belongs to the shared catalog and cannot be saved again. Pressing one opens it for correction, as pressing a search result there did before. Recipes are left out. Kristian has not seen this choice yet.
  - Shared: `recentFoods` in `src/lib/food.ts` and `withLogged` in `src/lib/catalog.ts`; Food uses both now, with the same result as before. A food from Health Canada or Open Food Facts that another account added first, but that was logged here, can now also be found in Add ingredient by searching.
  - An account that saved nothing still gets "Search your foods" in Save a food; a test guards it.
  - Red proof in `docs/fix/red/F-059.txt`: seven of the eight tests failed; the eighth is that guard. `measure` does not count USA-06, so "2 → 0" is the review's two rows, shown by the tests.
  - Pictures in `docs/fix/shots/F-059/`; three after the fix and one before were looked at.
  - For a critic, read in the code and not tried: searching for a recipe in Save a food and pressing it opens the sheet for correcting a food, although the server refuses to change a recipe there; it was so before. If the query for recent entries fails, the whole recipe page shows the error page, as with its other queries.
  - Not covered: Add ingredient for an account that logged nothing, a food logged from another account's catalog row, 200% text and the other themes in the new tests (`measure` opens both sheets in every theme and at 200%), a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (794 and 144, sign-in counted in both), run on this fix; they took 7.1 and 7.2 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: e46e946 (F-059) is fully green, `ci` included. Its slowest browser part took 18 minutes.

- F-062, the words on the 404 page (2026-12-25): an unknown address now says "Page not found. The link may be mistyped or out of date." (test ef3671b, fix d795b47).
  - A recipe, a session or an exercise that is not there has a page of its own: "Recipe not found. It may have been deleted, or the link may be mistyped.", with a button to Recipes, and to Train for the other two. The app cannot tell the two causes apart, so the words name both. They used to share the 404 page and its button to Food.
  - All four use `src/components/missing.tsx`. Kristian has not seen the words yet.
  - The padding of 96 px, which is off the scale, became a least height of 320 px, so the list in `off-scale.json` is one use shorter (85). The words of the 404 page stand 9 px lower than before.
  - Red proof in `docs/fix/red/F-062.txt`: all six tests failed. `measure` does not count CNT-07 or USA-09, so "2 → 0" is the review's two rows, shown by the tests.
  - Pictures in `docs/fix/shots/F-062/`; one before and two of the final ones were looked at.
  - Not covered: a recipe or session deleted on another device while its page is open here, 200% text and the other themes on the three new pages (`measure` opens only `/no-such-page` in every theme and at 200%), a real phone, a screen reader and Safari. The browser titles are F-139 and the missing app name is F-122.
  - Browser suite green in its two parts (800 and 144, sign-in counted in both), run on the final code of F-062 and F-266; they took 7.2 minutes each. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- F-266, a browser test that deleted test data for good (2026-12-25): found because two F-059 tests failed in the first full run for F-062 (record cb41187, repair af6a124). The app was not at fault.
  - "F-241 a typed day is dropped by Delete" in `e2e/field-errors.spec.ts` deleted the first food entry of the last day and ended without Undo. The app sends a waiting delete when the page closes, and that sometimes got past the test's block on saves. The recent foods then lacked that entry.
  - Red proof in `docs/fix/red/F-266.txt`: after 16 runs of that test, two entries were gone and the F-059 test failed. After the repair, the same 16 runs left them all, and the F-059 tests passed.
  - The test now presses Undo before it ends. No assertion, limit or timeout changed.
  - The other tests that press Delete on an entry or a weigh-in were read only in part; F-020 and F-255 press Undo.

- CI, read on 2026-12-25: ef5e570 (F-062 and F-266) is fully green, `ci` included. Its slowest browser part took 18 minutes.

- F-068, Train at 320 px (2026-12-25): already repaired by F-028 (68cb239), so nothing in `src/` changed. All 27 screens and sheets are 320 px wide on a 320 px phone. The row stays `open` until Kristian answers question 20.
  - Four guard tests in `e2e/spacing.spec.ts` check it. With the old row of buttons put back by hand, two of them failed: Train and "Which day?" were 342 px wide. The review measured 322.

- F-069, the bottom bar over the focused control (2026-12-25): a control reached with Tab now stops above the bottom bar (test 5e95c7f, fix 0f4f179).
  - The change is in `src/app/globals.css`: `scroll-padding-bottom` on the page below 768 px, as high as the bar plus 4 px for the focus ring. It is in rem, so it grows with the text as the bar does. Whoever changes the height of the bar must change it too; the tests at 200% text notice when it is too small.
  - Privacy and terms had a second cause: they ended too early to scroll their last link clear of the bar, by keyboard or by finger. They now use `BAR_ROOM` (`src/lib/ui.ts`), the room every other screen keeps. Their top padding went from 40 to 32 px, which is on the scale, so the list in `off-scale.json` is three uses shorter (82).
  - Red proof in `docs/fix/red/F-069.txt`: 15 of the 21 tests failed. The other six are guards: month, recipes, trends, exercise and the 404 page, and Profile beside the desktop rail. `measure` does not count LAY-09, so "5 → 0" is the review's rows, shown by the tests. They also found log, recipe, train and privacy.
  - Pictures in `docs/fix/shots/F-069/`; two before and five after the fix were looked at.
  - For a critic, seen in the pictures and not measured: at 200% text on a 320 px screen the bottom bar cuts "Profile" to "Profi". The test's browser takes 15 px of that width for a scrollbar, which a phone does not.
  - Not covered: Tab with the offline bar and the bottom bar both showing, recipe, train and privacy at 200% text, themes other than the system's, a phone with a home indicator, a real phone and Safari.
  - Browser suite green in its two parts (825 and 144, sign-in counted in both), run on this fix; they took 7.4 and 7.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 1d03adb (F-069 and F-068) is fully green, `ci` included. Its slowest browser part took 17 minutes.

- F-074, the top of Food at large text (2026-12-25): the day, Today, Next day and the three tool buttons stay on screen and keep their words inside (test d6994f3, fix 979348b).
  - The three tools share a row as wide as they need and wrap when they no longer fit, so at 200% text they stand below each other. In the header, Today and Next day move to a second row, and a long date breaks over lines. Nothing changes at normal text: before and after look the same at 390 px, and at 360 px even a day of last year keeps one row.
  - The first version sent the focus to Previous day after a press on Today; the F-207 test caught it. `changeAndHandOn` (`src/lib/return-focus.ts`) now takes the place the focus goes to as a third argument, and Today names the date.
  - Red proof in `docs/fix/red/F-074.txt`: the run failed on the old code, but the screen cut its output, so not every test's messages are kept. The widths 1024 and 1440 px were added afterwards and were not run on the old code.
  - Counts: A11Y-06 on `log` 5 to 0. CNT-08 is not measured; the tests show it.
  - Pictures in `docs/fix/shots/F-074/`; three before and eight after the fix were looked at. Six in `after/` belong to F-207 (`today`, `next-day` and four `*-this-month`), saved there because the two rows' tests ran together.
  - For a critic, seen in the pictures: today at 200% text on a 360 px screen, the switched-off Next day stands alone on the second row. On a 320 px screen a date of last year takes three lines, and the bottom bar cuts "Profile".
  - Not covered: the loading screen of Food at large text, which still shows one row of tools and so is much shorter than the page (F-067 is that kind of fault), themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (829 and 144, sign-in counted in both), run on this fix; they took 7.5 and 7.3 minutes. `measure --save` gave 1 lower and 0 new, and a second run on the final code changed nothing. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI, read on 2026-12-25: 147ce6b (F-074) is fully green, `ci` included. Its slowest browser part took 17 minutes.

- F-267, finishing with a half-typed set (2026-12-25, question 19): Finish session, and Done on a finished workout, ask "Finish without the set you typed?" and name the lifts (test 66c4cfd, fix eb3ca5e).
  - It asks about what was typed for a new set, a changed set, a set whose save failed, and a set in a form that was left for another one. Cancel changes nothing and puts the focus back on the button; Finish drops the set.
  - It asks nothing when a form was only opened, what was typed was cancelled, emptied or put back as it was, or the set is on its way to the server. Offline, Done says that it cannot leave, as before, and asks nothing.
  - Finish in the question is pale red, as in every confirmation (`ConfirmAction`), because it deletes what was typed. Kristian chose the question's title; the sentence below it and the colour are new to Kristian.
  - The F-035 test in `e2e/train.spec.ts` presses Finish in the question now, as Kristian approved. No assertion, limit or timeout changed.
  - Red proof in `docs/fix/red/F-267.txt`: six of the 13 tests failed, and the F-035 test with its new step. The other seven are guards for when nothing is asked. `measure` does not count RES-04.
  - Pictures in `docs/fix/shots/F-267/`; one before and three after the fix were looked at.
  - For a critic, read in the code and not tried: a set still on its way when Finish session or Done is pressed is lost if its save then fails, because the drafts go once the workout is finished. It was so before.
  - Not covered: only the warm-up button changed (on a new set it asks nothing, on a saved set it asks), a load in kg, this question at 200% text and in the other themes, a real phone, a screen reader and Safari.
  - Browser suite green in its two parts (841 and 145, sign-in counted in both), run on this fix; they took 7.4 and 7.3 minutes. `measure --save` changed nothing: 0 lower and 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
  - Lint can fail with "no such file" for `test-results` when it starts together with the browser suite, which empties that folder. Run it again.

- F-075, Profile at large text (2026-12-25): the macro fields stand below each other when three do not fit, and nothing on Profile leaves its card or is cut any more at 390, 360 and 320 px (test d198323, fix f8c3c6c). A11Y-06 on goals fell from 2 to 0.
  - What was still wrong before: the macro figures were cut at 200% on every phone; a long e-mail address made the page wider than the phone from 150% on; at 320 px and 200% the strict mode switch, "Use 2,780 cal", the macro total, Export my data and the arrow of Appearance left the card or its padding. The "Experimental" badge, the lb/kg buttons, the rate buttons and Delete my account had no fault left.
  - How: a rem container for the macros (three in a row from 15rem, so 320 px at normal text keeps its row), rows that wrap, and `ACTION_ROW` in `goals-form.tsx` for Sign out, Export and Delete. The arrow of Appearance is hidden when its card is narrower than 11rem.
  - New to Kristian: at 390 px and 200% text the info mark of strict mode stands on a line of its own below the words. At normal text nothing moved, at 390, 360 and 320 px.
  - Red proof in `docs/fix/red/F-075.txt`: both tests failed on the old code. Pictures in `docs/fix/shots/F-075/`; seven after the fix and two before it were looked at.
  - After the browser suite had run, one missing space in the type annotation of `MACRO_LABELS` was put back; only the type check was run again.
  - For a critic, seen in the pictures and without a row: at 320 px and 200% text the bottom bar cuts the last letter of "Profile" (`docs/fix/shots/F-075/after/goals-gain-200-320-top.png`).
  - Not covered: the error messages and Discard changes at large text, strict mode switched off, a real phone, and Safari. The popover behind the info marks is F-079.
  - Browser suite green in its two parts (843 and 145, sign-in counted in both; 7.4 and 7.3 minutes). `measure --save`: 1 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on 629b918 (F-267): fully green, `ci` included.

- F-076, Progress at large text (2026-12-25): nothing on Progress leaves its button or card, is cut or covers another at 390, 360 and 320 px on a phone and 1024 px (test e8113d0, fix 2919ac3).
  - The two faults the review named were gone already: all calendar columns and range buttons show on the old code too. The new test found two others at 200% text. On a day with a weigh-in, the words of the main button ("Weighed in · 160.9 lb") ran out of it at 360 and 320 px and made the page 336 px wide at 320 px. At 320 px the "lb" of the trend weight stood in the padding of its card.
  - Both take a second line now (`src/components/progress-home.tsx`, `HEADLINE_FIGURE` for the weight). The figure shown before there is a trend uses the same class, but no test opens that state at large text. In the pictures nothing moved at normal text at 390 px.
  - The test writes the words of a day with a weigh-in into the button, because the test data has none for today.
  - `faultsInProfile` is now `faultsInCards` and works for any screen. For Progress it leaves out the empty space above and below the letters of a line (`air`), or the large weight counts as covering the heading above it. Profile is judged without that, as before, and now its links are checked too; its assertions did not change.
  - A first version changed the text size after the page had loaded and reported chart dates past the card. That was the test's doing: the charts measure a label once and keep the result. The test sets the size before the charts are drawn. A reader who changes the text size while the app is open may see it until the next load; this was not tried on a phone.
  - Red proof in `docs/fix/red/F-076.txt`. `measure` counted 0 on Progress before and after, so "1 → 0" is the review's row, shown by the test.
  - Pictures in `docs/fix/shots/F-076/`; two before and two of the final ones were looked at (the top at 320 px and 200%, and at 390 px and 100%). The 48 `goals-*` pictures in `before/` are of F-075, saved there because its tests ran along; runs may not delete files.
  - For a critic, seen in the pictures and without a row: at 320 px and 200% text the bottom bar cuts "Profile", as noted under F-075.
  - Not covered: Progress without weigh-ins or with fewer than a trend needs, a month without weigh-ins, weights in kg, the other ranges, themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (844 and 145, sign-in counted in both; 7.2 and 7.1 minutes), run on the final code. `measure --save`: 0 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on 183e42c (F-075): fully green, `ci` included. Its slowest browser part took 19 minutes.

- F-077, the add sheet at large text (2026-12-25): every step shows its words, figures and buttons at 390, 360 and 320 px, from 100% to 200% text (test 64f945f, fix 3d7cd46). A11Y-06 on addsheet fell from 2 to 0.
  - The nine tests cover the recent foods, a search, a food's amount, an ingredient's amount in the recipe's sheet, the barcode number, Label before and after a photo was read, and Describe before and after an estimate.
  - Joined buttons (Scan, Label and Describe; Take a photo and Upload; Retake, Upload and Remove; the ready amounts) come apart into whole buttons that wrap when the sheet is narrower than 20rem. The four figures of an amount then stand two by two. Both rules are in `src/lib/ui.ts` (`SHEET_GROUP`, `SHEET_FIGURES`), and the ingredient sheet of a recipe uses them too.
  - The title "Add to Breakfast" takes a second line, so Close stays on screen; the name of a past day moves below it as one piece, aligned left. The barcode number moves above "Look up". At 320 px and 200% the macro fields stand in one column.
  - One fault was there at normal text too: on a 320 px phone with a photo added, Retake, Upload and Remove were wider than their row. Their padding is smaller now.
  - Red proof in `docs/fix/red/F-077.txt`, shortened: all nine tests failed.
  - Pictures in `docs/fix/shots/F-077/`; two before and nine after the fix were looked at. At normal text the amount step looks the same at 390 px.
  - For a critic, seen in the pictures and without a row: at large text the hint in the search field is cut ("Search for a foo"), and so is the hint of Description at 320 px and normal text. At 200% on a phone 844 px high, the title and the button at the end leave about half of the sheet for the step itself.
  - Not covered: the title's menu, a label that could not be read, the camera picture while scanning, the results of Health Canada and Open Food Facts, error messages and the notice about what came back at large text, themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (853 and 145, sign-in counted in both), run on this fix. `measure --save`: 1 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on 6399930 (F-076): fully green, `ci` included. Its slowest browser part took 20 minutes.

- F-078, the sheet of a logged food at large text (2026-12-25): it shows its words, figures and buttons at 390, 360 and 320 px on a phone and at 1024 px, from 100% to 200% text (test db3d6e9, fix 8703393). A11Y-06 on entrydrawer fell from 5 to 0.
  - Delete was fine already, since F-057 gave it a row of its own. What was wrong: "Save as food" on an estimate ran off the screen from 150% on; the names of the meals ran out of their buttons from 150% on; the badge "Open Food Facts" left the sheet at 200%, and so did the figures at 320 px.
  - How: the sheet has a container of its own now, named `sheet`, so `SHEET_GROUP` works in it. The meals wrap two by two, the badge moves below the name, the figures stand in two columns, and Edit amount and Save as food stand below each other. At normal text nothing moved at 390 px.
  - An estimate then has three buttons below each other, and the first version of the fix let them cover the Day field when it had the focus. `sheet-three-actions` (`src/app/globals.css`) keeps more room for them, and lets them scroll along on a screen lower than 26rem (832 px at 200% text) instead of 20rem. There Edit amount, Save as food and Delete are at the end of the sheet.
  - `sheet-scroll` now always keeps 1rem below a focused field on a screen higher than 450 px. The sheet for editing a food uses it too.
  - Red proof in `docs/fix/red/F-078.txt`: three tests failed on the old code. The fourth, about the focus, was only run on the first version of the fix, where it failed; it was not run on the old code.
  - Pictures in `docs/fix/shots/F-078/`; ten after the fix and two before it were looked at. The six `estimate-day-*` have no picture before.
  - For a critic, seen in the pictures: at 200% text on a phone 844 px high, the three buttons of an estimate leave a bit less than half of the sheet for the rest.
  - Not covered: the wait after pressing Save ("Saving"), the sheet when it opens as a window on a wide screen (the test opens it at phone width and widens it), themes other than the system's, a real phone and Safari.
  - Browser suite green in its two parts (857 and 145, sign-in counted in both; 7.6 and 7.3 minutes), run on this fix. `measure --save`: 1 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on cff6e65 (F-077): fully green, `ci` included. Its slowest browser part, 2/5, took 21 of its 30 minutes; the others took 9 to 15.

- The first batch of three rows, all on Profile (2026-12-28): F-079, F-142 and F-151.
  - F-079, the info popovers at large text (test bb3192b, fix c247ef6): they stay 16 px from every edge of the screen, and one that is taller than the room beside its mark scrolls. The test scrolls it by script and with the End key; a finger and the arrow keys were not tried. A11Y-06 on goalshint fell from 1 to 0. The fix is in the shared `src/components/ui/popover.tsx`, which only Profile uses today.
    - The three tests open all three marks at 390, 360, 320, 844 (on its side) and 1024 px. On the old code text was out of reach at 150% and 200%, and at 100% the popovers touched the edge.
    - At normal text the popovers changed too: they stood against the left edge of the phone and now stand 16 px from it.
    - The first version of the test counted the whole paragraph as one of its lines. It was put right before the commit, and the red proof is of the final test.
    - Pictures in `docs/fix/shots/F-079/`; four after the fix and two before it were looked at.
    - For a critic, seen in the pictures: nothing but a line cut at the lower edge shows that a tall popover scrolls.
  - F-142, their names (test 9949d1f, fix 804d4ea): each popover carries the name of its mark, such as "What strict mode does". A11Y-01 on goalshint fell from 1 to 0 in every theme. The pictures before and after are the same, because only screen readers notice it.
  - F-151, the macro total (test 58899fc, fix a9c0ffe): "2,200 cal" and no longer "2200 cal". The test looks for any figure of four digits without a separator in the words of Profile. The number fields stay as typed. CNT-02 is not measured; the test shows it.
    - The first run of the test on the fix failed because it expected a wrong total: Profile balances the stored macros when it opens. The test now adds up the fields it sees, and it was run on the old code again.
  - Not covered: the popovers with strict mode switched off, a page that is scrolled while one is open, themes other than the system's for F-079, a real screen reader, a real phone and Safari.
  - Browser suite green in its two parts (862 and 145, sign-in counted in both; 8.2 and 7.4 minutes), run once on the final code of the three rows. `measure --save`: 4 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on e547fb5 (F-078): fully green, `ci` included. Its slowest browser part, 2/5, took 21 of its 30 minutes; the others took 12 to 14.

- A batch of two rows on the page of a lift and of a workout (2026-12-28): F-080 and F-117.
  - F-080, the titles at large text (test 19ded57, fix 876bb90): the name of a lift takes as many lines as it needs, and the sets and volume of a workout move below its date when they do not fit beside it. A11Y-06 fell from 1 to 0 on workout and on exercise. TYP-10 is not measured; the test shows it.
    - The two tests try three titles per screen, put in by the test, at 390, 360 and 320 px and at 1024 px, from 100% to 200% text. On the old code a long name of a lift was cut at 100% text too, and a workout's date from 150% on. With the titles of the test data the top is still 52 px high at 100% text.
    - The names of the lifts in a workout wrapped already. The test covers only the top of the screen.
    - Pictures in `docs/fix/shots/F-080/`; four after the fix and one before it were looked at.
    - For a critic, seen in the pictures at 200% text and 320 px, without a row: a very long name of a lift takes nine lines and breaks inside words; "10 sessions" beside "Estimated 1RM" runs into the padding of its card; and "Profile" in the bottom bar runs off the screen.
  - F-117, the sets in the history (test 8edb720, fix 429dcab): 16 px between two sets, and a dot only between the parts of one set. A set that does not fit moves to the next line as a whole. VIS-02 is not measured; the test shows it by comparing the gap between sets with the gap at a dot.
    - The first two versions of the test had a wrong check of the page's width, because a scrollbar takes 15 px there. It now looks for rows wider than their card, and the red proof is of the final test.
    - Pictures in `docs/fix/shots/F-117/`; two after the fix and one before it were looked at.
  - Not covered: themes other than the system's, a real screen reader, a real phone and Safari.
  - Browser suite green in its two parts (864 and 146, sign-in counted in both; 8.2 and 7.4 minutes), run once on the final code of both rows. `measure --save`: 2 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on bcf69ab (F-079, F-142 and F-151): fully green, `ci` included. Its slowest browser part, 2/5, took 18 of its 30 minutes; the others took 11 to 13.

- A batch of two rows on Progress (2026-12-28): half of F-089, and F-116.
  - F-089, the lines of the pinned lifts (test 69280a7, fixes 3e7de1d and bf9b47c): each line has a dash pattern of its own (solid, dashed, dotted, dash and dot), and a short piece of that line stands beside the lift's name in place of the coloured dot. The tooltip under a mouse shows it too. That repairs COL-03.
    - **The row stays `open`:** COL-04 needs new colours, which only Kristian may choose. Question 21 has the distances of today and a suggestion. The scratch script that calculated them is `scripts/fix/measure/out/lift-colours.mjs`, on this PC only.
    - The pattern follows the pin, as the colour does. A lift with too few sessions keeps its grey dot, because it has no line.
    - Red proof in `docs/fix/red/F-089.txt`. The test pins two more lifts and unpins them. Neither COL-03 nor COL-04 is measured; "2 → 1" is the review's rule count, shown by the test.
    - The first `measure` after the fix failed: COL-02 on progress, dark, rose from 1 to 3. An SVG line has a black fill by default. It is never painted, but the script counts it. bf9b47c sets the fill to none, as the chart's own lines have it, and the count is 1 again. For another drawing with a bare `<line>`, set `fill="none"`.
    - Pictures in `docs/fix/shots/F-089/`, taken before bf9b47c; three after the fix and one before it were looked at.
    - New to Kristian: the sample is wider than the dot was, so on a 390 px phone two names that shared a row in the test data now take a row each, and the card is 44 px taller there.
    - For a critic: the goal line of the weight chart above is dashed too, and so is the high-rep line on a lift's page. The names under the chart say what each line is.
  - F-116, the tops of the two chart cards (test 04a36e1, fix 9f5b0b5): "Best 1RM, 6 weeks" stands below its title on a phone and beside it from 640 px, as the range buttons of the weight chart do. Both use `CHART_HEAD` (`src/lib/ui.ts`). The card is about 24 px taller on a phone. VIS-02 is not measured; the test shows it at 320, 390, 600, 700 and 1024 px.
    - Red proof in `docs/fix/red/F-116.txt`. Pictures in `docs/fix/shots/F-116/`; three after the fix were looked at.
    - For a critic: the two titles still have different styles, which is F-083.
  - Not covered: the tooltip under a mouse, a pinned lift with too few sessions, these tests at 200% text (the F-076 and F-040 tests open Progress there and pass), a real phone and Safari.
  - Browser suite green in its two parts (865 and 147, sign-in counted in both; 8.4 and 7.4 minutes), run once before bf9b47c and again on the final code. `measure --save`: 0 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.
- CI on 7154fc0 (F-080 and F-117): fully green, `ci` included. Its slowest browser part, 2/5, took 20 of its 30 minutes; the others took 12 to 15.

- A batch of three rows on the recipe page (2026-12-28): F-090, F-150 and F-156.
  - F-090, the delete buttons (test ad11a74, fix d162544): the bin beside each ingredient is red now, and so is the cross that removes an exercise from a workout, which had the same fault. Both use `tone="destructive"`.
    - The test looks at every button on seven screens and sheets that says Delete or Remove or shows a bin, in all three themes. The weigh-in half was done already by F-057 and passed on the old code. COL-04 is not measured; the test shows it.
    - Not changed: "Remove" beside a photo in Label and Describe, which has an outline and a cross. It takes away something that was never saved. The test does not open those steps.
    - New to Kristian: a workout has a red cross on every exercise.
    - Red proof in `docs/fix/red/F-090.txt`. Pictures in `docs/fix/shots/F-090/`; two after the fix were looked at.
  - F-150, the macros (test b034406, fix 2962aca): protein, carbs, fat and fibre per serving, and the protein of each ingredient, are whole grams, as on the sheet of a logged food. What is stored keeps its decimals. CNT-02 is not measured; the test shows it.
    - For a critic: the add sheet and the ingredient sheet still show one decimal, so the same dish can read 34 g on its page and 33.5 g there. No row names it.
    - Red proof in `docs/fix/red/F-150.txt`. Pictures in `docs/fix/shots/F-150/`; one after the fix was looked at.
  - F-156, the units (test dc6f9e1, fix de30dda): "2 servings", also while the amount is typed. The rule is the one the food log uses, split off as `unitLabel` (`src/lib/food.ts`), so 0.5 gives "servings" too. CNT-09 is not measured; the test shows it.
    - The size in "servings (3/4 cup)" was always cut off to "serving…". Now only the word shows, and screen readers still get the size.
    - A first version gave the unit more room, and the picture showed the amount moving below the name. That was put right before the commit, and the test checks for it now. The final test was run on the old code again and fails there.
    - For a critic: two bananas read "mediums", as they do in the food log.
    - Red proof in `docs/fix/red/F-156.txt`. Pictures in `docs/fix/shots/F-156/`; one before and the final one after were looked at.
  - Not covered: units longer than about eight letters, which are still cut ("sandwiches"), the F-150 and F-156 tests at large text and in other themes (the large-text tests open a recipe and pass), a real screen reader, a real phone and Safari.
  - Browser suite green in its two parts (868 and 147, sign-in counted in both; 8.3 and 7.4 minutes), run once on the final code of the three rows. `measure --save`: 0 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on ec94379 (F-089 and F-116): fully green, `ci` included. Its slowest browser part, 2/5, took 20 of its 30 minutes; the others took 12 to 15.

- F-097, the mark of the selected tab, alone (2026-12-28; test 437d9b8, fix 65683b8): the icon of the selected tab stands on a filled pill of 48 × 24 px in the main colour, in the phone bar and in the desktop rail. It replaces the dot of 4 px and the thin bar at the edge.
  - Both lists draw a tab with `TabFace` (`src/components/bottom-nav.tsx`). Every tab keeps the room of the pill, so nothing moves when another one is chosen.
  - The phone bar is as high as before, 65 px. In the rail each tab is 4 px less high (56 px), because the padding that would have kept 60 is off the scale.
  - The three tests (phone, phone at 320 px with 200% text, desktop) open the ten screens that belong to a tab in all three themes. They ask for exactly one tab with a filled shape of at least 300 px² and 3:1, icons at 3:1, a mark inside its tab, and a bar that is no higher. Exercise, privacy, terms and the page for a missing address light no tab, which is F-135, so "14 → 0" covers those four only in that they have no mark to be faint. SHP-08 is not measured; the test shows it.
  - A first version of the test had the height of the bar wrong (53 px, without the room at its lower edge). It was put right before the commit, and the red proof is of the final test.
  - Red proof in `docs/fix/red/F-097.txt`. Pictures in `docs/fix/shots/F-097/`; four after the fix and one before it were looked at, and one of the desktop pictures was looked at only before the rail's padding changed.
  - For a critic, seen in the pictures: at 200% text and 320 px "Profile" in the bar is still cut, exactly as before. No row names it.
  - **Three tests failed in the first full run on the final code**: both F-248 tests in `field-errors.spec.ts` about a cooked weight being typed, and F-202 "foodsave on the way to Label and back, desktop width" in `focus.spec.ts`, where Enter on Label did nothing for 10 seconds. The cause is not known. Afterwards they passed 5 times each alone, and the whole first part passed when it was run again (871). The change to the bar does not touch those screens' forms, but that is not proof, so they are now the row F-268.
  - Not covered: Windows high-contrast mode, where a filled background is not drawn, a real phone and Safari.
  - Browser suite on the final code: first part 868 passed and 3 failed, then 871 passed when run again; second part 147 passed (8.4, 8.3 and 7.4 minutes, sign-in counted in both parts). `measure --save`: 0 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on f1cea16 (F-090, F-150 and F-156): fully green, `ci` included. Its slowest browser part, 2/5, took 19 of its 30 minutes; the others took 12 to 13.

- A batch of two rows, both on Progress (2026-12-28): F-098 and F-141.
  - F-098, the units of the charts (test ad07c9d, fix 12bc712): the title of every chart ends in its unit: "Last 3 months (lb)", "Pinned lifts (lb)", "Estimated 1RM (lb)", "Daily calories (cal)" and "Daily protein (g)". lb becomes kg with the setting. A lift that is charted in reps keeps "Best reps". CHT-01 and CNT-01 are not measured; the test shows them.
    - The test opens the three screens in lb and in kg, at 390, 320 and 1024 px and at 320 px with 200% text. It also checks that the axis follows the unit and that nothing at the top of a card leaves it. "Last 3 months" did leave its card at 200% before; now it may take a second line on a phone. On Trends and on a lift's page the note beside the title moves below it when both do not fit.
    - The second test, about reps, also passes on the old code, because "Best reps" was right already. It is there so that the unit never gets added to it.
    - A first version of the test did not find the figures of the axis. It was put right before the commit, and the final test was run on the old code again: it fails there.
    - Pictures in `docs/fix/shots/F-098/`; four after the fix were looked at. Those of Trends "in kg" show the same as in lb.
    - For a critic: "Daily calories (cal)" says nearly the same thing twice. It follows the review, which failed the title without a unit.
  - F-141, the weigh-in rows (test 33e7092, fixes c5d5ca4 and 506c470): a screen reader hears "Edit Yesterday, 160.9 lb, +1.3" where it heard only "Edit Mon, Dec 21". A11Y-01 on progress fell from 52 to 42 in every theme; the other 42 are the days of the calendar (F-140).
    - The day is the one on screen, "Yesterday" or "Today", because voice control needs the visible word. Two older tests (F-192) look for the row by the words of the message after a delete, so that message now says "Deleted Yesterday" where it said "Deleted Mon, Dec 21". No test was changed for it.
    - That word is longer, and at 200% text and 360 px it lost its last letter to the next line. So the side padding of every pop-up message (`src/components/ui/sonner.tsx`) is now capped by the width of the screen, as the margin of a page is. At normal text nothing changes on screens of 320 px and wider.
    - The first fix said "change +1.3" and still counted as a wrong name, because the words have to follow each other as they do on screen. The second fix also puts spaces between the parts of the row, which draw nothing.
    - Pictures in `docs/fix/shots/F-141/`; `rows` and two of the messages after the fix were looked at. The others there come from tests that ran along.
    - For a critic: "Deleted Yesterday" could be heard as when it was deleted. A longer message was tried ("Deleted Yesterday, 160.9 lb"), and at 200% text it took a third line and was cut. A food with a long name may well have the same fault; that was not tried, and no row names it.
  - Not covered: other ranges of the weight chart, themes other than the system's, a real screen reader, a real phone and Safari.
  - Browser suite on the final code: the first part 870 passed and 1 failed (8.4 minutes), the second part 150 passed (7.4 minutes). The failed one is an F-248 test, one of the three of F-268. The cause is lost test data, set out under F-268 in "Next"; after a `seed` all of `field-errors` passed (85). The first part was not run a second time as a whole.
  - `measure --save`: 3 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.
- CI on b083c27 (F-097): fully green, `ci` included. Its slowest browser part, 2/5, took 20 of its 30 minutes; the others took 12 to 14.

- F-268, two faults in the browser tests, alone (2026-12-28; record 7dcaebc, repair 12cf0a5). The app was not at fault, and nothing in `src/` changed.
  - The two F-248 tests: "F-235 a recipe never calls a right value wrong while it is typed" ends with .5 in the amount of the turkey. An amount is saved when its field is left, and closing the page leaves it, too late for the test's block on writes. After 16 runs of that test the turkey stood at 0.5 g instead of 600. The guess that the line was deleted was wrong.
  - Repair: every test in `e2e/field-errors.spec.ts` now goes to an empty page before it ends, while its writes are still held back. After the same 16 runs, and after the whole first part, the 600 g were there.
  - F-202 on Label: at desktop width the search field of Save a food has the focus as soon as the sheet opens, and takes it again after 120 ms. That second time could come between the focus on Label and its Enter. The test now waits 500 ms. A throwaway test with 150 ms between the two failed 6 times of 6 without a wait and passed 6 of 6 with one.
  - No assertion, limit or timeout changed. Red proof in `docs/fix/red/F-268.txt`. There are no pictures, because the app did not change.
  - For a critic, read in the code and not tried: somebody who presses Tab within 120 ms after a food sheet has opened is sent back to the search field (`src/components/food-picker.tsx`).
  - Not covered: whether another spec leaves an ingredient's amount typed when its page closes. Only `field-errors`, `recipe.spec` and `saved` type one, and the last two put it back or save it on purpose.
  - Browser suite green in its two parts (871 and 150, sign-in counted in both; 8.5 and 8.0 minutes), run once on the final code. `measure`: 0 lower, none higher. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on 6f9fbea (F-098 and F-141): fully green, `ci` included. Its slowest browser part, 2/5, took 19 of its 30 minutes; the others took 11 to 16.

- A batch of three rows on Food (2026-12-28): F-099, F-111 and F-120. Their tests are in the new file `e2e/log.spec.ts`.
  - F-099, the units (test ddd45d6, fix 3362c5f): the ring says "/ 2,200 cal", or "cal eaten" with strict mode off, the line below it says "1,168 cal left" or "cal over", and every logged food ends in "cal". CHT-01, CHT-10 and CNT-01 are not measured; the test shows them.
    - The four tests are a day in progress, a day of over 10,000 cal, a goal of 20,000 and strict mode off, each at 390 and 320 px with 100% and 200% text and at 1024 px. They also check that no word in the ring touches the arc and that a food's figure stays clear of its name. The unusual figures are changed on the way to the browser, so nothing is stored.
    - Screen readers now hear "cal" in the ring where a hidden word said "calories". It is the word the rest of the app uses.
    - Pictures in `docs/fix/shots/F-099/`; four after the fix and one before it were looked at.
    - For a critic, seen in the pictures and there before, without a row: at 200% text and 320 px the ring is wider than its card, which cuts it off left and right. The ring writes its unit in capitals ("CAL"), as it did "EATEN".
  - F-111, the dot at zero (test a64dc95, fix b8081df): at zero calories only the grey track is drawn, as on the month's rings. A day that has food but no goal lost its dot too, because nothing can be filled there. One calorie still draws a short arc. VIS-03 is not measured; the test shows it.
    - Pictures in `docs/fix/shots/F-111/`; one before and one after the fix were looked at.
  - F-120, the word Today (test edaef08, fix 0dd8c87): it stood 10 px left of the middle and is now within 2 px of it, between the arrows and above the ring. The button keeps as much room on its left as its calendar icon takes on its right. VIS-05 and VIS-07 are not measured; the test shows them at 320 to 1440 px and at 150% text.
    - Only on today, and only where the top is at least 13rem wide. Past days have the button Today on one side, so their date is still left of the middle; the review did not fail that.
    - A first version of the test compared with the middle of the screen including its scrollbar. It was put right before the commit, and the red proof is of the final test.
    - Pictures in `docs/fix/shots/F-120/`; one after the fix was looked at.
  - Not covered: themes other than the system's, a real screen reader, a real phone and Safari.
  - Browser suite green in its two parts (877 and 150, sign-in counted in both; 8.4 and 8.0 minutes), run once on the final code of the three rows. `measure --save`: 0 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.
- CI on 5aec663 (F-268): fully green, `ci` included. Its slowest browser part, 2/5, took 21 of its 30 minutes; the others took 13 to 14.

- A batch of three rows on the month page (2026-12-28): most of F-100, F-101 and F-229. Their tests are in the new file `e2e/month.spec.ts`.
  - F-100, numbers for the rings (test aea65c5, fix 3be2eba): the calories eaten stand under every day with rings, a line below the calendar says what the number is and that it is in cal, and the legend gives the goal of every ring, such as "2,200 cal". When the goal changed within the months on screen, it gives both ends ("2,200–2,400 cal").
    - **The row stays `open`:** CHT-10 asks for a number at every ring, and the amounts of protein, carbs and fat still show only after a press on the day. Question 22 asks Kristian if that is enough. None of the three rules is measured; "3 → 1" is the review's rule count, shown by the tests.
    - The numbers show where five digits fit under a day: from 320 px at normal text, and at 1024 px with two months. With larger text they go, and the line about them goes too, because a cut figure misleads. At 390 px they are gone at 130% text. For a critic: somebody with large text gets no number on this page.
    - A day is 76 px high where it was 60, so the calendar is 96 px taller.
    - Pictures in `docs/fix/shots/F-100/`; five after the fix were looked at, four of them before the days got their last 4 px. No picture before was opened.
  - F-101, the legend (test 3fecea8, fix 20dae1d): it stands in the card, below the calendar, one line per ring from the outside in: "Calories, outer ring", then the second, the third and the inner ring, each with its goal. COL-03, CHT-05 and VIS-02 are not measured; the test shows them at 390, 320 and 1024 px, with 100% and 200% text.
    - It is below the calendar so that a longer goal line cannot push the days down when the month is changed.
    - The loading screen has one block now, as high as the card on a phone in strict mode (by reading a picture). In calm mode the card is shorter; that was so before.
    - Pictures in `docs/fix/shots/F-101/`; five after the fix were looked at. The `month-*` and `five-digits-*` ones there belong to F-100 and were taken along by mistake; runs may not delete files.
  - F-229, the names of the days (test fc40a74, fix 91f066a): a screen reader hears "Monday, December 21st, 2026: 2,034 of 2,200 cal," and then the grams of protein, carbs and fat with their goals. The calendar's own name for the day comes first, so "Today" is still said. A day without rings has only its date. There are no pictures, because nothing on screen changed.
    - `measure` still counts the names of these days under A11Y-01, as before; that is F-140.
  - Not covered: strict mode off (no rings, no legend, as before), a day with food but without a goal, themes other than the system's in the new tests (`measure` opens the page in all three), a real screen reader, a real phone and Safari.
  - Browser suite green in its two parts (882 and 150, sign-in counted in both; 8.4 and 8.0 minutes), run once on the final code of the three rows. `measure --save`: 0 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on f350942 (F-099, F-111 and F-120): fully green, `ci` included. Its slowest browser part, 2/5, took 21 of its 30 minutes; the others took 13 to 14.

- Most of F-105, ring tracks, chart dots and goal lines under 3:1 (2026-12-28; test f456b87, fix 629a02f). Its six tests are in `e2e/colour.spec.ts`; all six failed on the old code.
  - New to Kristian:
    - The empty part of a ring is a stronger grey and thinner than the filled part: 4 px beside 14 on Food, 1 px beside 2.5 on the month page.
    - The rings of a neighbouring month's days are grey instead of faded colours.
    - The dots of single weigh-ins in strawberry are a deep strawberry instead of pale pink.
    - On Trends the goal line cuts a small gap in every bar it crosses, so that it can be seen there.
  - **The row stays `open`:** in light, this month's protein and fat rings are still under 3:1, and that needs new colours (question 23). The tests do not ask 3:1 of them.
  - Session dots on a lift's page are stronger but not at full strength, because at full strength they look like the dots of high-rep sets.
  - `measure --save`: 12 lower, 0 new, all COL-02. `logmonth` 35 → 0 dark, 82 → 47 light, 35 → 0 strawberry; `log`, `progress`, `trends` and `exercise` are 0 in every theme. The goal line over a bar is not measured; the test reads its pixels.
  - Pictures in `docs/fix/shots/F-105/`. Of the final ones, four were looked at: the crossings of protein in dark and strawberry, Progress in light, and the month in dark; the others only in earlier versions or not at all.
  - For a critic: a bar that ends within about 2 px of the goal line loses its tip there. Where the line begins in the middle of a bar, the gap covers half of that bar. The second lap of a neighbouring month's ring can be told from the first only by its shadow.
  - Not covered: a real phone, and Safari, which may not draw a CSS filter on a part of an SVG. The gaps in the bars would then be missing on an iPhone, so look at Trends there.
  - Browser suite, on the final code: the second part is green (150). In the first part 885 of 888 passed and 3 failed: F-255 (double click beside the add sheet at 768 px), F-013 (waited for "Create an exercise") and F-008 (its page was closed). The three files were run again with two workers and all 64 tests passed. None of the three is about what changed here; load is the likely cause, but that is not proven. If one fails again, look into it.
  - `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
  - The PC ran out of memory with eight workers this time (Node stopped with "heap out of memory"), so the first part ran with `--workers=6` and took 15 minutes. Use six, or four if it happens again. `trends` and `exercise` store rows in the shared account: never run them with more than one worker.
- CI on 3826a87 (F-100, F-101 and F-229): fully green, `ci` included. Its slowest browser part, 2/5, took 21 of its 30 minutes; the others took 13 to 15.

- A batch of two rows, on Progress and Train (2026-12-28): F-106 and F-109.
  - F-106, the charts in words (test 99ce5a8, fix 93236d2). CHT-07 is not measured; the two tests show it.
    - Pinned lifts: the best 1RM of the last six weeks stands beside each lift's name, such as "209 lb", for everybody. A screen reader also hears its date and the change since the line began, and the chart has a name. The test compares the words with both ends of the drawn line, in lb and in kg.
    - Sets per muscle: a list that only screen readers get says "Chest: 9 sets" and so on for all 17 muscles of the month on screen. The drawing is hidden from them, and the keyboard does not stop at it any more. The arrow keys showed only figures there that are printed already.
    - The F-076 test found that the new figures ran out of the card at 200% text and 320 px. They move below the name now when both do not fit. This was put right before the fix was committed.
    - Pictures in `docs/fix/shots/F-106/`; four after the fix were looked at. The `progress-*` ones come from the F-076 test, which ran along.
  - F-109, the zeros (test 4530021, fix 39df6d6): a muscle without sets shows 0, and the line below the chart begins with "0 means no sets in December." It stands there in every month, so that the calendar below stays put when the month changes. VIS-08 and VIS-09 are not measured; the test shows them at 390, 320 and 1024 px and at 200% text.
    - Pictures in `docs/fix/shots/F-109/`; three after the fix and one before it were looked at.
    - New row F-269, seen in the pictures and there before: at 200% text and 320 px the longer figures are cut at the edge of the chart, so 22.5 reads as 22.
  - Not covered: a pinned lift with too few sessions, themes other than the system's in the new tests, a real screen reader, a real phone and Safari.
  - F-100 is `fixed` by the answer to question 22. The answers to questions 21, 22 and 23 appeared in this file while this run was working; this run did not write them.
  - Browser suite on the final code: the second part is green (153, 7.7 minutes). In the first part, with six workers, 886 passed and 2 failed (11.8 minutes). F-013 on shadows waited 180 seconds for Food to load, and an F-012 test on corners found its page closed. Neither got as far as a wrong value. Both files passed when run again with two workers (11), where that F-013 test took 15 seconds. It failed in the last run too, so it is now the row F-270. The cause is not known; load is a guess.
  - `measure --save`: 0 lower, 0 new. `npm test` 267 pass, type check and `check:ui` clean, lint 0 errors, coverage and guard pass.
- CI on 37e8cc6 (F-105): fully green, `ci` included. Its slowest browser part, 2/5, took 20 of its 30 minutes; the others took 13 to 15.

- F-089 again, the colours of the pinned lifts, on the answer to question 21 (2026-12-28, test f9ab106, fix 3f7500d): the four lifts have the suggested colours in all three themes, twelve values in `src/app/globals.css`. The dash patterns are as before.
  - **The row stays `open`** until Kristian has seen the pictures. Question 21 names them and says what to look at.
  - The new unit test asks for a distance of 10 from every macro colour, from red and from the other lifts, and 3:1 on the card. The old colours broke it eight times; the closest new pair is 18.1 apart. Red proof at the end of `docs/fix/red/F-089.txt`. COL-04 is not in `measure`; "2 → 0" is the review's rule count, shown by the two tests.
  - 10 was chosen with question 23 in mind: the darker protein suggested there is 11.9 from the fourth lift in light. A limit of 18, which today's colours pass, would have stopped that row.
  - Pictures: `before/` was taken again, because the old ones were from before the dash patterns. All three after the fix were looked at.
  - Not covered: how the colours look to somebody who is colour-blind (the dash patterns are there for that), a real phone and Safari.
  - Browser suite on the final code: the second part is green (153, 7.7 minutes). In the first part, with six workers, 885 passed and 3 failed (10.1 minutes): F-012 on corners and F-009 on margins got no page (F-270), and F-254 on a corrected estimate read 2.5 g of fat where it had typed 9. The three files passed when run again with two workers (83).
  - New row F-271 for that F-254 test. It types the fat right after pressing Estimate, and the app replaces every number when the estimate arrives, as it should. The likely repair is to wait for the estimate, such as for Calories to be 260, before typing. That was read from the code and not proven.
  - `measure --save`: 0 lower, 0 new. `npm test` 268 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on e157d25 (F-106 and F-109): fully green, `ci` included. Its slowest browser part, 2/5, took 21 of its 30 minutes; the others took 12 to 15.
- CI on 6826c9d (the F-089 colours): fully green, `ci` included. Its slowest browser part, 2/5, took 21 of its 30 minutes; the others took 13 to 14.

- F-105 again, with F-092, the ring colours in light, on the answer to question 23 (2026-12-28; tests ae61e4f for F-105 and e8eaf33 for F-092, fix 73704ee for both, because the same two values repair them): protein and fat have the suggested darker colours in the light theme.
  - The run before this one was cut off by a usage limit and left the F-092 unit test uncommitted in `src/lib/theme-contrast.test.mts`. This run checked it, saw it fail and committed it unchanged.
  - **Both rows stay `open`:** F-105 until Kristian has seen the pictures (question 23), and F-092 because its dark half needs new colours too (question 24).
  - F-105: the new test asks 3:1 of every ring of this month, dimmed laps included, and of the four dots of the legend, in all three themes. On the old code five values in light were under it, 2.01 to 2.76. Red proof at the end of `docs/fix/red/F-105.txt`.
  - F-092: the brightness of the four colours is 0.11 apart in light, where it was 0.22 and at most 0.2 is asked. Strawberry was fine at 0.17. The test leaves dark out, which is 0.21 apart; add it there when question 24 is answered. Red proof in `docs/fix/red/F-092.txt`. Neither COL-06 nor COL-10 is in `measure`.
  - `measure --save`: 1 lower, 0 new: COL-02 on `logmonth` in light 47 → 0, so it is 0 there in every theme.
  - Pictures: `month-*.png` in `docs/fix/shots/F-105/`, before and after. The two in light were looked at.
  - Not covered: how the colours look to somebody who is colour-blind (the order of the rings and the legend are there for that), a real phone and Safari.
  - Browser suite on the final code: fully green in its two parts (889 with six workers, 9.9 minutes, and 153, 8.0 minutes). F-270 and F-271 did not show this time. `npm test` 269 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on 30d0073 (the ring colours in light): fully green, `ci` included. Its slowest browser part, 2/5, took 20 of its 30 minutes; the others took 13 to 14.

- A batch of two rows that share the page of a lift (2026-12-28): F-107 and F-135.
  - F-107, the lines of the lift charts (test 1ce97c9, fix 64fc2f6): a line now stops where a lift was not trained for more than 42 days and starts again after it, on Progress and on the page of a lift, the dashed line of long sets included.
    - 42 days is `TREND_DAYS`, the window of the line's own "best of six weeks", which has no value in a longer gap. It moved from the chart to `src/lib/training.ts`.
    - A session between two long gaps has no line. The pinned lifts draw no dots, so it gets a mark 6 px wide there; the page of a lift shows its dot.
    - The note under a lift's chart says "The separate dots are sets of 11 to 20 reps" when such sets are all too far apart for a dashed line. It spoke of a dashed line that would not be there.
    - The words that F-106 gives screen readers are unchanged: they say where a line starts and ends, not that it has a gap.
    - The unit tests in `src/lib/chart-breaks.test.mts` reach the new functions through a cast, because the build checks the types of every test, and a missing export would have kept the browser tests from starting on the old code.
    - CHT-08 is not in `measure`; the tests show it. Pictures in `docs/fix/shots/F-107/`; four after the fix were looked at.
  - F-135, the lit tab (test bff9688, fix eb2e710): the page of a lift lights Train, and Privacy and Terms light Profile. NAV-02 is not in `measure`; the test shows it on the phone bar and the desktop rail. The F-097 test covers the three pages as well now.
    - For a critic: a lift opened from Progress lights Train too, because the tab follows the address. The back arrow still returns to Progress. Somebody who is signed out and opens Privacy or Terms sees Profile lit; the bar was there before.
    - Pictures in `docs/fix/shots/F-135/`; three after the fix were looked at.
  - Not covered: a real phone, Safari and a real screen reader.
  - Browser suite on the final code: fully green in its two parts (892 with twelve workers, 7.8 minutes, and 158, 8.2 minutes). F-270 and F-271 did not show. `measure --save`: 0 lower, 0 new. `npm test` 271 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on e448e59 (F-107 and F-135): fully green, `ci` included. Its slowest browser part, 2/5, took 22 of its 30 minutes; the others took 12 to 15.

- F-110, the figures of the charts without a mouse (2026-12-28; test 647cfbd, fix fc9ae52). It was large, so it is the whole batch.
  - New to Kristian: a tap on a chart on Progress, Trends or the page of a lift opens a small box with that day and its figures. The arrow keys go through the days once the chart has the focus. Trends had no such box at all before, not even for a mouse; it gives the goal of the day too, and says "Nothing logged" on a day without food. On the weight chart a day without a weigh-in says "Weighed No" beside its trend.
  - All four use one component now, `DayTip` (`src/components/day-tip.tsx`), where three near-copies stood. Sets per muscle keeps its own, for a mouse only, because every bar there has its number printed.
  - A finger that scrolls past a chart does not open the box (`TAP_ONLY` in `src/lib/chart.ts`). Without it the chart library opens one and leaves it there; the test was seen to fail that way.
  - The tests are in the new file `e2e/chart.spec.ts`: five charts, each with taps compared with the drawn dot, bar or line, every day by arrow key, and the box inside the card at 390 and 320 px and at 200% text. Red proof in `docs/fix/red/F-110.txt`: all 15 failed on the old code.
  - Two more faults were found in the pictures and repaired before the commit: a tap drew the browser's focus ring around a part of the drawing, and Trends showed a dot on the goal line at the tapped day.
  - CHT-11 and INT-11 are not in `measure`; "6 → 0" is the review's rule count, shown by the tests.
  - Pictures in `docs/fix/shots/F-110/`. Of the final ones, two were looked at (`calories-26` and `pinned-lifts-large-1`), and four more in earlier versions.
  - For a critic: nothing on the page says that a chart can be tapped. On a narrow phone the box can cover the day that was tapped, so only its date says which day it is. Only the chart of the pinned lifts has a name for screen readers; the other four are read without one. With four pinned lifts trained on one day at 200% text, the box may be taller than the chart; the test data has at most one lift a day.
  - Not covered: a real phone, Safari (where a tap elsewhere may not close the box), a real screen reader, and themes other than the system's in the new tests.
  - Browser suite on the final code: fully green in its two parts (907 with twelve workers, 7.9 minutes, and 158, 8.2 minutes). F-270 and F-271 did not show. `measure --save`: 0 lower, 0 new. `npm test` 271 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.
- CI on 61eefb2 (F-110): fully green, `ci` included. Its slowest browser parts, 1/5 and 3/5, took 17 of their 30 minutes; the others took 13 to 16.

- F-127, the labels of the search fields (2026-12-28; test 82a5fff, fix 7f40b15). It touches five screens, so it is the whole batch.
  - New to Kristian: a small line of text stands above every search field and stays there while something is typed: "Find a saved food" on My foods, "Find a food" in the add sheet, Save a food and Add ingredient, and "Find an exercise" in Add exercise. It is also the name a screen reader says. The grey words inside the fields are as before.
  - All five use one new component, `SearchField` (`src/components/search-field.tsx`), where three copies of the same markup stood. The loading screen of My foods is as much taller as the page.
  - The new test is in `e2e/field.spec.ts`, for each of the five: at 390 × 844, 360 × 640 and 320 × 844 with 200% text, empty and typed, the label is in sight, belongs to the field and stands close above it. At normal text it also checks that the buttons under the field in a sheet still end on the screen.
  - Red proof in `docs/fix/red/F-127.txt`: all five failed on the old code. After that run one line of the test was changed, before the commit: the distance from label to field is now taken in px at 100% text, because it grows with the text. The final test was not run on the old code again; what failed there, the missing label and name, is unchanged.
  - FRM-02 is not in `measure`; "5 → 0" is the review's rule count, shown by the tests.
  - Pictures in `docs/fix/shots/F-127/`; four after the fix were looked at.
  - For a critic: everything below the field is 24 px lower, so a sheet shows a little less of its list. "Find a food" and "Search for a food" say nearly the same; the second goes away once something is typed.
  - Not covered: a real phone with its keyboard up, Safari, a real screen reader, and themes other than the system's in the new test (`measure` opens these views in all three).
  - Browser suite on the final code: fully green in its two parts (912 with twelve workers, 8.0 minutes, and 158, 8.2 minutes). F-270 and F-271 did not show. `measure --save`: 0 lower, 0 new. `npm test` 271 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 8a51be2 (F-127): fully green, `ci` included. Its slowest browser part, 2/5, took 18 of its 30 minutes; the others took 13 to 17.

- A batch of two rows on the weigh-in sheet, F-128 and F-132, and one row closed without new code, F-228 (2026-12-28).
  - F-128, labels above two number fields (test 210d593, fix a04786f): "Amount in slices" stands above the amount of a logged food once Edit amount is pressed, and "Weight in pounds" above the weigh-in. Only screen readers got these words before.
    - The unit no longer stands to the right of the amount, because the label says it. It is in the plural there ("servings"), and short for grams and millilitres ("g", "ml").
    - The tests cover 390 × 844, 360 × 640 and 320 × 844 with 200% text, empty and typed. Red proof in `docs/fix/red/F-128.txt`. FRM-02 is not in `measure`; "2 → 0" is the review's rule count, shown by the tests.
    - Pictures in `docs/fix/shots/F-128/`; two after the fix were looked at.
  - F-132, narrower fields (test 2af14e5, fix 5a16862): Daily calories and Goal weight on Profile and the weight in the weigh-in sheet are at most 128 px wide at normal text, where they filled the card or the sheet. The longest numbers still fit. New to Kristian: all three stand at the left with room beside them.
    - The tests cover 390, 320 and 1440 px and 320 px with 200% text; that last size passed on the old code too. Red proof in `docs/fix/red/F-132.txt`. FRM-10 is not in `measure`; the tests show it.
    - Pictures in `docs/fix/shots/F-132/`; two after the fix were looked at.
    - For a critic: the field for an amount is 112 px wide, and these are 128.
  - F-228, the meal names in the sheet of a logged food: repaired by F-078, whose commits do not name this row. The F-078 test failed on exactly this ("Breakfast is past its edge", in `docs/fix/red/F-078.txt`) before its fix and passes since. So it is `fixed` with the test, commits and pictures of F-078.
  - Not covered: the weigh-in in kg in the new tests, themes other than the system's, a real screen reader, a real phone with its keyboard up and Safari.
  - Browser suite on the final code: fully green in its two parts (916 with twelve workers, 8.1 minutes, and 158, 8.1 minutes). F-270 and F-271 did not show. `measure --save`: 0 lower, 0 new. `npm test` 271 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 756a3fa (F-128, F-132 and F-228): fully green, `ci` included. Its slowest browser part, 2/5, took 19 of its 30 minutes; the others took 12 to 17.

- A batch of two rows on the add sheet, F-130 and F-167 (2026-12-28).
  - F-130, the amount a food starts from (test 4abb041, fix 4581502). New to Kristian: a food that was logged before opens on the amount logged last, counted or weighed as it was then, where it always opened on 1 or 100. A food that is new still does.
    - In Add ingredient the amount is the one in the recipe the food was added to last, because a portion eaten says little about a pot. A food that is in no recipe starts at 1 or 100, even when it was eaten before. The F-059 test on Butter asks for that too.
    - "Last" is the newest day, and on that day the entry added last, in any meal. Food knows the days it has loaded, which is 30 days back from the day it was opened on, so a food last logged before that starts at 1 or 100. A recipe looks at the user's last 500 ingredients.
    - When the unit of a food has changed since, its old amount is not used.
    - Red proof in `docs/fix/red/F-130.txt`. FRM-03 is not in `measure`; "2 → 0" is the review's rule count, shown by the tests.
    - Pictures in `docs/fix/shots/F-130/`; the two after the fix were looked at.
    - For a critic: nothing says that the amount is the last one used. A food whose numbers were corrected is a new row with a new id, so it starts at 1 or 100 until it is logged again. The buttons under the field are the same as before, so a last amount such as 180 g has no button of its own.
  - F-167, the words in Describe (test 3cd7572, fix cf6c0eb): "Type it, photograph it, or both. An AI estimates the numbers and can be wrong, so check them." It said "Then estimate." before. Red proof in `docs/fix/red/F-167.txt`. TRU-05 is not in `measure`; the test shows it at 390, 360 and 1440 px. Pictures in `docs/fix/shots/F-167/`; one after the fix was looked at.
    - For a critic: the step does not say that the words and the photo go to OpenAI; only the privacy page does.
  - Not covered: an amount offered again right after it was added in the same sheet (only the unit tests show the order), themes other than the system's in the new tests, a real phone and Safari.
  - New row F-272: in the first part of the browser suite F-236 failed once, a double click on the last food of Add ingredient at 768 px, 300 ms apart: the dialog had closed. Run again five times over with six workers, it and its three neighbours passed all 20 times. A likely cause is that the busy PC stretched the 300 ms past the 500 ms of a double click, but this is not proven: the second run overwrote the trace. Keep `test-results/` next time, before running anything again; `node scripts/fix/measure/out/presses.mjs <trace.zip>` (this PC only, not tried on a trace yet) prints when each press was sent.
  - Browser suite on the final code: the first part 918 of 919 with twelve workers (8.2 minutes), failing only on F-272; the second part fully green (158, 7.7 minutes). F-270 and F-271 did not show. `measure --save`: 0 lower, 0 new. `npm test` 274 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on b94fdd1 (F-130 and F-167): fully green, `ci` included. Its slowest browser part, 2/5, took 18 of its 30 minutes; the others took 13 to 17.

- A batch of three rows on the privacy and terms pages (2026-12-28): F-136, F-152 and F-081. Both pages now use one shared component, `LegalPage` (`src/components/legal-page.tsx`), and their tests are in the new file `e2e/legal.spec.ts`.
  - F-136, the back button (test bb17a2b, fix 46ce28e): an arrow stands to the left of the title, as on the other screens. It returns to the screen before it. Opened directly from a link, it goes to Profile, and somebody who is signed out is asked to sign in there.
    - Offline it stays on the page and says why, like the other back buttons. The list of F-240 in `e2e/offline.spec.ts` has the terms page for that.
    - There is no swipe back here, unlike on other screens, because `useSwipe` also takes a mouse that selects text for a swipe.
    - NAV-03 is not in `measure`; "2 → 0" is the review's rule count, shown by the tests at 390 and 1440 px and at 320 px with 200% text. Red proof in `docs/fix/red/F-136.txt`. Pictures in `docs/fix/shots/F-136/`; three after the fix were looked at.
    - For a critic: from Terms opened through Privacy, Back goes to Privacy first and then to Profile, as the phone's own Back does. The button is named only "Back", because it can lead to different screens.
  - F-152, the date (test 9290314, fix 4556541): "Last updated Oct 22, 2026" where it said 2026-10-22. CNT-03 is not in `measure`; the tests show it. Red proof in `docs/fix/red/F-152.txt`. Pictures in `docs/fix/shots/F-152/`; one after the fix was looked at.
  - F-081, the lines (test 95db371, fix 3f7142c): on wide screens the text is 528 px wide instead of 624, so no line has more than 75 characters. The larger text of F-011 had already brought the longest from 101 down to about 90. TYP-03 is not in `measure`; the tests show it at 390, 768, 1440 and 1920 px. Red proof in `docs/fix/red/F-081.txt`. Pictures in `docs/fix/shots/F-081/`; two after the fix were looked at.
  - New question 25: F-140 needs other names for the days of the calendars, and the F-229 test asks for exactly the names of today.
  - Not covered: themes other than the system's in the new tests (`measure` opens both pages in all three), a real screen reader, a real phone and Safari.
  - Browser suite on the final code: fully green in its two parts (929 with twelve workers, 9.7 minutes, and 158, 8.4 minutes). F-270, F-271 and F-272 did not show. `measure --save`: 0 lower, 0 new. `npm test` 274 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 9a2f5b9 (F-136, F-152 and F-081): fully green, `ci` included. Its slowest browser part, 2/5, took 18 of its 30 minutes; the others took 14 to 17.

- A batch of two rows on the Appearance menu, F-143 and F-119 (2026-12-28). Their tests are in the new file `e2e/menu.spec.ts`.
  - F-143, what lies behind an open menu (tests 6e684b1 and 6361c61, fixes 91cca53 and c59f6b4): while a menu is open, everything Radix hides from screen readers is now `inert`, so it cannot take the focus. `InertBehind` in `src/components/ui/dropdown-menu.tsx` does it for both menus, Appearance and the meal menu of the add sheet. The menu stays `modal`, so a press beside it still only closes it.
    - The first fix broke something: it also switched off Radix's focus guards at the two ends of the page. When nothing had the focus, Tab then left the page and the menu closed. `measure` noticed it, as a focus mark that was fading (COL-02 and COL-07 on both menus). The browser tests did not, so 6361c61 adds one, and c59f6b4 leaves the guards alone.
    - The tests cover both menus at 390 and 1440 px: no hidden control takes the focus, axe finds nothing, Tab and Shift+Tab lead into the menu, and after Escape, a choice or a press beside it the focus is back on the button and nothing is left `inert`. Red proof for both fixes in `docs/fix/red/F-143.txt`.
    - `measure`: A11Y-01 on thememenu 2 to 0 in every theme. "2 → 0" in the row is the review's rule count.
    - Pictures in `docs/fix/shots/F-143/`; nothing should look different, except that the later ones of Appearance show the arrow of F-119. Three after the fix were looked at.
    - For a critic: the lists of Create an exercise (`src/components/ui/select.tsx`) hide the page in the same way, by Radix's design, and were neither changed nor measured. They open only inside a sheet, where axe does not report it.
  - F-119, the arrow (test 224bbfb, fix e4a24ec): it points down, as on "Add to Breakfast". VIS-03 is not in `measure`; the test shows it. Red proof in `docs/fix/red/F-119.txt`. Pictures in `docs/fix/shots/F-119/`; the one after the fix was looked at.
  - Not covered: a real screen reader, a real phone and Safari.
  - While this run was going, Kristian's commit 2fbe3d2 changed the plan: the full browser suite is due about every 25 fixed rows, and rule R13 is new. The suite ran all the same, on the final code: fully green in its two parts (942 with twelve workers, 8.3 minutes, and 158, 8.1 minutes). So the count at the last full run is now 172. F-270, F-271 and F-272 did not show.
  - `measure --save`: 3 lower, 0 new. `npm test` 274 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on a10f887 (F-143 and F-119), read twice in this run: `checks`, `measure` and browser parts 1, 3, 4 and 5 are green; part 2/5 was still running. The next run reads it.

- F-159, the load time of Food (2026-12-28): measured, nothing changed, now question 26.
  - The review's method (412 × 823, 150 ms, 1.6 Mbit/s, processor four times slower, nothing cached) on a local production build with the seeded account. Largest content on Food in six loads: 1116, 1112, 1096, 1108, 1072 and 1108 ms, the calories in the ring, drawn together with the first content. Two loads each of My foods (1060 and 1076), Progress (1104 and 1148) and Train (1116 and 1128) are the same, so Food is not slower than the others here.
  - The page itself had arrived after 0.3 s; what the first drawing waits for is the style sheet (22 KB, until 0.9 s), which shares the line with the fonts and scripts.
  - The scratch test was `e2e/zz-critic.spec.ts`, on this PC only; it is empty again.

- F-164, a save that was stored although its answer was lost (2026-12-28; test dd6fbb4, fix 4f9c1b7): sending it again no longer stores it twice. No database change was needed. It touches six views, so it is the whole batch.
  - How: the browser now chooses the id of a new row. `once` (`src/lib/once.ts`) uses the same id again after a try that got no answer, and the server writes over the row with that id instead of adding one. This covers a food, a described food, a label, a new recipe, a copied recipe, an ingredient and a new exercise.
  - A lift added to a workout is different, because the database function chooses its id. After a failed try, the next one sends the lifts on the screen. If the workout holds that lift in a row the screen does not show, it had arrived, and nothing is added.
  - New to Kristian: a food sent again with another amount replaces the first one, for the same meal and day. Once a row has been seen on the screen, adding the same thing means another one, as before.
  - The sets of a lift were repaired by F-260 and did not change.
  - Eleven tests in the new file `e2e/resend.spec.ts`: nine failed on the old code (`docs/fix/red/F-164.txt`), and two are guards for adding the same food twice on purpose. They look in the local database and use its service key to remove the exercise they made, because users may not delete one.
  - RES-07 is not in `measure`; "6 → 0" is the review's rule count, shown by the tests. Pictures in `docs/fix/shots/F-164/`: Breakfast after two lost answers, with three Butters before and one after. Both were looked at.
  - For a critic, read in the code and not tried: the ids are kept in memory only, so after a reload between the two tries a described food or a label that comes back can still be stored twice. The same holds when the meal, the day or a typed name was changed in between, and for a lift when the workout was left in between. Save as food on a logged entry does not use `once`: after a lost answer the second press says "That entry already came from a food.", and the food is there once. If another account signs in without a reload and saves the same thing, its first try is refused and the second works.
  - Not covered: a real lost connection, two tabs, a real phone and Safari.
  - Browser tests on the final code: `resend`, `food`, `saved` and `train` (42 pass), and `failed`, `edits`, `double-click`, `recent`, `recipe` and `licence` (147 pass, sign-in counted in both). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test`, type check, `check:ui`, lint on `src`, `e2e` and `scripts`, coverage and guard pass.

- CI on a10f887 (F-143 and F-119): fully green, `ci` included. Its slowest browser part, 2/5, took 22 of its 30 minutes; the others took 13 to 16.
- CI on 5a56352 (F-164), read in this run: `checks`, `measure` and browser parts 1, 3, 4 and 5 are green; part 2/5 was still running. The next run reads it.

- F-166, who can see what somebody makes (2026-12-28; test 49012d9, fix f2a4427): the forms that make something new now carry a small badge with a lock, "Private". It is one word and no explanation, because of R13.
  - Where: the step that reads a label (in Save a food, the add sheet and Add ingredient), New recipe, and Create an exercise.
  - It is true: migrations 0006, 0028, 0029 and 0042 let only the maker read these. A test signs in as the second account and finds none of the first one's foods, recipes or exercises. Foods from Health Canada and Open Food Facts are shared, but they are public data and not made by anyone here, so the searches carry no badge.
  - `StepBack` takes children now, which stand at the right end of its line. In New recipe the badge is on the line of the question, so the title stays centred like in the other sheets.
  - Five tests in the new file `e2e/private.spec.ts`: four failed on the old code (`docs/fix/red/F-166.txt`), and the one with the second account is a guard that passed before. They look at 390 and 1440 px, and at 320 px with 200% text.
  - TRU-04 is not in `measure`; "3 → 0" is the review's rule count, shown by the tests. Pictures in `docs/fix/shots/F-166/`; four after the fix were looked at (one of them of New recipe at 320 px).
  - For a critic: Save as food on a logged entry and correcting a food also make private rows and carry no badge; the review did not name them. The privacy page does not say what other accounts can see.
  - Not covered: a real screen reader, a real phone and Safari.
  - No small row could be added: F-060 on the same sheet needs an answer (new question 27), and F-155 and F-153 touch other sheets as well.
  - Browser tests on the final code: 576 of 576 in 17 specs of the first part, and `a11y`, `sheets`, `saved` and `resend` (54 pass). The full suite did not run; it is due at 197 fixed rows. `measure`: 0 lower, 0 higher. `npm test` 274 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 5a56352 (F-164): fully green, `ci` included. Its slowest browser part, 2/5, took 21 of its 30 minutes; the others took 14 to 16.
- CI on a52987a (F-166), read twice in this run: `checks`, `measure` and browser parts 3 and 5 are green; parts 1, 2 and 4 were still running. The next run reads them.

- A batch of three rows that share Food (2026-12-28): F-170, F-165 and F-095.
  - F-170, the licence of the Lucide icons (test f3b5f06, fix c3fab99): the whole text, ISC for Lucide and MIT for the icons from Feather, is in `src/lib/licences/lucide.txt`. The app serves it at `/licences.txt`, also to somebody who is signed out.
    - New to Kristian: the Terms of Use have a short section, "Icons", that credits Lucide and links to the licence. The date at the top of the page did not change.
    - It is not in `NOTICE.md`, because runs may not edit that file (question 28).
    - The unit test compares the file with the licence of the installed package, so it fails when an update of the package changes the text. Put the new text in the file then.
    - `src/proxy.ts` lets `/licences.txt` through without a login, as it does the terms.
    - LIC-03 is not in `measure`; the three tests show it. Red proof in `docs/fix/red/F-170.txt`. The unit test was changed before its commit, because it first looked in `NOTICE.md`; the final one was seen failing too. Pictures in `docs/fix/shots/F-170/`; two after the fix were looked at.
    - For F-169: the built scripts in `.next/static` hold no licence notice of any package (searched for "@license" and "ISC License"). React, Radix, Recharts and others are MIT, which asks for the same as ISC. Their texts can go into `/licences.txt` as well.
  - F-165, the install icon (test 5b0e4b4, fix c9937da): the manifest names an icon of 192 px beside the one of 512, both for "any" and "maskable". The other half of the row was not a fault: the mark of the 512 px icon already stayed inside the circle that a round crop keeps. The test checks that for both sizes by their pixels. RES-08 is not in `measure`; the test shows it.
    - Red proof in `docs/fix/red/F-165.txt`. Pictures in `docs/fix/shots/F-165/`; the maskable 192 px one was looked at.
  - F-095, icon sizes (test 6760bd9, fix 6b003ee): the bin behind a swiped row is 16 px instead of 20, on every screen with such rows, and the info marks on Profile are 16 px instead of 14. SHP-06 is not in `measure`; the tests show it for bins and info marks on six screens.
    - Red proof in `docs/fix/red/F-095.txt`. Pictures in `docs/fix/shots/F-095/`; both after the fix were looked at.
  - Not covered: installing the app on a real phone, a real phone's round icon, themes other than the system's in the new tests, and Safari.
  - Browser tests on the final code: `legal`, `icons`, `install`, `goals`, `large-text`, `recipe.spec`, `log.spec`, `double-click` and `menu.spec` (162 pass, sign-in counted). `offline` and `clock` passed after F-170, before the other two fixes. The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check, `check:ui` and lint without errors, coverage and guard pass.

- CI on a52987a (F-166) and on ae2bb02 (F-170, F-165 and F-095): both fully green, `ci` included. The slowest browser part, 2/5, took 22 and 20 of its 30 minutes; the others took 13 to 16.

- F-176, the response to taps (2026-12-28; test 81adba8, fix f95c0f2): 67 taps and typed words on 13 pages (the 11 of the row, Progress and Train) and 11 sheets and menus, each timed by the browser from the press until the next picture. All but one were answered in 112 ms or less, most in 16 to 40; the limit is 200.
  - The one fault: choosing Strawberry matcha took 256 to 280 ms the first time in a freshly started browser, and 24 after that. The graphics card prepares the soft pink shapes behind the page then (about 170 ms for their gradients and 60 for the fading edges, found by leaving them out one at a time), and the new colours waited for it.
  - New to Kristian: after Strawberry matcha is chosen, the colours change at once and the pink background fades in over the next half second. Choosing one of the other themes looks as before. A page that loads in this theme shows its background from the start, as before.
  - How: `ThemeToggle` marks the page as `data-theme-chosen`, and `orb-arrive` in `src/app/globals.css` holds `.orb-field` back only then.
  - 26 tests in the new file `e2e/response.spec.ts`: 24 for the pages, sheets and menus, one for the background, and one that shows the method notices a slow answer. Only the one on the Appearance menu failed first (`docs/fix/red/F-176.txt`); the others are guards. It is slow only while no test before it in the same browser has shown Strawberry matcha, so check that fault with this file alone.
  - A time of 0 in the output means under 16 ms, which the browser does not report. Everything that would save is refused by the test, so nothing is stored.
  - Pictures in `docs/fix/shots/F-176/`; nothing should look different once the background has arrived. The two of the Appearance menu were looked at.
  - Not covered: a slower processor (measured at this PC's normal speed, as the review did), a real phone, Safari, desktop width, and whether what was asked for has arrived within 200 ms: the time ends at the next picture, whatever it shows.
  - For the next run: this file has not run on GitHub yet. Its machines have no graphics card, so a time there may be over 200 without a fault of the app. If so, do not raise the limit or switch the test off; write the numbers here and ask Kristian, as in question 10.
  - Browser tests on the final code: `response`, `menu`, `contrast`, `calendar`, `badge`, `offline-page`, `goals` and `colour` (121 pass, sign-in counted). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 30db619 (F-176): `checks` and `measure` are green. Its five browser parts were still running when this run ended, so the times of `response.spec.ts` on GitHub are not known yet.

- F-179, the data export (2026-12-28; test b367189, fix 4fe12a4): the privacy page says "You can export your data", but three things it names were missing from the file: the email address, the steps per day (`daily_steps`) and the other readings a phone sends (`health_samples`). Everything else was complete already: food entries, foods, recipes, workouts, sets, exercises, weigh-ins, goals and settings.
  - How: `exportMyData` in `src/app/actions.ts` adds `email`, `daily_steps` and `health_samples`. It now also reads each table sorted by its key, because without an order a row can be missed between two pages of 1000. No test failed on that; it was found by reading.
  - The two tables of readings are in no migration: Kristian made them by hand on production. A database without them still exports, with two empty lists. That was tried once here before the local database had them; no test in the suite covers it.
  - The test data grew: `scripts/fix/db/local-migrations/9000_phone_readings.sql` makes the two tables locally, and the seed adds 45 days of steps and 1100 readings, more than one page. No screen shows them. The fingerprint of the seed is now `49cf0d7ce52d4039`.
  - The test compares every row in the file with the rows stored for the test user, in 14 tables, and never prints the address. Red proof in `docs/fix/red/F-179.txt`. TRU-01 is not in `measure`; the test shows it. No pictures, because nothing on screen changed.
  - New question 29: the app keeps two things the privacy page does not name.
  - Not covered: production. Runs cannot sign in there, so nobody has checked that the two tables there can be read by their owner, or how long the export takes with years of readings. **Kristian, please press Export my data once on the live site after the next merge** and look for `daily_steps` and `health_samples` near the end of the file.
  - Browser tests on the final code: `export`, `failed`, `account`, `goals`, `legal` and `private` (42 pass, sign-in counted). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 30db619 (F-176): fully green, `ci` included, so the times of `response.spec.ts` hold on GitHub too. On 2faacf2 (F-179) everything was green except browser part 2/5, which was still running when this run ended.

- F-183, the check of signing in, creating an account, the link by mail and a new password (2026-12-28; tests a417c92 and 5902bf8, fix 07b9f11). It found three causes and one small fault. The worst is repaired; the others are the new rows F-273, F-274 and F-275.
  - Repaired: all five forms showed the raw words of the server, such as "Failed to fetch" without a connection, "Auth session missing!" and "email rate limit exceeded". `authFault` (`src/lib/auth-fault.ts`) now gives plain words, the same as elsewhere in the app for a lost connection and for a broken server.
  - New to Kristian: these messages are new: too many attempts, a taken address, an address that is not confirmed, one that cannot exist, a weak password and the old password again. Saving a new password after the login ran out now goes to sign-in, which says that the link has expired; before, the page stayed and no try could work.
  - Fine already on the four forms of sign-in, measured in the three themes at 390 and 1440 px and at 320 px with 200% text: contrast, names and labels, the accessibility check, no sideways scroll, and what was typed stays after an error. The reset works from the link to signing in with the new password, and the link works once.
  - Two older tests (F-194, F-207) made up an answer of the server without the header that says where its code stands, so the app could not read the code. Their answers now have the shape `error_code` and `msg`; no assertion changed. The real server does send its codes: the test on a taken address reads one.
  - Red proof in `docs/fix/red/F-183.txt` (8 of 9 failed; the reset is a guard). Pictures in `docs/fix/shots/F-183/`; two after the fix were looked at. These screens are not in `measure`; the tests show the result.
  - New question 30, about an address that already has an account.
  - Not covered: the look of the waiting screen after a mail and of the new-password page at other widths and at large text; the real mails and their links, because the local stack sends none; the link for signing in by mail beyond its form; the settings of the live project; a real phone; Safari.
  - Browser tests on the final code: `sign-in`, and the tests of `contrast`, `pressed`, `failed`, `edits`, `account`, `legal` and `response` that touch these screens. The full suite did not run; it is due at 197 fixed rows. `measure`: baseline ok, 0 lower. `npm test` 275 pass, type check and `check:ui` clean, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on 2faacf2 (F-179) and on f086af0 (F-183): both fully green, `ci` included. The slowest browser part, 2/5, took 23 of its 30 minutes both times; the others took 13 to 16.

- F-184, the check of every page with an account without data (2026-12-28; test d343a13, fix c1cc626). It found one known fault, which is repaired, and six others, which are the new rows F-276 to F-281.
  - Repaired: at 200% text the button Set targets on Food ran out of its card, and off the screen at 360 and 320 px. It now goes below its words when both do not fit. At normal text size it stays beside them, at 390, 360 and 320 px.
  - What was checked: 12 pages (a recipe without ingredients and a workout without lifts among them) and nine sheets or steps of sheets. Fine already at normal text size, at 390 px: contrast in the three themes, tap targets, the accessibility check and no errors in the browser. At 390 and 1440 px, and at 390 px with 200% text: nothing past the screen, no words larger than their button, and no figure such as NaN. On the pictures looked at, My foods, Trends, Progress, Train, a recipe and a workout say what to do next, the month is a plain calendar, and the calorie ring is an empty circle.
  - Found by measuring at 320 px with 200% text: F-277 (Profile in the bottom bar), F-278 (Add on My foods, New on Recipes), F-279 (Discard session) and F-280 (Add ingredient). They do not depend on the account being empty. The tests in the file do not look at that size except for Set targets, because they would fail on these rows.
  - Found by looking at the pictures: F-276 (Set targets leads to a page without targets; new question 31) and F-281 (the add sheet says "94 saved" to somebody who has saved nothing, because it counts the shared foods too).
  - 22 tests in the new file `e2e/empty.spec.ts`: the one on Set targets failed first (`docs/fix/red/F-184.txt`), the others are guards. Pictures in `docs/fix/shots/F-184/`; two after the fix were looked at. The empty account is not in `measure`; the tests show the result.
  - Not covered: the first days after the empty ones, such as one weigh-in or one workout; landscape; 1440 px in every theme; a real phone; Safari.
  - Browser tests on the final code: `empty`, `log.spec` and `trends` (33 pass, sign-in counted). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test`, type check and `check:ui` pass, lint 0 errors and 27 warnings, coverage and guard pass.
  - About 90 scratch pictures of the empty test account are in `docs/fix/private/f184/`, on this PC only. Runs may neither read nor delete them there, so Kristian can delete the folder.

- F-185, the check of saving, failed saves, Undo and deleting (2026-12-28; test 2d9e71e, fix 1af5ad7). It found three causes. The worst is repaired; the others are the new rows F-282 and F-283.
  - Repaired: whoever deleted a food, a weigh-in or a set, left the app for a moment and came back still saw "Undo", because the message stops counting while nobody looks. The delete had been sent when the app was left. Pressing Undo brought the row back on the screen, but it was gone from the database.
  - New to Kristian: leaving the app now takes the message away as well, so a delete cannot be undone after coming back. It could not before either; now the app no longer says it can. `deleteWithUndo` in `src/lib/undo.ts` is the only place.
  - Found, not repaired, each seen once in a scratch test:
    - F-282 (S2): delete a food or a weigh-in, go to another tab and back within five seconds. The row is there again, and stays there after the delete was sent, until the page is loaded again. On Food it would count towards the day too.
    - F-283 (S3): a set or a recipe that was deleted on another device meanwhile can still be saved here. The recipe says "Saved recipe", the set says nothing, and neither is stored.
  - Fine already: 13 tests compare every row of ten tables before and after a change or a delete, and only what was meant changed. Undo leaves the row as it was, a delete that was not undone reaches the database, a failed one brings the row back with a message, and seven saves that `failed.spec.ts` did not try say why they failed.
  - 32 tests in the new file `e2e/stored.spec.ts`; three failed first (`docs/fix/red/F-185.txt`), the others are guards. Pictures in `docs/fix/shots/F-185/`; two of Food were looked at. Saving is not in `measure`; the tests show the result.
  - Not covered: a real phone, where the test only pretends that the app is left; whether a delete still arrives when the phone closes the app without a connection; a scanned food that has to be fetched from Open Food Facts, because tests may not reach it.
  - Browser tests on the final code: `stored`, `toast`, `food.spec`, `weigh.spec`, `train.spec`, `saved`, `pressed` and `double-click` (146 pass, sign-in counted). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check and `check:ui` pass, lint 0 errors and 27 warnings, coverage and guard pass.

- CI on ff06512 (F-184): everything is green except browser part 2/5, which was still running after 21 of its 30 minutes when this run ended. The other browser parts took 14 to 17, so `empty.spec.ts` did not make one too long.

- CI on ff06512 (F-184): fully green, `ci` included. Browser part 2/5 took 22 of its 30 minutes, the others 14 to 17. On 0c46bbe (F-185) `checks` and `measure` are green; its five browser parts were still running when this run ended.

- F-273, F-274 and F-275, the sign-in screen (2026-12-28), one batch. All three are in `src/app/login/page.tsx`, which is not in `measure`; the tests show the results. All new tests are in `e2e/sign-in.spec.ts`.
  - F-273, the quiet buttons (test be48f7c, fix c255063): Forgot password?, Email me a link instead, Create an account and the others that look like them, and Back, are at least 44 px tall instead of 32. At large text their words go on to a second line; before, "Email me a link instead" and "Use a password instead" ran out of their buttons. Checked on the four forms and the three screens after a mail was sent, at 390, 360 and 320 px. Red proof in `docs/fix/red/F-273.txt`, pictures in `docs/fix/shots/F-273/`; two after the fix were looked at.
    - New to Kristian: the three buttons below Sign in stand further apart, so the form is a little taller.
  - F-274, the keyboard focus (test 602f1f3, fix f3c0b0e): Forgot password? and Back move the focus to the title, and sending a link moves it to the words "Sent to …" or "Confirm …". Both take the focus, so a screen reader should read them; nobody has listened to it. A button that stays and only changes its words keeps the focus, as before. Red proof in `docs/fix/red/F-274.txt` (4 of 5 failed; the fifth is a guard), pictures in `docs/fix/shots/F-274/`.
    - New to Kristian: with a keyboard, an outline shows around the title or those words. After a click or a tap it should not show; no picture was taken of that.
  - F-275, the old message (test 5b8b9df, fix 93b3d1b): the page did clean its address, but Next notices such a change only once its own effects have run, and wrote the old address back. The cleaning now waits for that. It happened on every load, not only after `/auth/confirm`. Red proof in `docs/fix/red/F-275.txt`, pictures in `docs/fix/shots/F-275/`; one after the fix was looked at.
  - Not covered: the page for a new password at large text, sign-in on its side, a real screen reader, a real phone, Safari.
  - Browser tests on the final code: all of `sign-in`, and the tests of `contrast`, `field`, `failed`, `edits`, `pressed`, `account`, `legal` and `response` that touch these screens (52 pass, sign-in counted). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test`, type check, lint and `check:ui` pass, coverage and guard pass.

- CI on 0c46bbe (F-185): fully green, `ci` included. The slowest browser part, 1/5, took 23 of its 30 minutes. On 31f312f (F-273, F-274 and F-275) everything is green except browser part 1/5, which was still running when this run read it.

- F-282 and F-086 (2026-12-28), one batch; both touch Food and Progress.
  - F-282, a deleted row that came back after a change of tab (test 34968f1, fix 1efddb8). `src/lib/undo.ts` now keeps the waiting deletes outside the screens. Food, Progress and a workout leave out what `useDeleted` names, so the row stays away on every way back, and Undo or a failed delete brings it back on the screen that is open.
    - Also repaired: a set came back in the same way while its delete waited, which the row did not say. And a new weigh-in for a day whose delete still waited was deleted by the old delete after a change of tab; the test saw the row gone from the database.
    - After a delete is done, its row stays hidden on screens that were open then or open within ten seconds of it. A screen opened later believes the server, so a day weighed again on another device shows.
    - Not covered: the month page and Trends can still count a deleted food until its delete is sent. A page loaded anew has no waiting deletes, but loading sends them.
    - Red proof in `docs/fix/red/F-282.txt` (10 of 13 failed; three are guards), pictures in `docs/fix/shots/F-282/`; three were looked at.
  - F-086, the labels in capitals (test 0634955, fix 0da1211). The goal in the ring and the three macros on Food have the letter spacing of 0.08em that Progress has.
    - New to Kristian: "Sets per muscle · December" on Train is no longer in small grey capitals, because it is too long for them. It looks like "Pinned lifts" on Progress now. F-083 is about the other section titles.
    - Red proof in `docs/fix/red/F-086.txt`, pictures in `docs/fix/shots/F-086/`; the two after the fix were looked at. TYP-08 is not in `measure`; the test counts it.
  - Browser tests: after F-282 `toast`, `focus`, `pressed`, `double-click`, `set-form` and `log.spec` (217 pass, sign-in counted) and `stored`, `food.spec`, `weigh.spec`, `train.spec`, `saved`, `today` and `resend` (83 pass, plus the 14 of F-282); after F-086 `type`, `large-text`, `log.spec`, `desktop`, `spacing`, `contrast`, `calendar` and `size` (258 pass). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check, lint and `check:ui` pass, coverage and guard pass.

- CI on 31f312f (F-273, F-274 and F-275): fully green, `ci` included. Browser part 1/5 took 25 of its 30 minutes, the longest so far, 3/5 took 20, the others 12 to 17. On bb08e79 (F-282 and F-086) `checks`, `measure` and the browser parts 2/5 and 4/5 are green (16 and 13 minutes); 1/5, 3/5 and 5/5 were still running when this run read it.

- F-051 (most of it) and F-281 (2026-12-28), one batch; both are in the add sheet.
  - F-051, the names of food sources (test 9b44708, fix 05f405a). `sourceLabel` in `src/lib/food.ts` says "From label" for Label, "From package" for Verified and "Entered by you" for Manual, on every screen with a badge. The search buttons say "Search Health Canada for basic foods" and "Search Open Food Facts for packaged foods".
    - Not done: the badges "Open Food Facts" and "Health Canada". The F-004 tests ask for the first by name, so the row stays `open` until question 32 is answered.
    - New to Kristian: at 390 px the second button takes two lines, with its icon at the left edge; at 320 px both do.
    - Red proof in `docs/fix/red/F-051.txt` (all 3 failed), pictures in `docs/fix/shots/F-051/`; four after the fix were looked at. USA-02 is not in `measure`; the test shows the result.
  - F-281, the count of foods (test f469f8b, fix 48795bf). While nothing was logged, the food search said "94 saved" to somebody who had saved nothing, because it counted the shared foods. The number is gone from the add sheet, Add ingredient and Save a food: "Or scan a barcode to pull one in." The title above it is F-060, which waits for question 27.
    - Red proof in `docs/fix/red/F-281.txt` (all 3 failed), pictures in `docs/fix/shots/F-281/`; one after the fix was looked at.
  - F-052 was not started: tests ask for both names it wants changed. New question 33.
  - Browser tests: after F-051 `badge`, `offline.spec`, `pressed`, `large-text`, `licence`, `recent`, `empty`, `contrast` and `spacing` (286 pass; the 3 that failed were those of F-281, not repaired yet). After that the words of the two buttons were balanced over their lines, and the F-051 tests ran again. After F-281 `badge`, `offline.spec`, `pressed`, `large-text`, `licence`, `recent`, `empty`, `edits` and `resend` with eight workers: 313 pass and 4 tests of `resend` failed, because that file needs one worker (point 7 of "Next"); alone with one worker all of it passes. The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check, lint and `check:ui` pass, coverage and guard pass.

- CI on bb08e79 (F-282 and F-086) and on ee8f1d7 (F-051 and F-281): both fully green, `ci` included. The slowest browser part, 1/5, took 24 and 22 of its 30 minutes; 3/5 took 21 both times, the others 13 to 19.

- F-053, F-125 and F-071 (2026-12-28), one batch, all on My foods. The tests are in the new file `e2e/shelf.spec.ts`. None of the three rules is in `measure`; the tests show the results.
  - F-053, the name of the page (test 7ae6a80, fix c9cb9ed). The browser tab says "My foods" now, as the link on Food and the heading do. "Food" stays the name of the tab in the bottom bar, because that is the day's log, of which My foods is a part. Red proof in `docs/fix/red/F-053.txt`. The pictures in `docs/fix/shots/F-053/` look the same, because they do not show the browser tab.
  - F-125, saving a food (test 79b253f, fix 44268d4). A food from Open Food Facts was looked up with a spinner and then saved without one. Now the spinner stays until the save is done, and the scanner says "Saving" with the name of the food.
    - Worse than the row said, and repaired: a second press on a found food while it was saved sent it again. The server does not store the same barcode twice for one account, so this probably made no second food; that was read in the code, not tried. And when the save of a scanned food failed, the sheet went on saying "Looking up that barcode"; now it shows the error and Try again.
    - How: `onPick` of `FoodPicker` may return a promise with what went wrong (`PickFood`). The add sheet and Add ingredient ask for an amount first, so they return nothing and work as before.
    - Not covered: Cancel in the scanner, or closing the sheet, while a food is saved. The save goes on, and when it is done it closes whatever step or sheet is open then, as before.
    - Red proof in `docs/fix/red/F-125.txt` (both failed), pictures in `docs/fix/shots/F-125/`; the two of saving after the fix were looked at.
  - F-071, the badges (test 7121905, fix 50d41ec). New to Kristian: in My foods, the add sheet, Save a food and Add ingredient, the badge of a food stands at the right end of its row, so all of them line up. Before, each began where its calories ended. Where both do not fit on one line, the badge goes below, still at the right.
    - The other half of the row is not there any more: the search field is exactly as wide as the list at 390, 320 and 1440 px. That part of the test passed before the fix and is a guard.
    - Red proof in `docs/fix/red/F-071.txt` (all 9 failed), pictures in `docs/fix/shots/F-071/`; three after the fix were looked at.
  - Not covered: a real camera, a real phone, a real answer of Open Food Facts, Safari.
  - Browser tests: after F-125 `pressed`, `offline`, `edits`, `recent`, `double-click`, `focus` and `licence` (345 pass, sign-in counted); on the final code `shelf`, `badge`, `licence`, `recent`, `large-text`, `spacing`, `contrast`, `shape`, `icons`, `desktop` and `pressed` (296 pass). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check, lint and `check:ui` pass, coverage and guard pass.

- CI on 0a00f90 (F-053, F-125 and F-071): `checks` and `measure` are green; its five browser parts were still running when this run read it.

- F-054, recipe amounts that save by themselves (2026-12-28): not started. Tests hold both ways of saving in place, so it needs Kristian: new question 34.

- F-055, the two groups of choices on Profile (2026-12-28; test 8e9902b, fix 1d79f95). lb and kg are now two outlined buttons with a gap, like Lose, Maintain and Gain above them, in place of a grey tray with small text. The add sheet, the sheet for editing a food and the meal of an entry use the same outlined kind.
  - Not changed: the chart window on Progress is still a grey tray; it is now the only one. The review names it under F-056.
  - The row was done alone. The other small rows on Profile did not fit: F-134 needs the set form on Workout too, and F-072, F-093 and F-113 are more than a small fix.
  - Red proof in `docs/fix/red/F-055.txt`, pictures in `docs/fix/shots/F-055/`; the unit in dark was looked at before and after, the other themes were only compared by the test. USA-04 and VIS-03 are not in `measure`; the test shows the result.
  - Browser tests on the final code: the tests about Profile, by name, from `goals`, `large-text`, `spacing`, `targets`, `shape`, `contrast`, `size`, `edits`, `field-errors` and `desktop` (52 pass, sign-in counted). The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check, lint (0 errors) and `check:ui` pass, coverage and guard pass.

- CI on 0a00f90 (F-053, F-125 and F-071): everything is green except browser part 1/5, which was still running after more than 20 minutes when this run read it. 3/5 took 21 of its 30 minutes, 2/5 and 5/5 took 17, 4/5 took 15. On 253af0b (F-055) `checks`, `measure` and 4/5 are green (13 minutes); the other four parts were still running.

- F-056, F-061, F-063, F-064 and F-065 (2026-12-28): not started. Tests hold the words of the first two in place, R13 forbids what the third asks for, and the last two are choices about how the app works. New questions 35 to 39.

- F-066, sheets that took 500 ms to open (2026-12-28; test ca9f6ca, fix 8606af5). On a phone all eight sheets now slide in and out in 300 ms, with the same curve. That covers closing, and settling after a drag, which vaul times in the same way; a drag was not tested. The modal on a wide screen took 150 ms already and is unchanged.
  - How: `SLIDE` in `src/components/ui/drawer.tsx`. vaul writes its 500 ms into the element as well, so the classes are important, and they apply only where motion is allowed; otherwise they would beat the rule for reduced motion in `globals.css`. A test watches that.
  - The row was done alone, because it touches eight sheets.
  - Red proof in `docs/fix/red/F-066.txt` (8 of 9 failed; the ninth is the guard for reduced motion). The pictures in `docs/fix/shots/F-066/` hold each sheet still 300 ms after it starts to move: before it is a few px short of its place, after it is there. Three were looked at. INT-09 and USA-13 are not in `measure`; the test shows the result.
  - Browser tests: `double-click`, `edits`, `focus`, `pressed`, `shadow`, `offline.spec`, `toast`, `failed` and `shelf` (353 pass, sign-in counted). Then `sheets`, `rules`, `response`, `perf`, `weigh` and `saved` with one worker: 109 pass, and the frame-time test for the sheet on `/log` failed at desktop width with 83.3 ms, where 51 is the limit. That order leaves out `a11y`, so it was probably the first sheet in a new browser (question 6). With `a11y` before `rules`, as in the usual list, it passed three times out of three at both widths (85 pass).
  - The full suite did not run; it is due at 197 fixed rows. `measure --save`: 0 lower, 0 new. `npm test` 275 pass, type check, lint (0 errors) and `check:ui` pass, coverage and guard pass.
  - Not covered: a real phone, Safari.

## Gate lines

GATE 0: AWAITING KRISTIAN 2026-12-22 Not every suite is green: four browser tests fail on two real app faults (question 5), and on GitHub a fifth failed by 0.1 ms (question 7). Everything else passed: coverage 825/825 mapped; baseline committed and matched on this PC and on GitHub; both scratch commits refused and reverted (docs/fix/red/gate0-guard.txt); guard, unit tests, lint, types and check:ui green on this PC and in CI run 51154902763 on 393cf8d. Kristian must confirm: (1) the backlog grouping, question 3; (2) how the four known failures count, question 5; (3) how to treat the frame-time test, question 7; (4) in GitHub settings, that main requires a pull request and blocks force pushes and deletion, leaving `ci` not required until it is green.

GATE 0: PASS 2026-12-22 Approved by Kristian (questions 3, 5 and 7, and the protection of main). Rechecked on 52df7ba on this PC: browser suite 80 of 84, failing only on the four known failures Kristian accepted until phase A (F-004, F-129); coverage 825/825 mapped to 191 rows, grouping frozen; baseline committed and matched, 0 counts higher; both scratch commits refused and reverted (docs/fix/red/gate0-guard.txt); guard, 226 unit tests, lint, types and check:ui pass. Last CI result is run 51154902763 on 393cf8d: checks and measure green, test:e2e red on those four and the frame-time test since changed in F-191; CI has not run on 52df7ba yet.

GATE L: PASS 2026-12-22 F-001 is fixed. Red proof docs/fix/red/F-001.txt (6 of 7 tests failed at 575bc94); green at b7b6253, all 7 pass in the full browser suite on this PC, which failed only on the four known failures (F-004, F-129). Screenshots in docs/fix/shots/F-001/after: Foods (foods.png), the add sheet (addsheet.png, food-amount.png) and the food detail (food-detail.png). Measure: no count above the baseline. CI has not run on b7b6253 yet.

GATE A: AWAITING KRISTIAN 2026-12-23 Everything a run can check has passed on ea6870e on this PC. Token contrast tests pass (src/lib/theme-contrast.test.mts, part of the 246 passing unit tests). The design-scale lint is on in check:ui; its allowlist has held 92 uses, all spacing, since it was added, and has never grown (it has not shrunk yet either). Counts, first baseline to now, summed over all views and themes: COL-01 119 to 56, COL-02 944 to 167, COL-07 331 to 0, LAY-01 634 to 0, TYP-01 232 to 0, TYP-02 196 to 0, SHP-01 505 to 0, COD-01 13 to 0, COD-02 14 to 0, COD-03 18 to 0, COD-06 16 to 0, COD-09 2 to 0; no count is above the baseline. Pictures of 14 screens in 3 themes are in docs/fix/shots/A/before and docs/fix/shots/A/after. The browser suite is green (139 and 72 tests), guard and coverage pass, and all four critic rounds are done and their findings repaired, except the strict mode colours (question 11). One phase A row is still open: F-191, the frame-time test on GitHub (question 10). CI has not run on ea6870e yet. Kristian must: (1) look at the before and after pictures and say yes to the new look; (2) keep the orange Calories ring or choose another colour, looking at docs/fix/shots/F-190/after/logmonth-strawberry-matcha.png; against the empty part of the ring it has only 2.64 in light and 2.19 in strawberry; (3) choose 16 or 24 px for the sides of sheets, which are 20 px now; (4) accept the square marks on calendar days (docs/fix/shots/F-012/after); (5) accept the smaller rings on the month screen, 40 px instead of 48 (docs/fix/shots/F-009/after); (6) answer question 10, the frame-time test; (7) answer question 11, the strict mode colours; (8) know and accept that strawberry's green is now the locked #4e6d1e, that amber text in light and strawberry is now brownish (F-193), that text fields and toggles have a much clearer edge (F-196), and that chart bars have square ends (F-012).
GATE A: FAIL 2026-12-23 Kristian looked at the preview and asked for 12 px between cards where there are 24 (question 12), so F-008 is open again. Kristian keeps the orange Calories ring (question 8). Every other item in the line above is still open, and Kristian has not approved this gate.
GATE A: AWAITING KRISTIAN 2026-12-23 The cause of the FAIL above is repaired: cards and the two columns of a wide screen are 12 px apart (F-008, a881da8). Checked again on this PC with that change: browser suite green (139 and 72 tests), 246 unit tests pass with the token contrast tests among them, measure gives no count above or below the baseline (so the counts in the first GATE A line still hold), the design-scale lint is on with the same 92 allowed uses, and lint, types, guard and coverage pass. The 42 pictures in docs/fix/shots/A/after were taken again. All four critic rounds are done. F-191 is still open (question 10). CI has not run on a881da8 yet; on 5e85362 it was red only on the frame-time test. The orange Calories ring and the 12 px gap are settled. Kristian must: (1) look at docs/fix/shots/A/before and docs/fix/shots/A/after, or the preview, and say yes to the new look; (2) choose 16 or 24 px for the sides of sheets, which are 20 px now; (3) accept the square marks on calendar days (docs/fix/shots/F-012/after); (4) accept the smaller rings on the month screen, 40 px instead of 48 (docs/fix/shots/F-009/after); (5) answer question 10, the frame-time test; (6) answer question 11, the strict mode colours; (7) accept that strawberry's green is the locked #4e6d1e, that amber text in light and strawberry is brownish (F-193), that text fields and toggles have a clearer edge (F-196), and that chart bars have square ends (F-012).
GATE A: PASS 2026-12-23 Kristian wrote "Approve gate A" (question 13). The checks in the line above hold, and CI is fully green on b66e431 (checks, measure, test:e2e and ci). F-191 stays open on question 10 and does not hold up phase B.

GATE B: PASS 2026-12-24 Of the 16 proven bugs, 15 are fixed (F-017 to F-024 and F-026 to F-032) with red proof in docs/fix/red (F-023's is in F-193.txt) and green tests; F-025 is closed as wontfix, not a fault of the app, by Kristian (question 14). The repros run as browser and unit tests on a local production build with test data, which Kristian accepted in place of the Vercel preview (question 15); the list for trying them there later is in that question, and nobody has gone through it yet. All four critic rounds are done and their findings are repaired (docs/fix/critic/B-1.md to B-4.md); no phase B row is open. Checked on a0ce2f7 on this PC: browser suite green (273 and 126 tests), 252 unit tests, types, lint, check:ui, coverage and guard pass, and no count is above the baseline. CI is fully green on 09bde75; it has not run on a0ce2f7 yet.

GATE C: PASS 2026-12-25 Approved by Kristian in advance on the terms of question 16, and those are met: all 54 phase C rows are `fixed`, the four critic rounds are done and what they raised for this phase is repaired (docs/fix/critic/C-1.md to C-4.md; F-265 from round 4 is a phase D row), and every automated check passes. The checklist of plan section 10 has NOT been done on a real phone yet; it is written out for Kristian in question 16. Checked on 88947d8 on this PC: browser suite green (766 and 143 tests), 267 unit tests, types, lint, check:ui, coverage and guard pass, and no count is above the baseline. CI is fully green on 60a4761; it has not run on 88947d8 yet.

## Filling in the test column

- A named test is the file, a space, and the name in double quotes: `e2e/ring.spec.ts "F-002 focus ring is 3:1"`. Write the name exactly as it is in the source, including any `${path}`. Separate several with `; ` and write a pipe as `\|`. Only files in `e2e/` and `src/` count, and the call must be plain `test(`.
- A manual check is `manual: <reason>`, with the check step in the `manual` column.

## Before every commit

Run `node scripts/fix/coverage.mjs`. Stage the files, then run `node scripts/fix/guard.mjs --message "<the message>"`. It checks the staged files and the message. Get a test's assertions right before committing it, since changing them later needs approval.

## Using the local stack

1. `node scripts/fix/sync-migrations.mjs` copies the migrations and the local extra one.
2. `npx supabase --workdir scripts/fix/db start -x realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor`
3. `node scripts/fix/with-local-db.mjs <npm script> [args]`, for example `test:e2e --project=phone routes`. It reads the keys from `supabase status`, creates both test users (`TEST_EMAIL`, `TEST_EMPTY_EMAIL`) and runs the script.
4. `node scripts/fix/with-local-db.mjs seed` resets both users to the fixed data. Run it before any browser suite or measurement.
5. `node scripts/fix/with-local-db.mjs measure` seeds, measures and compares with the baseline. It exits 1 when a count rose, vanished or was never saved. Add `--save` to write lower counts, or `--now=<iso time>` to look at another moment without comparing.
6. `npx supabase --workdir scripts/fix/db stop` keeps the data. After a migration changes, sync and then run `npx supabase --workdir scripts/fix/db db reset --local`, then seed. This works.

## Next

Gates 0, L, A, B and C have passed. Phase D is next. What Kristian decided for Gate A is in question 13. Kristian's phone checklist is in question 16 and is still to be done.

**Start here, phase D:** one batch per run since 2026-12-28, on Kristian's yes: the next row in the order of `backlog.md`, worst severity first, plus one or two small rows from the same screen. Section 7 of the plan says how to pick them, which rows go alone and what to do when one fails. **Since 2026-12-28 the full browser suite runs only about every 25 fixed rows, on Kristian's word; the last full run was at 172 fixed rows, so the next is due at 197.** Each row still gets its own tests, with `guard.mjs --new` before a commit. New rule R13 in the plan: no explanatory subtitles in the app. There are 89 open rows. Check CI first (point 1).

- Done: F-124, deleting a recipe from the list.
- F-169 is the licence of the repo. Kristian chose AGPL version 3 on 2026-12-25; question 4 says how. Do it as the last ordinary row of phase D. It waits for question 28, because runs may not write `LICENSE` or `README.md`.
- Done: F-050, the chosen theme in the Appearance menu. For another menu in which one item is chosen, use `DropdownMenuRadioItem`.
- Done: F-057, Delete beside a safe button. A new delete button gets a full row of its own, `variant="ghost" tone="destructive"` with `mt-3 h-11 w-full`, an icon and words.
- Done: F-058, the final Delete in every confirmation. A new confirmation uses `ConfirmAction`, which is red by itself; one built by hand gives `AlertDialogAction` `variant="destructive"`.
- Done: F-059, recent foods in Save a food and Add ingredient. For another list of recent foods, use `recentFoods` (`src/lib/food.ts`), and `withLogged` (`src/lib/catalog.ts`) so that logged foods from another account's catalog rows are in it.
- Done: F-062, the words on the 404 page. For another page with an id in its address, add a `not-found.tsx` beside it that shows `Missing` (`src/components/missing.tsx`) with `GONE`.
- Done: F-068, Train at 320 px, repaired by F-028 and closed as `fixed` on Kristian's yes (question 20).
- Done: F-069, the bottom bar over the focused control. A new page below the tabs needs `BAR_ROOM` (`src/lib/ui.ts`) at its end; `PAGE` and `PAGE_SPLIT` have it already.
- Done: F-074, the top of Food at large text. For another row of buttons that must wrap at large text, use `flex flex-wrap` with `flex-1` on each button: they stay equal while they fit. For a test, `faultsInButtons` in `e2e/large-text.spec.ts` names the buttons of an area that leave the screen, spill their text or touch. A button that goes away when pressed can name where the focus goes, with the third argument of `changeAndHandOn`. After wrapping buttons in a new element, run `pressed` and `focus` first: they notice a focus that goes elsewhere.
- Done: F-267, the question before finishing with a half-typed set (question 19). `liftsWithTyped` (`src/lib/set-draft.ts`) says which lifts have a typed set that is neither saved nor on its way. A test that leaves a workout by Finish session or Done with something typed has to answer that question now.
- Done: F-075, Profile at large text. For fields that share a row, use a rem container (`@min-[15rem]/field-group:grid-cols-3` in `goals-form.tsx`).
- Done: F-076, Progress at large text. `faultsInCards` in `e2e/large-text.spec.ts` names every text and control of a screen that is cut, leaves the padding of its card or covers another; pass `{ above: 0.25, below: 0.1 }` when a large figure stands close to a line. On a screen with a chart, set the text size before the page draws it, as the F-076 test does. For a button whose words may need two lines, use `h-auto min-h-12 py-2 whitespace-normal`.
- Done: F-077, the add sheet at large text. For joined buttons in a snapped sheet use `SHEET_GROUP`, and for the four figures `SHEET_FIGURES` (both in `src/lib/ui.ts`). They need the `sheet` container, which only a sheet with `snapped` has; another one gets it with `@container/sheet` on the box inside it, as the sheet of a logged food does.
- Done: F-078, the sheet of a logged food at large text. A sheet with `sheet-scroll` whose buttons can stand three high gets `sheet-three-actions` beside it. After making the buttons at the end of a sheet taller, check with `neverInFull` and `focusInView` (`e2e/large-text.spec.ts`) on low upright phones, such as 360 × 640 at 200% text, that they do not cover the focused field.
- Done: F-079, F-142 and F-151, the info popovers and the macro total on Profile. `PopoverContent` now stays 16 px from the edges and scrolls by itself; a new one still needs its own `aria-label` or `aria-labelledby`.
- Done: F-080 and F-117, the titles of a workout and a lift, and the sets in a lift's history. For a title beside a button, use `min-w-0 wrap-break-word`; for a title beside figures, a `flex flex-wrap` box around the two, as at the top of `src/components/train-screen.tsx`.
- Done but for Kristian's yes: **F-089**, the lines of the pinned lifts. Each has its own dash pattern (COL-03) and a colour that is no macro's and not the red of deleting (COL-04). The row stays `open` until Kristian has answered question 21; there is nothing else to do for it. After a yes, set it to `fixed` with `kristian: <the words>` and the date in its `approved` column. If a colour has to change, the unit test for F-089 in `src/lib/theme-contrast.test.mts` says if the new one is far enough away, and `node scripts/fix/shots.mjs F-089 after exercise.spec -g F-089 --workers=1` takes the pictures again.
- Done: F-116, the tops of the two chart cards on Progress. For another chart card with a control or a note beside its title, use `CHART_HEAD` (`src/lib/ui.ts`).
- Done: F-090, F-150 and F-156, the red remove buttons, the whole grams and the units on a recipe. A new icon button that deletes gets `variant="ghost" tone="destructive"`; add its screen to `DELETING` in `e2e/colour.spec.ts`. For a unit shown apart from its number, use `unitLabel` (`src/lib/food.ts`). Tests about the recipe page go in `e2e/recipe.spec.ts`.
- Done: F-097, the mark of the selected tab. The test's list `TAB_OF` in `e2e/colour.spec.ts` names each screen and its tab.
- Done: F-135, the tab of a lift (Train) and of the legal pages (Profile). A new page that belongs to a tab goes in the `also` list of that tab in `src/components/bottom-nav.tsx`, and in `TAB_OF` in `e2e/colour.spec.ts`.
- Done: F-098 and F-141, the units of the charts and the names of the weigh-in rows. A new chart ends its title in the unit of its axis, and joins the list in the F-098 test (`e2e/exercise.spec.ts`). A control whose `aria-label` replaces its text has to hold the visible words in the same order with no other word between them, and the markup needs a space between its parts (`{" "}`), or `measure` counts it under A11Y-01. Settle that with `measure` before the `fix:` commit. F-140, the days of the calendars, is the same rule.
- Done: F-268, the browser tests that failed now and then. A test that types into a field that saves when it is left has to put the stored value back, or go to `about:blank` before it ends, as `e2e/field-errors.spec.ts` does: `page.route` no longer holds back what is sent when the page closes. A test that presses a button in a food sheet with the keyboard at desktop width waits 500 ms after the search field has the focus. `node scripts/fix/measure/out/ingredients.mjs` (this PC only) prints the stored ingredients of the seeded recipe.
- Done: F-099, F-111 and F-120, the units on Food, the empty ring and the centred Today. Tests about the Food page go in `e2e/log.spec.ts`. Its `openDay` opens a day with figures changed on the way to the browser, for example strict mode off or a goal of 20,000, without storing anything. F-085 still has the goal in the ring to do, which is not tabular.
- Done: F-100, numbers for the rings of the month. Calories stand under every day and the goals in the legend, which is enough by the answer to question 22.
- Done: F-101 and F-229, the legend of the month and the names of its days. Tests about the month page go in `e2e/month.spec.ts`; its `openMonth` changes figures on the way to the browser. Anything that should show only while the figures do takes the class `FIGURES` (`src/components/day-rings.tsx`).
- Done but for Kristian's yes: **F-105**, ring tracks, chart dots, goal lines and the rings in light. The row stays `open` until Kristian has answered question 23; there is nothing else to do for it. After a yes, set it to `fixed` with `kristian: <the words>` and the date in its `approved` column. If a colour has to change, `node scripts/fix/shots.mjs F-105 after colour -g "F-105 every ring of this month" --workers=1` checks it and takes the pictures again; run the F-089, F-092 and F-190 tests too.
- Half done: **F-092**, the uneven ring colours. Light is repaired; dark waits for question 24. After a yes, commit a changed F-092 test that covers dark as well, see it fail, then change the four values in `.dark` and take pictures of the month page in dark.
  - For another ring, draw the empty part in `--macro-track` and thinner than the arc (`RING_TRACK` in `src/lib/ring.ts`). For a dashed line over bars, use the class `gap-in-bars` (`src/app/globals.css`) with dashes of "4 4".
  - A chart mark never gets an opacity that takes it under 3:1. An inline `style` with fixed values counts under COD-09 and fails `check:ui`; use a class.
- Done: F-106 and F-109, the two charts in words and the zeros of Sets per muscle. For another chart whose figures nobody can hear, put them in the page as text or as a `sr-only` list beside it. When the list says all the drawing says, hide the drawing with `aria-hidden` on `ChartContainer` and `accessibilityLayer={false}` on the chart, or the keyboard stops at something hidden. Recharts leaves out bars of zero with their labels unless the bar has a `shape`, and leaves out a label that is the number 0, so give it as text.
- Done: F-107, the lines of the lift charts across long gaps. For another line that must stop at a long gap, give `Line` `connectNulls` and `type={lineWithBreaks(days, longest)}` (`src/lib/chart.ts`), where `days` are the days on which the line has a value. It stays one path. `addSessions` in `e2e/exercise.spec.ts` takes its own dates now.
- Done: F-110, the figures of a day on a tap or with the arrow keys. Another chart of days gets `DayTip` (`src/components/day-tip.tsx`) inside it, `{...TAP_ONLY}` (`src/lib/chart.ts`) on its `ChartContainer`, and an entry in `CHARTS` in `e2e/chart.spec.ts`. Every series needs a label in the chart's config, a goal line included, and `activeDot={false}`.
- Done: F-127, the labels of the search fields. Another search uses `SearchField` (`src/components/search-field.tsx`), which takes a `label` and everything an input takes, and joins `SEARCHES` in `e2e/field.spec.ts`.
- Done: F-128 and F-132, labels and widths of number fields. Another number field in a sheet gets a `Field` with a visible `FieldLabel` tied by `htmlFor`, and joins `NUMBERS` in `e2e/field.spec.ts`. A field for a short number gets `max-w-32` and joins `SHORT_NUMBERS` there. `Field` stretches its children with `*:w-full`, so limit a width with `max-w-…`, not `w-…`.
- Done: F-228, the meal names at large text, repaired by F-078.
- Done: F-130, the amount a food starts from. `lastPortion` (`src/lib/food.ts`) gives the last logged amount and whether it was counted or measured; it wants the entries sorted by `newestFirst`. In a recipe the amount comes from the user's recipes instead (`lastUsed` in `src/app/recipes/[id]/page.tsx`).
- Done: F-167, the words about AI in Describe.
- Done: F-136, F-152 and F-081, the back button, the date and the line length of the legal pages. Both use `LegalPage` (`src/components/legal-page.tsx`). F-158 (the personal mailbox) is on the same pages, but waits for question 2; leave it. Do not move or remove the line with the address, because the guard stops on that, and use `shot` for every picture, which hides it.
- Skipped until question 25 is answered: F-140 (the days of the calendars have names without the number on screen). It touches four screens, so do it alone. The four calendars share `Calendar` (`src/components/ui/calendar.tsx`), and `measure` counts the fault under A11Y-01, so try the new names there before the `fix:` commit. "Today" and "selected" have to stay in the names.
- Done: F-143 and F-119, what lies behind an open menu and the arrow of Appearance. Another menu gets this by itself from `DropdownMenuContent`. Tests about menus go in `e2e/menu.spec.ts`. A control that opens a menu gets `ChevronDown`, one that opens a page `ChevronRight`.
- Waiting for question 26: F-159, the load time of Food. It passes locally; do not measure it again before Kristian has answered.
- Done: F-164, a save sent again after a lost answer. Another form that adds a row sends it with `once` (`src/lib/once.ts`) in place of `reach`. Its action takes the id as its last argument, because tests send fixed lists of arguments, checks it with `isRowId` and uses `upsert`. A screen that lists such rows calls `arrived` with their ids. Add it to `e2e/resend.spec.ts`, where `loseAnswers` stores a save and loses its answer.
- Done: F-166, the Private badge. Another form that makes something only its maker can read gets `PrivateBadge` (`src/components/private-badge.tsx`), inside `StepBack` where there is one, and joins `FORMS` in `e2e/private.spec.ts`.
- Waiting for question 27: F-060, the empty state of Save a food.
- Waiting for question 31: F-276, Set targets for a new account.
- Done: F-184, every page with an account without data. A new page or sheet joins `VIEWS` in `e2e/empty.spec.ts`, which signs in once as `TEST_EMPTY_EMAIL` and refuses everything that would save. For words beside a button that must go above it at large text, use `flex-wrap` on the row and `min-w-28 flex-1` on the words.
- F-277 to F-280 are four faults at 320 px with 200% text. When all are repaired, add `[320, 200]` to the sizes in `e2e/empty.spec.ts`. F-277 is on every screen, so do it alone. F-280 fits a batch with F-265, on the same page.
- **Next**, unless Kristian has answered question 21, 23, 24, 25, 26, 27 or 31 to 39 in the meantime: F-067 (S3), the loading screens of a recipe, a workout and a lift, which do not match the pages that follow (INT-04, USA-13; 5 findings). Every S2 row that is still open waits for Kristian or needs a real phone.
  - The placeholders are built with `PageSkeleton` (`src/components/page-skeleton.tsx`) in the `loading.tsx` of each route. F-238 repaired the same fault on Profile; its test in `e2e/desktop.spec.ts` compares a loading screen with its real page and can serve as the model.
  - The findings about USA-13 say that a placeholder shows at all on a slow connection when one of the three pages is opened from its list. Read them in `docs/strict-review/grades/usa.md` and `int.md`, and decide what a better placeholder can settle; if that part needs the page fetched ahead, say so in the run log.
  - It touches three screens, so add at most one small row. F-280 or F-073 on a recipe may fit.
- Done: F-066, the time a sheet takes to slide. A new sheet gets its 300 ms from `DrawerContent`, and joins `SLIDING` in `e2e/sheets.spec.ts`. When `rules` runs in a list of your own, put `a11y` in it too, or its frame-time test may fail at desktop width.
- Waiting for question 35: F-056, the weigh-in button on Progress.
  - The review also calls the chart window (`ToggleGroup` "Chart window") a third style. Since F-055 it is the only grey tray left; `variant="outline"` without the tray classes makes it like the others. Look at its width at 320 px and at large text, because the gaps make it wider.
- Waiting for questions 36, 37, 38 and 39: F-061 (the caption on Trends), F-063 (RIR, 1RM and trend weight), F-064 (the ways in on Food) and F-065 (the Train tab).
- Waiting for question 34: F-054, the two ways of saving on a recipe.
  - Small rows on the same page, for a batch there: F-280 (the words of Add ingredient are wider than their button), F-265 (Duplicate and Delete at large text) and F-073 (the amount fields start at different positions).
  - F-155 (the Label button does not say that it photographs a nutrition label): many tests press "Label" by its exact name, in `edits`, `empty`, `field-errors`, `focus`, `large-text`, `pressed`, `private`, `resend`, `response` and `targets`. Do it alone.
  - F-283 (S3) is on the server: `updateSet` and `updateRecipe` do not notice that they changed no row. Asking for the changed row back (`.select("id").single()`) gives the error "That no longer exists.", as it does for a food entry. F-186 and F-187 are checks by hand on a real phone, which only Kristian can do.
- Done but for Kristian's answer to question 32: F-051, the names of food sources. After a yes to keeping the two badges, set it to `fixed` with `kristian: <the words>` and the date in its `approved` column. The words of the badges are in `sourceLabel` (`src/lib/food.ts`).
- Waiting for question 33: F-052, the names of the two switches on Profile.
- Done: F-055, the two groups of choices on Profile. Another group of choices takes `variant="outline"` on `ToggleGroup` and items of `h-11 min-w-11`, without a grey tray. In a test its role is `radiogroup`, not `group`.
- Done: F-053, F-125 and F-071, the name of My foods, saving a food there, and the badges. Tests about My foods go in `e2e/shelf.spec.ts`; its `offerProduct` answers a search and a barcode with a made-up product and holds back the save. Whoever uses `FoodPicker` and saves a food right away returns the promise of the save from `onPick`, with the error or null in it. A badge in a list of foods takes `className="ml-auto"`.
- Done: F-281, the count of foods in the empty food search.
- Done: F-282, a deleted row after a change of tab. Another delete with Undo gives `deleteWithUndo` a `key`, and every screen that lists such rows leaves out those for which `useDeleted()` says yes. If the key can be used again, as the day of a weigh-in can, call `sendDelete(key)` before the row is written and `writtenAgain(key)` once it is saved. In `e2e/stored.spec.ts` it joins `DELETES` and `LEAVE`.
- Done: F-086, labels in capitals. A new one is at most 20 characters and takes `tracking-[0.08em]`; its screen joins the list in the F-086 test (`e2e/type.spec.ts`).
- Done: F-273, F-274 and F-275, the sign-in screen. Another quiet button there takes `quietButton`, and a text that takes the focus takes `focusable` with `tabIndex={-1}` (both in `src/app/login/page.tsx`). Code that changes the address with `history.replaceState` while a page loads has to wait with `setTimeout`, or the router puts the old address back. In a test, `acceptAll` in `e2e/sign-in.spec.ts` lets the server accept every form.
- Done: F-185, saving, failed saves, Undo and deleting. A new action that saves or deletes gets a test in `e2e/stored.spec.ts`: `summary()` and `changes()` say which rows of ten tables differ from before the test, and `afterEach` puts all of them back, so such a test may really delete seeded data. A new table joins `TABLES` there, parents first. A new delete with Undo joins `DELETES`, and a save that can fail joins `SENDS`.
- Done: F-183, signing in, a new account and a new password. Another call to Supabase Auth shows `authFault(error)` (`src/lib/auth-fault.ts`), never `error.message`. Tests go in `e2e/sign-in.spec.ts`; a made-up answer of the server needs `error_code` and `msg`, or the app cannot read the code.
- Done: F-179, the data export. A new table with a user's own rows joins `exportMyData` (`src/app/actions.ts`) with the key it is sorted by, `KEPT` in `e2e/export.spec.ts`, and the seed, because the test wants at least one row of each.
- Done: F-176, the response to taps. A new page, sheet or menu gets its typical taps in `TAPS` in `e2e/response.spec.ts`. Requests that are not GET are refused there, so a button that saves shows "No connection. Try again."
- Done: F-170, the licence of the Lucide icons. Other copied or bundled work puts its licence, unchanged, in `src/lib/licences/` and adds it to the route `src/app/licences.txt/route.ts`, with a test like the one in `src/lib/notices.test.mts`.
- Done: F-165, the install icon of 192 px. Tests about the manifest and installing go in `e2e/install.spec.ts`.
- Done: F-095, one size for the bins and info marks. A new one is `size-4`; tests about icon sizes go in `e2e/icons.spec.ts`.
- Do not raise a time limit in a test (R1).
  - In `shots.mjs`, name only the row's own test with `-g F-NNN`, or the pictures of other rows land in its folder and stay there.
- F-060 (S3, later): since F-059 "Search your foods" shows in Save a food only while nothing but recipes, or nothing at all, is saved. The words themselves are still wrong there.
- Done: F-266, a test that deleted test data for good. A test that deletes a food entry, a weigh-in or a set has to press Undo (`MESSAGES.toast.undo`) before it ends: the app sends a waiting delete when the page closes, and `page.route` cannot hold that one back.
- For a critic: the second press on Delete that F-124 left (it has no row yet) belongs in `ConfirmAction` too; keep it a row of its own.
- F-265 is the row that critic round 4 of phase C left for this phase. Since F-057 the row of Save on a recipe holds two buttons instead of three, so measure it again first.
- When a row gets its tests, fill in its `test` column in `backlog.md` by hand. Points 2 to 7 below hold the helpers and the habits of phase C, which still apply.

1. **First, check CI on every pushed commit whose result no run has read yet; steps below.** Runs are now shorter than CI, so the newest is often unfinished: read it in a later run. If a test is red there, repair that before any new row (section 8 of the plan).
   - Read browser part 1/5 of 0a00f90, the docs commit of F-053, F-125 and F-071 (the rest is green there), then parts 1/5, 2/5, 3/5 and 5/5 of 253af0b, the docs commit of F-055, and then the docs commit of F-066, the next one pushed. Look at the time of every browser part: the new `shelf.spec.ts` may have moved files from one part to another. 1/5 took 22 of its 30 minutes on ee8f1d7 (F-051 and F-281), 24 on bb08e79 (F-282 and F-086) and 25 on 31f312f (F-273, F-274 and F-275), all three fully green. 1/5 took 23 on 0c46bbe (F-185), 2/5 took 22 of its 30 minutes on ff06512 (F-184), and 23 on f086af0 (F-183) and 2faacf2 (F-179), all three fully green. If a part now takes more than about 26, divide the work as the next point says before adding another long file. On ae2bb02 (F-170, F-165 and F-095) and a52987a (F-166), both fully green, the slowest browser part, 2/5, took 20 and 22 of its 30 minutes. On 5a56352 (F-164), fully green, the slowest browser part, 2/5, took 21 of its 30 minutes. On a10f887 (F-143 and F-119), fully green, the slowest browser part, 2/5, took 22 of its 30 minutes. On 9a2f5b9 (F-136, F-152 and F-081), fully green, the slowest browser part, 2/5, took 18 of its 30 minutes. On b94fdd1 (F-130 and F-167), fully green, the slowest browser part, 2/5, took 18 of its 30 minutes. On 756a3fa the slowest browser part, 2/5, took 19 of its 30 minutes. On 8a51be2 the slowest browser part, 2/5, took 18 of its 30 minutes. On 61eefb2 the slowest browser parts, 1/5 and 3/5, took 17 of their 30 minutes. Before that the slowest was 2/5, with 22 on e448e59, 20 on 30d0073, 21 on 6826c9d and e157d25, 20 on 37e8cc6, 21 on 3826a87, f350942 and 5aec663, 19 on 6f9fbea, 20 on b083c27, 19 on f1cea16, 20 on ec94379 and 7154fc0, 18 on bcf69ab and 21 on e547fb5.
   - Playwright divides the parts by whole files, because `fullyParallel` is off, so more parts cannot shorten one that holds a single long file. If one comes near 30 minutes, first find out which files it holds; a long file then has to be split up, or the parts divided by test. Neither has been tried. Do not raise the limit.
   - ee8f1d7 (F-051 and F-281), bb08e79 (F-282 and F-086), 31f312f (F-273, F-274 and F-275), 0c46bbe (F-185), ff06512 (F-184), f086af0 (F-183), 2faacf2 (F-179), 30db619 (F-176), ae2bb02 (F-170, F-165 and F-095), a52987a (F-166), 5a56352 (F-164), 9a2f5b9 (F-136, F-152 and F-081), b94fdd1 (F-130 and F-167), 756a3fa (F-128, F-132 and F-228), 8a51be2 (F-127), 61eefb2 (F-110), e448e59 (F-107 and F-135), 30d0073 (the ring colours in light), 6826c9d (the F-089 colours), e157d25 (F-106 and F-109), 37e8cc6 (most of F-105), 3826a87 (F-100, F-101 and F-229), f350942 (F-099, F-111 and F-120), 5aec663 (F-268), 6f9fbea (F-098 and F-141), b083c27 (F-097), f1cea16 (F-090, F-150 and F-156), ec94379 (F-089 and F-116), 7154fc0 (F-080 and F-117), bcf69ab (F-079, F-142 and F-151), e547fb5 (F-078), cff6e65 (F-077), 6399930 (F-076), 183e42c (F-075), 629b918 (F-267), 147ce6b (F-074), 1d03adb (F-069), ef5e570 (F-062), e46e946 (F-059), f79171f (F-058), 5b19971 (F-057, the first with the browser suite in five parts, the slowest 16 minutes), ea0e571 (F-050), 9d3797f (F-124), 5e9590f (F-264), 1b1f202 (F-263), 60a4761 (F-262), 86e8041 (F-261), 369f39a (F-260), f0c19db (F-259), 104d4ea (critic round 4), c7d2d06 (F-257), b867df1 (F-258), 3f24026 (F-256), c044631 (F-255), 2857af9 (F-254), 07930b6 (F-253), 22c1694 (F-252), 40d8071 (critic round 3), b2400af (F-250), 7c7a5a3 (F-249), 3c95cb6 (F-248), 2d24ece (F-247), 9ce6128 (F-246), fb160d7 (F-245), 6078060 (F-244), 13f4dad (F-251), c461fe1 (F-243), 2655391 (F-242), afb6db5 (critic round 2) and 76c76b5 (F-239) are fully green, `ci` included, and so are 37c4f9a, 34de788, 872b2bc and a351cb7 before them. Older ones that were red: 07a324a (F-041) and 1dce9e2 (F-042) are red on tests at 200% text that F-227 has repaired since. 734c497 and fab6440 are red only because the browser job ran into its 30 minutes; 5f137a6 split it into three jobs, about 12 minutes each. If one part comes near 30 minutes, add a part; do not raise the limit. 66d3af2 and e033e15 are red only because the database could not start there; see the run log. The next free row id is F-284.
2. **Phase C, for reference; all of it is done.** What it left for later rows to use:
   - The first 21 rows, F-033 to F-049, F-171, F-172, F-198 and F-227, are all `fixed`. Critic round 1 added F-232 to F-239, the run for F-234 added F-240, and the run for F-237 added F-241.
   - Done: critic round 1, in `docs/fix/critic/C-1.md`.
   - Done: the grader for round 1, N1 to N8. Section C of the report has the proof, section F what to do and what to watch.
     - All eight have a row since 2026-12-24. When a row gets its tests, fill in its `test` column in `backlog.md` by hand.
     1. Done: N1, an emptied goal on Profile (F-232).
     2. Done: N3, the offline bar over the focused control (F-233). For F-069 (phase D), the same fault at the bottom bar, `coveredFocus` in `e2e/press.ts` already returns `below`.
     3. Done: N2, a tab pressed offline (F-234). Read its entry in the run log before F-240.
        Done: the links inside screens (F-240). For any new link to another screen use `ScreenLink` (`src/components/screen-link.tsx`), and `useScreenRouter` (`src/lib/offline.ts`) in place of `useRouter`.     4. Done: N4, a right value called wrong while it is typed (F-235). For any new number field, give `CheckedInput` or `useChecked` its `range` beside its `fault`.
     5. Done: N6, a double click that closed a dialog (F-236).
     6. Done: N5, a refused day beside a day that is fine (F-237).
        Done: the day of an entry that moved it at the first digit (F-241).
     7. Done: N8, Profile that jumped down when it had loaded (F-238). F-067 (phase D) is the same fault on recipe, workout and exercise; the F-238 test in `e2e/desktop.spec.ts` compares a loading screen with its real page and can serve as its model.
     8. Done: N7, "the numbers above" on Trends (F-239).
   - Done: critic round 2, in `docs/fix/critic/C-2.md`. It found nine problems, P1 to P9, and all have a row.
   - Done: the grader for round 2, P1 to P9. Section C of the report has the proof, section F what to do and what to watch. When a row gets its tests, fill in its `test` column in `backlog.md` by hand.
     1. Done: P1, "2,200" that becomes 2 (F-242). A new number field needs `inputMode="decimal"` on `Input`, and its `onChange` must read `e.target.value`, never `e.currentTarget.value`, which holds the text as typed.
     2. Done: P2, the app thrown away offline on a new day (F-243). `nextDay` and `look` in `e2e/offline.spec.ts` move a page's clock on and send the app to the back or the front.
        Done: the answer to question 18, a finished workout pressed on Train while offline (F-251).
     3. Done: P3, a typed amount lost when the day of an entry changes (F-244).
     4. Done: P4, the second press of a double click (F-245). In tests, wait 600 ms before pressing a button that came up in a sheet at the place of the last press, or the press is ignored.
     5. Done: P5, edits on Profile and recipes lost at a tab press (F-246). For any other form with a Save button, use `useKeptEdits` (`src/lib/kept-edits.ts`). `src/lib/kept.ts` is the only place that stores what was typed, and signing out empties it.
     6. Done: P6, a half-typed set lost to another form (F-247).
     7. Done: P7, the advice about the yield while typing (F-248). For other advice that depends on a number being typed, use `useRested` (`src/components/checked-input.tsx`). To change what the server sends for a page in a test, block the service worker (`test.use({ serviceWorkers: "block" })`), or the page is loaded past `page.route`.
     8. Done: P8, Save on a set pressed twice (F-249). To hold back a save in a test, use `holdSaves` in `e2e/press.ts`, and count the requests only after the answer: Next sends a second action once the first is done.
     9. Done: P9, a message over the offline bar at 200% text (F-250). For anything else that has to stay clear of the bar, use the CSS variable `--offline-bar`, its height in px; it is set only while the bar shows, so give it a fallback. In a test, keep the pointer on a message (`hover`), or it closes after a few seconds.
   - Done: critic round 3, in `docs/fix/critic/C-3.md`. It found six problems, R1 to R6, and all have a row.
   - Done: the grader for round 3, R1 to R6. Section C of the report has the proof, section F what to do and what to watch. When a row gets its tests, fill in its `test` column in `backlog.md` by hand.
     1. Done: R1, a set lost on a slow connection (F-252). Read its entry in the run log before changing `src/lib/set-draft.ts`. Always give `shots.mjs` `-g F-NNN`, or it saves the pictures of every test it runs.
     2. Done: R2, the phone's Back in Describe (F-253). A `Drawer` that shows a step after its first one gets `onStepBack`; Back then goes a step back instead of closing it.
     3. Done: R3, what was typed in a sheet that closes by accident (F-254). For another form in a sheet, use `useKeptEdits` with `inSheet: true` and show a `KeptNotice` while it returns a function. Call `forgetKept` once the form was saved.
     4. Done: R4, the second press behind a sheet or menu that has just closed (F-255). In tests, wait 600 ms before pressing the page at the place where a sheet was just closed, or the press is ignored.
     5. Done: R5, a set without load or reps (F-256). Where a message pushes buttons down, show it through `afterPress` (`src/lib/after-press.ts`), as `left` in the set form does since F-262, or the press that left the field misses its button.
     6. Done: the rest of R3, a label that was read and Create an exercise (F-258). To answer a server action in a test without storing anything, use `answerAction` in `e2e/edits.spec.ts`: it sends input the server refuses and changes the refusal into the answer you give.
     7. Done: R6, no way to discard edits that came back (F-257). For another whole screen that uses `useKeptEdits`, show `DiscardChanges` near its Save button while the hook returns a function.
   - Done: critic round 4, the last one, in `docs/fix/critic/C-4.md`. It found seven problems, S1 to S7, and all have a row.
   - Done: the grader for round 4, S1 to S6. Section C of the report has the proof, section F what to do and what to watch. When a row gets its tests, fill in its `test` column in `backlog.md` by hand.
     1. Done: S1, a food or an exercise saved twice (F-259). For another form in a sheet that uses `useKeptEdits` and saves something new, send it with `useKeptSave` (`src/lib/kept-edits.ts`), and hide its `KeptNotice` while it is on its way. In a test, `sendAndClose` in `e2e/edits.spec.ts` holds back a save and closes the sheet.
     2. Done: S2, a set that arrived although its answer was lost (F-260). To lose the answer of a set in a test, use `withLift` in `e2e/train.spec.ts` with the fate "answer lost"; it starts a session of its own and discards it.
     3. Done: S3, what the last account typed, after its login ran out (F-261). In a test, `loseLogin` and `signIn` in `e2e/edits.spec.ts` change the account. Anything else kept in this browser for one person belongs in `src/lib/kept.ts`, which then covers it.
     4. Done: S4, the press that misses below an emptied field (F-262). Anything that moves the page when a field is left, or a moment later, goes through `afterPress` (`src/lib/after-press.ts`). In a test, `pressTop` and `PRESSES` in `e2e/field-errors.spec.ts` press a button near its upper edge by click, long press and tap.
     5. Done: S5, Discard while an estimate runs (F-263). In a test, the button that stops an estimate is named "Loading Stop", because its spinner has a name too, so look for "Stop" without `exact`.
     6. Done: S6, a photo without words (F-264). A photo is kept with `keepPhoto` (`src/lib/kept.ts`), until the page is loaded again. In a test, `upload` in `e2e/label.ts` adds one, and Escape does not close Describe, so use Close or the phone's Back.
     - S7 (F-265) is a phase D row.
   - Done: the Gate C line. There is no further critic round in phase C.
   - For a critic round in phase D: it is done as this one was. Put the old `src/` back with `git restore --source=<hash> -- src` for the red proofs, undo it with `git restore -- src`, and measure with `e2e/zz-critic.spec.ts`, which only this PC has and which is empty now. The list of failed tests is cut off in the output of a run; count the folders with an `error-context.md` in `test-results/` instead.
   - For reference, how the desktop screens of F-046 are built and tested:
     - For a screen with two columns, add it to `SPLITS` in `e2e/desktop.spec.ts`, with the blocks of the left and the right column in reading order. That gives it the tests at 1440, 1024, 768 and 390 px. Its loading screen goes in the list at the end of that file, or gets a test of its own as log has when the narrow column is on the left.
     - In the screen, use `PAGE_SPLIT_STACKED` and wrap a column of several cards in `COLUMN`, as `src/components/trends-screen.tsx` does. Add `NARROW_FIRST` when the short block comes first in the page, as `src/components/log-screen.tsx` does. An empty state needs `lg:col-span-2`. The tests expect a `header` 8 px above the cards.
     - `aside` of `PageSkeleton` is one block next to at most two, of any height; `narrowFirst` goes with `NARROW_FIRST`. Keep the blocks direct children of `main`, because the F-016 test in `size.spec.ts` looks for them there.
     - Look for words such as "below" and "above" in the text of the screen; they can be wrong once a block stands beside another.
   - For every desktop row:
     - The order in the page stays the order of Tab, and phone pictures must not change. `shots.mjs` always uses the phone project, so set the width in the test with `setViewportSize`.
     - Run `measure` before the full browser suite: it takes a minute and can still change the code. `spacing` checks margins and gaps at 390, 360 and 768 px and will notice a wrong one.
   - Phase C ends with its own critic rounds, at most four, and then the Gate C line. Write the phone checklist of section 10 as a list for Kristian (question 16), and add: turning a phone with its keyboard up in a sheet (F-221), and Enter in an ingredient's amount, which keeps the keyboard up (F-215), and opening the installed app in airplane mode, then Try again with the connection back (F-034), and a half-typed set after the phone has closed the app in the background (F-035), and a wrong amount in a sheet with the keyboard up, where the message has to be in sight (F-036).
   - A question only Kristian can answer goes under "Questions for Kristian"; leave that row open and go on with the next.
   - Phase B, for reference; all of it is done:
   - F-017 to F-024 and F-026 to F-032 are fixed. F-025 is not a fault of the app and is closed as `wontfix` (question 14).
   - Done: critic round 1, in `docs/fix/critic/B-1.md`.
   - Done: the grader for round 1, H1 to H8:
     1. Done: H1 to H4, the lost keyboard focus (F-202).
     2. Done: H5, "Which day?" (F-203).
        Done: H6, the lists in Create an exercise (F-204).
     3. Done: H7, the notes on Trends (F-205).
     4. Done: H8, the cooked weight on a recipe (F-031). Profile's part of it is phase D (F-075).
   - Done: critic round 2, in `docs/fix/critic/B-2.md`.
   - Done: the grader for round 2, J1 to J7. One cause per run, test first. New rows go into `scripts/fix/causes.mjs` with the source `critic B-N`, phase B, followed by `node scripts/fix/backlog.mjs`.
     1. Done: J1, buttons that switch themselves off or go away and lose the keyboard focus (F-207).
     2. Done: J2 and J3, the food sheets, the exercise picker and the weigh-in sheet (F-208).
     3. Done: J4, the note about a dashed line on a lift's page (F-209).
     4. Done: J5, small text cut in rows (F-210).
     5. Done: J6, Tab lands on a hidden control in a sheet (F-211).
     6. Done: J7, the cut outline after the last "Show more" (F-202).
     7. Done: Shift+Tab stuck in the entry sheet and in "Which day?" (F-212).
     8. Done: the sheet for editing a food (F-213).
   - Done: critic round 3, in `docs/fix/critic/B-3.md`.
   - Done: the grader for round 3, K1 to K7:
     1. Done: K1, the catalog searches that crash the screen without a connection (F-214).
     2. Done: K2, the amount of an ingredient and the food search (F-215).
     3. Done: K3, the buttons of the set form (F-216).
     4. Done: K4, Create in the New recipe sheet (F-217).
     5. Done: K5, confirmations taller than a small phone (F-218).
     6. Done: K6, the sheet for editing a food on a phone on its side (F-219).
     7. Done: K7, the three macros on Food (F-220).
   - Done: critic round 4, the last one, in `docs/fix/critic/B-4.md`.
   - Done: the grader for round 4, M1 to M6:
     1. Done: M1, turning the phone wipes what was typed in a sheet (F-221).
     2. Done: M2, days that could not be loaded (F-222).
     3. Done: M3, the name of an estimated item (F-223).
     4. Done: M4, steps in a sheet that take away the pressed button (F-224).
     5. Done: M5, a catalog result that cannot be added (F-225).
     6. Done: M6, "Vitamins and minerals" at large text (F-226).
   - Done: the Gate B line.
   - For a row that already exists, `backlog.mjs` keeps the `test` column as it is: after changing `causes.mjs`, edit that column in `backlog.md` by hand.
   - If the F-006 test in `e2e/account.spec.ts` fails again, read its entry in the run log first.
3. A good order of work: run the new test and keep its output, make the fix, run the test again, and only then commit the test and the fix, one after the other. That way a wrong assertion is found before it is committed. Settle how the test is split up before that first run. To see old code again, commit first, then use `git restore --source=<hash> -- src` and undo it with `git restore -- src`. Before the first commit, `node scripts/fix/measure/out/keep.mjs out <files>` (this PC only) sets changed files aside and `keep.mjs back <files>` returns them; in between, run `git restore -- src` and give each new file the content `export {};`. `git stash`, `sed -i` and calling `eslint` directly are denied (`npm run lint` works).
4. F-191 is fixed. Run the frame-time test in its usual list of specs: on its own it always fails, because the first sheet in a new browser is slow (question 6).
5. The "after" pictures of phase A, and what has been done:
   - The pictures are as of a881da8 and up to date. The command to take them again: `node scripts/fix/with-local-db.mjs measure --shots=docs/fix/shots/A/after`, with the local stack running and the PC to itself. It makes the same 42 pictures as `before/` and measures nothing. Look at some of them, and check that the contact address on privacy and terms is painted over before committing (R11). Take them again if a later critic round changes how the app looks.
   - Done: critic round 1, in `docs/fix/critic/A-1.md`.
   - Done: the grader for round 1, C1 to C8.
   - Done: critic round 2, in `docs/fix/critic/A-2.md`.
   - Done: the grader for round 2, and the "after" pictures again.
   - Done: critic round 3, in `docs/fix/critic/A-3.md`.
   - Done: the grader for round 3, and the "after" pictures again.
   - Done: critic round 4, the last one, in `docs/fix/critic/A-4.md`.
   - Done: the grader for round 4, the "after" pictures again, and the Gate A line.
6. Run `git add`, the guard and `git commit` as separate plain commands, and wait for the guard's answer before committing. One line that joined them with a shell variable was denied, and so was one that piped a test run through `sed` and `tee`.
7. To save time, run the checks that do not depend on each other at the same time (unit tests, types, lint, `check:ui`, coverage, reading CI). The browser suite and the measurement each still run alone, because they share a port, a build folder and an account. The suite is faster in two parts, one after the other, after a `seed`: first `test:e2e --workers=12 --reporter=dot --fully-parallel account badge calendar chart clock colour contrast desktop double-click edits failed field field-errors focus goals icons install large-text legal licence log.spec menu.spec missing month.spec nav-bar offline pressed private recent recipe.spec scroll set-form shadow shape shelf sign-in size spacing targets toast type`, which leave the seeded account's data as it is (about 7 minutes; the quick checks can run beside it), then `test:e2e a11y empty exercise export food perf resend response routes rules saved sheets stored show-more tabs today train trends weigh`, which write or measure time and need the PC to themselves (6 to 7 minutes; run it in the background and write this file meanwhile). A row's own tests run faster with `--workers=4 --fully-parallel`, if they do not write to the same rows. Add each new spec to one of the two lists. `routes` breaks when split over workers (they open the same workout), and `trends` shares the empty test user, so both stay in the second part. Never give the second part more than one worker. A spec name matches scratch files too (`tabs` also runs `e2e/zz-tabs.spec.ts`), so empty a scratch spec before the suite. Runs may not delete files with `rm`, so settle a picture's name before the first `shots.mjs` run, and name only the row's own tests in it. For a row's pictures, add `-g F-NNN` to `shots.mjs` both times, so before and after hold the same set.

How to read a CI result:

1. Check in `docs/fix/runner/log.txt` that the push worked.
2. Read the result with WebFetch, no login needed; this works. `git remote -v` gives OWNER/REPO. Start with `https://api.github.com/repos/OWNER/REPO/commits/HASH/check-runs`, which lists the jobs, then `.../actions/runs/RUN_ID/jobs` for each job's steps, and `.../check-runs/JOB_ID/annotations` for the failures (a job's id is also its check run's id). The next run starts seconds after the push, so CI will still be busy. WebFetch keeps an answer for 15 minutes: add something new to the address, such as `?per_page=51`, to ask again.
3. Nothing is expected to be red from a9f7b63 on, except F-204 on 0d84425 to 0e484c1, before F-206. A `cancelled` browser job means that it ran into its time limit; its annotations say so. From 5f137a6 on the suite is three jobs, `test:e2e --shard=1/3` to `3/3`, and five since F-057. Four frame-time tests show as skipped (question 10). Older commits may be red on them.
4. `measure` gives no higher count on Linux than on Windows. If that changes, do not raise the baseline; record what differs from the annotation.
5. The frame-time tests in `rules.spec.ts` run only on this PC. `perf.spec.ts` still runs on GitHub. Do not raise any limit without approval (R1).
6. The email check in the guard is skipped in CI, because the address file is not committed. That is expected; the runner checks it on this PC before pushing.
7. The browser suite passes on a day after 2026-12-22 since F-197, because its clock is frozen. A full run takes about four minutes. On this PC, run it alone: it shares one account and one build folder with the measurement, and some of its tests measure time.

How the measuring script is built: `scripts/fix/measure.mjs` builds and starts the app, signs in and visits every screen and overlay in each theme, ten pages at a time. `collectResized` gets a page of its own, because it leaves the text at 200%. A collector in `scripts/fix/measure/` runs inside the page, takes the area to measure (the whole page or one overlay) and returns raw data. It can call only the helpers in `shown.mjs` (`isShown`, `within`) and `paint.mjs` (`rgba`, `behind`, `fillOf`, `isCut`, `ringsOf`) from outside, which are loaded into every page. `collectFocus` must stay last, because it moves the focus. `code.mjs` reads the source and needs no browser. `rules.mjs` holds one entry per rule that returns what breaks it, as a list or as one list per theme. Collect what does not depend on the theme only in dark, as the tap targets do. To add a rule, add its collector's result to what `measureScreen` returns and an entry to `RULES`. Name any other script that reaches the database `measure*.mjs`, or the guard will not check it for the production refusal.

What to know about measuring:
- The review's measuring scripts are `docs/strict-review/scripts/measure-*.mjs`. They get their browser and address from `docs/strict-review/runner/pw.mjs`, whose `BASE` is the production site with Kristian's login. Do not run them. Copy the in-page measuring functions into `scripts/fix/measure/`, which must work in CI without the review folder.
- They write raw measurements, not counts. The verdicts are in `docs/strict-review/scripts/grades/<angle>.mjs`, partly written by hand (see `int.mjs`), so many rules have no script that decides PASS or FAIL. Those are in `scripts/fix/measure/unmeasured.json`, which the first baseline report should use to explain the gap.
- The scripts name production's session id. Use the paths in `scripts/fix/measure/screens.mjs` instead.
- `scripts/fix/measure/out/` holds `counts.json` and the raw `pages.json`. It is gitignored and must stay so: the raw file holds the contact address from the legal pages.

- Which file counts what: `targets.mjs` INT-01, `contrast.mjs` COL-01, `scale.mjs` LAY-01, SHP-01, TYP-01 and TYP-02, `marks.mjs` COL-02 and COL-07, `resize.mjs` A11Y-06, `axe.mjs` A11Y-01, `code.mjs` the COD rules. `overlays.mjs` opens the overlays and the set form.
- Helpers on this PC only, in `scripts/fix/measure/out/`: `summary.mjs` lists the wrong values per screen, `large.mjs [view ...]` lists what breaks A11Y-01 and A11Y-06, `inspect.mjs <view> <text>` shows the raw boxes at 200%, `overlays.mjs` compares with the counts kept by `overlays.mjs save`, and `repeat.mjs` measures again and says if anything changed.

Only `measure --save` writes `docs/fix/baseline.json`; never edit it by hand. Test the pure counting functions with `node --test`, test first, in `scripts/fix/measure.test.mjs`. Keep a run with a reused build under about a minute. Run the checks that do not depend on each other (`npm test`, type check, lint, `check:ui`, coverage) at the same time, but measure alone. Runs may not use `node -e`, shell redirects or `cp`; the edit tools and scripts under `scripts/fix/` work.

## Status

```
Phase: D (gates 0, L, A, B and C passed)
Rows: 193 fixed / 0 red / 89 open / 1 wontfix (of 283), grouping approved and frozen; all open rows are in phase D
This run: F-066 fixed (16 → 0), the review's rule count, shown by the test; F-056, F-061, F-063, F-064 and F-065 turned into questions 35 to 39
Baseline: unchanged; no count went up
Full browser suite: not run, only the tests around the change; last run at 172 fixed rows, next due at 197
CI: ee8f1d7 (F-051 and F-281) fully green; on 0a00f90 (F-053, F-125 and F-071) all green but browser part 1/5, still running; on 253af0b (F-055) checks, measure and part 4/5 green, the rest still running; not yet run on this run's commits
Next: read CI on 0a00f90, 253af0b and this run's docs commit, with the time of each browser part, then F-067, the loading screens of a recipe, a workout and a lift
Blocked: F-056, F-061, F-063, F-064 and F-065 wait for answers to questions 35 to 39, F-051 waits for an answer to question 32, F-052 for an answer to question 33, F-054 for an answer to question 34, F-089 (question 21) and F-105 (question 23) wait for Kristian to look at pictures, F-092 for an answer to question 24, F-140 for an answer to question 25, F-159 for an answer to question 26, F-060 for an answer to question 27, F-276 for an answer to question 31, F-158 for the address in question 2; F-169, the last row, will need an answer to question 28; no other row waits for them
```
