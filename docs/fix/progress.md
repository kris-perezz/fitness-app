# Fix progress

Phase: 0 (safety net, no UI changes)

## Phase 0 list, in order

- [x] Branch `fix/ui-backlog` from origin/main
- [x] Local, untracked copy of the `/commit` skill (R12)
- [x] Runner in `docs/fix/runner/`
- [x] Production refusal (R4) in `playwright.config.ts`, before any browser test runs
- [x] Local Supabase: CLI as a dev dependency, all 42 migrations from empty, app signs in and loads all 14 routes, memory use recorded (plan 5.1)
- [x] `scripts/fix/seed.mjs`: seeded test user and empty test user, with the R4 refusal
- [x] `scripts/fix/guard.mjs` (R1, R2, R4, R5, R7, R8, R10 to R12), with a unit test
- [ ] `scripts/fix/backlog.mjs`: `docs/fix/backlog.md` and a draft `docs/fix/row-map.json`
- [ ] `scripts/fix/coverage.mjs`: 825/825 FAIL rows mapped, GAP rows included
- [ ] Re-measure port: `npm run measure`
- [ ] Existing suites green against local Supabase
- [ ] `docs/fix/baseline.json` and the first baseline report
- [ ] `.github/workflows/ci.yml`, green on the branch
- [ ] Gate 0: the two scratch commits rejected by guard.mjs, output saved, commits reverted

## Questions for Kristian

1. (Not blocking) Production has 54 exercises that no migration creates, so a fresh database fails at 0016. The local copy gets them from `scripts/fix/db/local-migrations/`. Ids, muscles and aliases come from migrations 0013 and 0015, but display names, `muscle_group`, `equipment` and `load_is_per_side` are inferred from the ids. Do any differ from production in a way that matters?
2. (Not blocking) The privacy and terms pages, already on main, publish the address listed in `docs/fix/private/account-email.txt` as the contact (review row CNT-10). Which address should replace it? The guard refuses only copies this branch adds, but both it and the push check in `loop.ps1` also stop on a commit that removes the address. Runs may not edit `loop.ps1`, so that row needs you.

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

## Before every commit

Stage the files, then run `node scripts/fix/guard.mjs --message "<the message>"`. It checks the staged files and the message. Get a test's assertions right before committing it, since changing them later needs approval.

## Using the local stack

1. `node scripts/fix/sync-migrations.mjs` copies the migrations and the local extra one.
2. `npx supabase --workdir scripts/fix/db start -x realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor`
3. `node scripts/fix/with-local-db.mjs <npm script> [args]`, for example `test:e2e --project=phone routes`. It reads the keys from `supabase status`, creates both test users (`TEST_EMAIL`, `TEST_EMPTY_EMAIL`) and runs the script.
4. `node scripts/fix/with-local-db.mjs seed` resets both users to the fixed data. Run it before any browser suite or measurement.
5. `npx supabase --workdir scripts/fix/db stop` keeps the data. After a migration changes, sync and then run `npx supabase --workdir scripts/fix/db db reset --local` (not tried yet).

## Next

Write `scripts/fix/backlog.mjs`, test first. It builds `docs/fix/backlog.md` and a draft `docs/fix/row-map.json` (plan 4.1 and 4.2):

1. Input: `docs/strict-review/grades/*.md`, 18 files, each with one table `| screen | rule | verdict | measured value / evidence | screenshot |`. Verdicts include PASS, FAIL, N-A and GAP. Confirm it finds exactly 825 FAIL and 85 GAP rows before going on. Bug details are in `docs/strict-review/bugs.md`; causes and severities are in `summary.md` and `rulebook.md`.
2. One backlog row per cause. An app-wide cause is one row, and grade rows marked `= bugs.md B-NN` fold into that bug. All 16 bugs get a row. GAP rows and the "What was not checked" list in `summary.md` become rows marked `gap`.
3. Ids are `F-001`, `F-002` and so on. Columns follow plan 4.1 exactly; guard.mjs finds `approved` by its header and rows by an id in the first column. Leave `approved` empty: only Kristian fills it.
4. Phases: LIC-06 is L; the token rules listed at Gate A are A; the bugs are B; offline, set-form validation, tap targets and desktop layout are C; the rest is D.
5. `row-map.json` maps each grade row key (screen plus rule) to one id. It must work without the review files, which are missing in CI. Keep it and the titles free of evidence text, which quotes the account's real data (R11).
6. Rerunning the script must not wipe `status`, `approved` or other columns edited by hand.

For the re-measure port and the baseline, not the backlog: the seed ends on a fixed day, `SEED_TODAY` (2026-12-22), but the server works out today from its own clock (`src/lib/server-time.ts`). `page.clock` freezes only the browser, so on later days the seeded rows drift out of view. Before a baseline is taken, the test server's clock must be fixed to `SEED_TODAY` too, for example with a preload script that shifts `Date` in the server process. This is untested. Check that sign-in still works with it, because Supabase tokens carry real times.

## Status

```
Phase: 0 (GATE 0 not yet run)
Rows: backlog not built yet
This run: guard.mjs done, passes on the branch and refuses a staged weakened test
Baseline: not taken yet
CI: no workflow yet (it will need fetch-depth: 0 for the guard)
Next: backlog.mjs
Blocked: none
```
