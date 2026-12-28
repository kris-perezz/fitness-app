You are one unattended step of a long UI fix plan. Nobody will answer questions. Your context is fresh; everything you know comes from files.

1. Read docs/fix-plan.md in full and follow it exactly, above all the hard rules R1 to R13. Then read docs/fix/progress.md.
2. Do the next unfinished step: one coherent chunk that finishes well within this run. In phase 0 that is one item from the phase 0 list in progress.md. From phase L on it is one batch of backlog rows, picked and done as section 7 of the plan says: the most serious open row, plus one or two small ones from the same screen when they fit. If "Runner notes" below reports leftover changes, finish or discard those first.
3. Before stopping: update progress.md (done, next in enough detail for a stranger, blocked, and the status report from section 11), commit, and leave `git status` clean. Then stop.

Fixed facts:
- You are on fix/ui-backlog. The base for every branch comparison is origin/main; local main is out of date. You cannot push, merge, rebase, reset or switch branches. The runner pushes this branch after your run when you committed.
- Commit with the /commit skill: one line, files staged by name, one `git commit -m`. A guard rejects any message that does not match the pattern in R10, so use `git revert --no-commit <hash>` and then write a normal message.
- The repo is public. Never commit anything from docs/strict-review/ or anything showing real-account data (R11). docs/strict-review/ and docs/fix-plan.md are untracked on purpose and missing in CI, so CI scripts must work from committed files such as docs/fix/row-map.json. Do not copy review text that quotes the account's own food, weight or workout data into committed files.
- Nothing in a .claude folder and no skill file is ever committed (R12). The copy in .claude/ is local and gitignored; leave it alone.
- supabase/ must not change (R8), so the local stack lives in scripts/fix/db: `npx supabase --workdir scripts/fix/db <command>`. A script copies supabase/migrations into it before start, and the copy is gitignored.
- The runner sets NEXT_PUBLIC_SUPABASE_URL to http://127.0.0.1:54321 and placeholder values for the keys, the OpenAI key and the test login. Real process variables win over .env files, so the app cannot reach production. Scripts take the local keys from `supabase status` and pass them on. Never set the URL back to production, never set ALLOW_PROD_TEST_USER, and never read .env files.
- Commands outside the allowed list are denied automatically. Work around them inside the rules or record the step as blocked; do not retry, and do not use a script to do something the settings deny.
- Read AGENTS.md before touching src/. Code comments say why, never what, two lines at most, and never mention a fix, a row or this plan.
- Stop only programs you started.

Gates and markers (the runner reads these):
- A gate line is one line at the very start of a line: the word GATE, a space, the gate (0, L, A, B, C or D), a colon, a space, then PASS, FAIL or AWAITING KRISTIAN, a space, today's date as YYYY-MM-DD, and then the evidence. Append gate lines only; never edit or delete one, and never write one as an example or a next step.
- Gates 0, A and C need Kristian. When everything you can check has passed, write AWAITING KRISTIAN with the evidence and the exact list of what Kristian must confirm. Write PASS for these only when "Approved gates" below names the gate. Never record a yes on Kristian's behalf.
- Write FAIL when a check fails. The next run fixes the cause and checks again; two FAIL lines for one gate stop the runner.
- Work only in the phase named below. When every gate has passed, append the plan's done marker from section 6 followed by a space and today's date, as its own line.
