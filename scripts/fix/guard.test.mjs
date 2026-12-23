import assert from "node:assert/strict";
import { test } from "node:test";

const load = () => import("./guard.mjs");

test("anything in a .claude folder and any skill file is refused", async () => {
  const { agentFiles } = await load();
  const bad = [
    ".claude/settings.json",
    ".claude/skills/commit/SKILL.md",
    "docs/.claude/notes.md",
    "docs/fix/SKILL.md",
    ".CLAUDE/settings.json",
  ];
  assert.deepEqual(agentFiles([...bad, "src/app/page.tsx"]), bad);
});

test("ordinary files that only look similar are allowed", async () => {
  const { agentFiles } = await load();
  assert.deepEqual(agentFiles(["AGENTS.md", "docs/claude.md", "src/claude/x.ts", "src/skill.ts", ""]), []);
});

// Joined at run time: the guard reads this file too, and must find no switched-off test in it.
const off = (word, call = "test") => `${call}.${word}("a", () => {});`;
const SPEC = "e2e/a.spec.ts";
const BASELINE = "docs/fix/baseline.json";
const BACKLOG = "docs/fix/backlog.md";

const backlog = (...rows) =>
  ["| id | title | approved | commits |", "|---|---|---|---|", ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

/** Problems of one commit that changes one file, where `now` is what the file holds at the end of the branch. */
async function check({ message = "chore: x", path = SPEC, before, after, now = after, rows = "" }) {
  const { commitProblems } = await load();
  const commit = { id: "abc1234", message, changes: [{ path, before, after }] };
  return commitProblems(commit, (p) => (p === path ? now : null), rows);
}

test("switching a test off is refused, in every spelling", async () => {
  const added = [
    off("skip"),
    off("only"),
    off("fixme"),
    off("fail"),
    off("skip", "test.describe"),
    ["test('a', { skip", " true }, () => {});"].join(":"),
  ];
  for (const line of added) {
    const found = await check({ before: "", after: line });
    assert.equal(found.length, 1, line);
    assert.match(found[0], /^R1 abc1234 e2e\/a\.spec\.ts/);
  }
  assert.deepEqual(await check({ path: "src/a.ts", before: "", after: off("skip") }), []);
});

test("removing, changing or commenting out an assertion is refused, moving it is not", async () => {
  const a = "  await expect(page).toHaveURL('/log');";
  const b = "  assert.equal(x, 1);";
  assert.equal((await check({ before: `${a}\n${b}`, after: b })).length, 1);
  assert.equal((await check({ before: `${a}\n${b}`, after: a })).length, 1);
  assert.equal((await check({ before: `${a}\n${a}`, after: a })).length, 1);
  assert.equal((await check({ before: a, after: a.replace("/log", "/") })).length, 1);
  assert.equal((await check({ before: a, after: `// ${a.trim()}` })).length, 1);
  assert.deepEqual(await check({ before: `${a}\n${b}`, after: `${b}\n  ${a}` }), []);
});

test("deleting a test file is refused, and recreating it weaker does not hide that", async () => {
  const a = "expect(1).toBe(1);";
  const deleted = await check({ before: a, after: null });
  assert.equal(deleted.length, 1);
  assert.match(deleted[0], /deleted/);
  assert.equal((await check({ before: a, after: null, now: "" })).length, 1);
  assert.deepEqual(await check({ before: a, after: null, now: a }), []);
});

test("changing a threshold is refused, adding one is not", async () => {
  const path = "e2e/thresholds.ts";
  const before = "export const MAX_MS = 100;";
  assert.equal((await check({ path, before, after: "export const MAX_MS = 200;" })).length, 1);
  assert.deepEqual(await check({ path, before, after: `${before}\nexport const MIN_PX = 44;` }), []);
});

test("a baseline count may fall but never rise or disappear", async () => {
  const path = BASELINE;
  const json = (counts) => JSON.stringify({ "COL-01": counts });
  const before = json({ "/log": 5, "/foods": 2 });
  const raised = await check({ path, before, after: json({ "/log": 6, "/foods": 2 }) });
  assert.equal(raised.length, 1);
  assert.match(raised[0], /^R2 .*COL-01.*\/log.*5.*6/);
  assert.equal((await check({ path, before, after: json({ "/log": 5 }) })).length, 1);
  assert.equal((await check({ path, before, after: null })).length, 2);
  assert.deepEqual(await check({ path, before, after: json({ "/log": 0, "/foods": 2 }) }), []);
  // Partly undone is still above where it started.
  const partly = { path, before, after: json({ "/log": 9, "/foods": 2 }) };
  assert.equal((await check({ ...partly, now: json({ "/log": 6, "/foods": 2 }) })).length, 1);
});

test("the off-scale list may shrink but never grow, not even with a new entry", async () => {
  const path = "docs/fix/off-scale.json";
  const before = JSON.stringify({ "src/a.tsx": { "px-5": 2, "py-10": 1 } });
  assert.deepEqual(await check({ path, before: null, after: before }), []);
  assert.deepEqual(await check({ path, before, after: JSON.stringify({ "src/a.tsx": { "px-5": 1 } }) }), []);
  for (const grown of [
    { "src/a.tsx": { "px-5": 3, "py-10": 1 } },
    { "src/a.tsx": { "px-5": 2, "py-10": 1, "p-7": 1 } },
    { "src/a.tsx": { "px-5": 2 }, "src/b.tsx": { "py-10": 1 } },
  ]) {
    const found = await check({ path, before, after: JSON.stringify(grown) });
    assert.equal(found.length, 1);
    assert.match(found[0], /^R6 abc1234 docs\/fix\/off-scale\.json/);
  }
  assert.equal((await check({ path, before, after: null })).length, 1);
});

test("deleting the off-scale list and adding it again does not let it grow", async () => {
  const { keepLastList } = await load();
  const path = "docs/fix/off-scale.json";
  const steps = [[null, "first"], ["first", null], [null, "second"]];
  const commits = steps.map(([before, after]) => ({ changes: [{ path, before, after }] }));
  keepLastList(commits);
  assert.deepEqual(commits.map((c) => c.changes[0].before), [null, "first", "first"]);
});

test("a weakening that a later commit undid no longer counts", async () => {
  assert.deepEqual(await check({ before: "", after: off("skip"), now: "" }), []);
  const path = BASELINE;
  assert.deepEqual(await check({ path, before: '{"a":1}', after: '{"a":2}', now: '{"a":1}' }), []);
});

test("only a row Kristian approved, named in that commit, excuses a weakening", async () => {
  const rows = backlog(["F-001", "a", "kristian: flaky on CI", ""], ["F-002", "b", "", ""], ["F-003", "c", "kristian:", ""]);
  const change = { before: "", after: off("skip"), rows };
  assert.deepEqual(await check({ ...change, message: "test: x [F-001]" }), []);
  for (const message of ["test: x [F-002]", "test: x [F-003]", "test: x [F-009]", "test: x F-001"]) {
    assert.equal((await check({ ...change, message })).length, 1, message);
  }
});

test("a fix commit names its rows and changes no others", async () => {
  const before = backlog(["F-001", "a", "", ""], ["F-002", "b", "", ""]);
  const both = backlog(["F-001", "a", "", "x"], ["F-002", "b", "", "y"]);
  const change = { path: BACKLOG, before, after: both };
  assert.deepEqual(await check({ ...change, message: "fix: x [F-001, F-002]" }), []);
  assert.match((await check({ ...change, message: "fix: x [F-001]" })).join(), /^R5 .*F-002/);
  assert.match((await check({ ...change, message: "fix: x" })).join(), /^R5 /);
  assert.deepEqual(await check({ ...change, message: "docs: x" }), []);
});

test("commit messages are one line with a known type", async () => {
  const good = ["fix: raise the ring [F-004]", "docs: x"];
  const bad = ["Fix: x", "wip", "style: x", "fix:x", "docs: x\n\nbody", "docs: a \u2014 b", "Revert \"docs: x\"", ""];
  const change = { before: "", after: "" };
  for (const message of good) assert.deepEqual(await check({ ...change, message }), [], message);
  for (const message of bad) assert.match((await check({ ...change, message })).join(), /R10 /, message);
});

test("review records, the schema, logins, env files and private output are refused", async () => {
  const { lockedFiles } = await load();
  const bad = [
    "docs/strict-review/summary.md",
    "supabase/migrations/0099_x.sql",
    "e2e/.auth/user.json",
    ".env.local",
    "scripts/.env",
    "docs/fix/private/x.png",
  ];
  const good = ["docs/strict-review/scripts/a.mjs", "scripts/fix/db/supabase/config.jsonc", "src/env.ts", "src/auth/a.ts"];
  assert.deepEqual(lockedFiles([...bad, ...good]).map((f) => f.path), bad);
});

test("every script that reaches a database must refuse production first", async () => {
  const { missingRefusals } = await load();
  const call = 'import { assertLocalSupabase } from "./local-only.mjs";\n// why\nassertLocalSupabase();\n';
  const files = {
    "playwright.config.ts": call,
    "scripts/fix/seed.mjs": `${call}db.from(t).delete().eq(owner, id);`,
    "scripts/fix/with-local-db.mjs": `const env = {};\n${call}`,
    "scripts/fix/measure.mjs": call,
  };
  const run = (change) => {
    const all = { ...files, ...change };
    return missingRefusals(Object.keys(all), (p) => all[p]);
  };
  assert.deepEqual(run({}), []);
  for (const path of Object.keys(files)) {
    assert.equal(run({ [path]: files[path].replace("\nassert", "\n// assert") }).length, 1, `${path} commented out`);
    assert.equal(run({ [path]: null }).length, 1, `${path} missing`);
  }
  assert.equal(run({ "scripts/fix/measure.mjs": `fetch(url);\n${call}` }).length, 1);
  assert.equal(run({ "scripts/fix/measure/measure-tap.mjs": "fetch(url);" }).length, 1);
  assert.equal(run({ "scripts/fix/seed.mjs": `${call}db.from(t).delete();` }).length, 1);
  assert.equal(run({ "scripts/fix/seed.mjs": call }).length, 1);
});
