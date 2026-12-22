import assert from "node:assert/strict";
import { test } from "node:test";
import { groupRows, parseGrades, renderBacklog } from "./backlog.mjs";

const GRADES = `# Grades
- **COL-02** (2): log, foods

| screen | rule | verdict | measured value / evidence | screenshot |
|---|---|---|---|---|
| log | COL-02 | FAIL | faint ring | [a.png](a.png) |
| foods | COL-02 | FAIL | faint ring |  |
| train | COL-02 | FAIL | menu \\| highlight |  |
| train | INT-05 | GAP | not observed |  |
| log | INT-05 | N-A | says FAIL in the text |  |
`;
const rows = parseGrades(GRADES);
const causes = [
  { id: "F-001", title: "Focus ring is too faint", phase: "D", fail: { "COL-02": "*" } },
  { id: "F-002", title: "Menu highlight is too faint", phase: "A", source: "bug B-01", fail: { "COL-02": "train" } },
  { id: "F-003", title: "Offline was not checked", phase: "D", source: "gap", gap: { "INT-05": "*" } },
];
const severities = { "COL-02": "S2", "INT-05": "S3" };
const cells = (markdown, id) =>
  markdown.split("\n").find((l) => l.startsWith(`| ${id} |`)).split("|").slice(1, -1).map((c) => c.trim());

test("only FAIL and GAP table rows are read, by their verdict column", () => {
  assert.deepEqual(
    rows.map((r) => `${r.screen} ${r.rule} ${r.verdict}`),
    ["log COL-02 FAIL", "foods COL-02 FAIL", "train COL-02 FAIL", "train INT-05 GAP"],
  );
});

test("a cause that names a screen wins over one that takes the rest of the rule", () => {
  assert.deepEqual(groupRows(rows, causes), {
    fail: { "foods COL-02": "F-001", "log COL-02": "F-001", "train COL-02": "F-002" },
    gap: { "train INT-05": "F-003" },
  });
});

test("a row without a cause is refused", () => {
  assert.throws(() => groupRows(rows, causes.slice(1)), /no cause: foods COL-02/);
});

test("a row claimed by two causes is refused", () => {
  const twice = { id: "F-004", title: "Twice", phase: "D", fail: { "COL-02": "train" } };
  assert.throws(() => groupRows(rows, [...causes, twice]), /two causes: train COL-02/);
});

test("a cause naming a row the review does not have is refused", () => {
  const stale = { id: "F-004", title: "Stale", phase: "D", fail: { "COL-02": "goals" } };
  assert.throws(() => groupRows(rows, [...causes, stale]), /not in the review: goals COL-02/);
});

test("a repeated id and a repeated grade row are refused", () => {
  assert.throws(() => groupRows(rows, [...causes, { ...causes[0], fail: {} }]), /repeated id: F-001/);
  assert.throws(() => groupRows([...rows, rows[0]], causes), /repeated row: log COL-02/);
});

test("the table has the plan's columns, in working order, with approval left empty", () => {
  const markdown = renderBacklog(causes, groupRows(rows, causes), severities, "");
  const lines = markdown.split("\n").filter((l) => l.startsWith("|"));
  assert.equal(
    lines[0],
    "| id | title | source | rules | sev | screens | phase | test | manual | status | approved | before → after | commits |",
  );
  assert.deepEqual(lines.slice(2).map((l) => l.split("|")[1].trim()), ["F-002", "F-001", "F-003"]);
  assert.deepEqual(cells(markdown, "F-001"), [
    "F-001", "Focus ring is too faint", "review", "COL-02", "S2", "log, foods", "D", "", "", "open", "", "2 →", "",
  ]);
  assert.equal(cells(markdown, "F-003")[2], "gap");
});

test("a rerun keeps hand-edited columns and rows added by hand", () => {
  const first = renderBacklog(causes, groupRows(rows, causes), severities, "");
  const edited =
    first.replace(/^\| F-001 .*$/m, "| F-001 | Old title | review | COL-02 | S2 | log | D | ring.spec.ts | look | fixed | kristian: ok | 2 → 0 | abc1234 |") +
    "| F-900 | Added by a critic | review | COL-02 | S3 | log | D |  |  | open |  |  |  |\n";
  const again = renderBacklog(causes, groupRows(rows, causes), severities, edited);
  assert.deepEqual(cells(again, "F-001"), [
    "F-001", "Focus ring is too faint", "review", "COL-02", "S2", "log, foods", "D",
    "ring.spec.ts", "look", "fixed", "kristian: ok", "2 → 0", "abc1234",
  ]);
  assert.equal(cells(again, "F-900")[1], "Added by a critic");
  assert.equal(renderBacklog(causes, groupRows(rows, causes), severities, again), again);
});
