# Fix progress

Phase: 0 (safety net, no UI changes)

## Phase 0 list, in order

- [x] Branch `fix/ui-backlog` from origin/main
- [x] Project copy of the `/commit` skill
- [x] Runner in `docs/fix/runner/`
- [x] Production refusal (R4) in `playwright.config.ts`, before any browser test runs
- [ ] Local Supabase: CLI as a dev dependency, all 42 migrations from empty, app signs in and loads all 14 routes, memory use recorded (plan 5.1)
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

None yet.

## Run log

- Setup (2026-12-22): branch, runner and skill copy. Kristian set branch protection on main (pull request required, force push and deletion blocked). The `ci` check can be added once CI has run.
- R4 refusal (2026-12-22): `scripts/fix/local-only.mjs` exports `assertLocalSupabase()`, called first in `playwright.config.ts`. It accepts only loopback hosts, and an unset URL counts as production because Next.js would read `.env.local`. Red proof in `docs/fix/red/phase0-local-only.txt` (4 of 5 failed at b150119), green at 5e76cc1. `npm test` now also runs `scripts/fix/**/*.test.mjs`: 147 pass. Type check and `check:ui` clean; lint has 0 errors and 27 warnings, all in the untracked `docs/strict-review/scripts/`. The browser suite itself was not run: it needs the local stack.

## Next

Local Supabase proof (plan 5.1). Docker was running on 2026-12-22 (29.10.2, 16.3 GB visible to it). Steps:

1. `npm install -D supabase`, then `npx supabase --workdir scripts/fix/db init`.
2. Write a script in `scripts/fix/` that copies `supabase/migrations` (0001 to 0042) into `scripts/fix/db/supabase/migrations`. Add that copy and the CLI's temp folders to `.gitignore`. Never edit `supabase/`.
3. Start the stack and confirm all 42 migrations apply from empty. Record anything production has that the migrations lack (auth settings, buckets, catalogue data) and recreate it in a local seed file.
4. Sign in and load all 14 routes against it. Take the keys from `supabase status` and pass them as process variables.
5. Record memory with `docker stats --no-stream`.

If this is too much for one run, stop after step 3 and note it here.

Later scripts: the seed script and every measure script must call `assertLocalSupabase()` before anything else, and guard.mjs must fail if any of those calls, or the one in `playwright.config.ts`, is removed.

## Status

```
Phase: 0 (GATE 0 not yet run)
Rows: backlog not built yet
This run: production refusal (R4) in the Playwright config
Baseline: not taken yet
CI: no workflow yet
Next: local Supabase proof
Blocked: none
```
