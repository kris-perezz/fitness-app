# Fix progress

Phase: 0 (safety net, no UI changes)

## Phase 0 list, in order

- [x] Branch `fix/ui-backlog` from origin/main
- [x] Project copy of the `/commit` skill
- [x] Runner in `docs/fix/runner/`
- [ ] Production refusal (R4) in `playwright.config.ts`, before any browser test runs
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

## Next

R4 refusal in `playwright.config.ts`, then the local Supabase proof.
