# Fix progress

Phase: 0 (safety net, no UI changes)

## Phase 0 list, in order

- [x] Branch `fix/ui-backlog` from origin/main
- [x] Project copy of the `/commit` skill
- [x] Runner in `docs/fix/runner/`
- [x] Production refusal (R4) in `playwright.config.ts`, before any browser test runs
- [x] Local Supabase: CLI as a dev dependency, all 42 migrations from empty, app signs in and loads all 14 routes, memory use recorded (plan 5.1)
- [ ] `scripts/fix/seed.mjs`: seeded test user and empty test user, with the R4 refusal
- [ ] `scripts/fix/guard.mjs` (R1 to R11), with a unit test
- [ ] `scripts/fix/backlog.mjs`: `docs/fix/backlog.md` and a draft `docs/fix/row-map.json`
- [ ] `scripts/fix/coverage.mjs`: 825/825 FAIL rows mapped, GAP rows included
- [ ] Re-measure port: `npm run measure`
- [ ] Existing suites green against local Supabase
- [ ] `docs/fix/baseline.json` and the first baseline report
- [ ] `.github/workflows/ci.yml`, green on the branch
- [ ] Gate 0: the two scratch commits rejected by guard.mjs, output saved, commits reverted

## Questions for Kristian

1. (Not blocking) Production has 54 exercises that no migration creates, so a fresh database fails at 0016. The local copy gets them from `scripts/fix/db/local-migrations/`. Ids, muscles and aliases come from migrations 0013 and 0015, but display names, `muscle_group`, `equipment` and `load_is_per_side` are inferred from the ids. Do any differ from production in a way that matters?

## Run log

- Setup (2026-12-22): branch, runner and skill copy. Kristian set branch protection on main (pull request required, force push and deletion blocked). The `ci` check can be added once CI has run.
- R4 refusal (2026-12-22): `scripts/fix/local-only.mjs` exports `assertLocalSupabase()`, called first in `playwright.config.ts`. It accepts only loopback hosts, and an unset URL counts as production because Next.js would read `.env.local`. Red proof in `docs/fix/red/phase0-local-only.txt` (4 of 5 failed at b150119), green at 5e76cc1. `npm test` now also runs `scripts/fix/**/*.test.mjs`: 147 pass. Type check and `check:ui` clean; lint has 0 errors and 27 warnings, all in the untracked `docs/strict-review/scripts/`. The browser suite itself was not run: it needs the local stack.

- Local Supabase (2026-12-22): works, so the plan 5.2 fallback is not needed (717ebbe).
  - The 42 migrations alone fail at 0016 on an empty database, because 54 exercises came from an import that is in no migration (`docs/fix/red/phase0-migrations.txt`). `scripts/fix/db/local-migrations/00125_imported_exercises.sql` recreates them, and a unit test ties its ids to 0010 and 0013. With it, all 42 apply.
  - `e2e/routes.spec.ts` signs in and loads the review's 14 routes (13 pages plus not-found) with no page error and no failed request: 15 of 15 pass at phone width, including sign-in. The other browser specs were not run.
  - Memory: 210 MB idle and 315 MB after the run, for the four containers started.
  - `npm test` 148 pass, type check and `check:ui` clean, lint 0 errors and the same 27 warnings in the untracked review scripts.
  - The app uses no storage buckets, realtime or edge functions. Production's auth settings were not compared, since runs cannot read them. The local stack uses the CLI defaults: sign-up on, no email confirmation, 6-character passwords, 30 sign-ins per 5 minutes.
  - `scripts/fix/db/supabase/config.jsonc` is the CLI's default file: runs may not edit files in a folder named `supabase`. Services are left out with `-x` instead.

## Using the local stack

1. `node scripts/fix/sync-migrations.mjs` copies the migrations and the local extra one.
2. `npx supabase --workdir scripts/fix/db start -x realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor`
3. `node scripts/fix/with-local-db.mjs <npm script> [args]`, for example `test:e2e --project=phone routes`. It reads the keys from `supabase status`, creates the test user and runs the script.
4. `npx supabase --workdir scripts/fix/db stop` keeps the data. After a migration changes, sync and then run `npx supabase --workdir scripts/fix/db db reset --local` (not tried yet).

## Next

`scripts/fix/seed.mjs` (plan 4.3 and R4):

1. Call `assertLocalSupabase()` first. Start it through `with-local-db.mjs`, which only runs npm scripts, so add an npm script such as `seed`.
2. Two users: the seeded one (`TEST_EMAIL`, e2e@example.test) and an empty one. `with-local-db.mjs` creates only the first today.
3. Look up each user id by email and print it. Delete and insert only where `user_id` equals it.
4. Fixed data set: about 60 days of food, 30 sessions, recipes, weigh-ins and one long training gap. All invented, never copied from the real account (R11). Use fixed dates so that a frozen clock gives the same screens every time. `workouts` allows one session per day (0012).
5. Seeding twice must give the same rows. Then run `test:e2e --project=phone routes` again on the seeded user.

Later scripts: the seed script and every measure script must call `assertLocalSupabase()` before anything else, and guard.mjs must fail if any of those calls, or the one in `playwright.config.ts`, is removed.

## Status

```
Phase: 0 (GATE 0 not yet run)
Rows: backlog not built yet
This run: local Supabase proven, all 42 migrations apply and 14 of 14 routes load
Baseline: not taken yet
CI: no workflow yet
Next: seed script
Blocked: none
```
