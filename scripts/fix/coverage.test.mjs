import assert from "node:assert/strict";
import { test } from "node:test";
import { coverageProblems } from "./coverage.mjs";

const HEAD =
  "| id | title | source | rules | sev | screens | phase | test | manual | status | approved | before → after | commits |";
const RING = 'e2e/ring.spec.ts "F-001 ring is 3:1"';

const row = (id, { source = "review", test = "", manual = "", status = "open", approved = "" } = {}) =>
  `| ${id} | Title | ${source} | COL-02 | S2 | log | A | ${test} | ${manual} | ${status} | ${approved} |  |  |`;

const files = {
  "e2e/ring.spec.ts": [
    'test("F-001 ring is 3:1", async () => {});',
    '// test("F-001 commented out", async () => {});',
    // Split so the guard does not read this fixture as a switched-off test.
    `test.${"skip"}("F-001 switched off", async () => {});`,
    "for (const path of PATHS) {",
    "  test(`F-001 ${path} has a ring`, async () => {});",
    "}",
    'test("F-001 kg | lb", async () => {});',
  ].join("\n"),
  "scripts/ring.test.mjs": 'test("F-001 ring is 3:1", () => {});',
};

/** Problems of a small valid backlog with some parts replaced. */
const problems = ({ rows = [row("F-001"), row("F-002", { source: "gap" })], ...rest } = {}) =>
  coverageProblems({
    map: { status: "draft", fail: { "log COL-02": "F-001", "foods COL-02": "F-001" }, gap: { "log INT-05": "F-002" } },
    backlog: [HEAD, ...rows].join("\n"),
    required: ["F-001", "F-002"],
    totals: { fail: 2, gap: 1 },
    bugs: [],
    read: (path) => files[path] ?? null,
    ...rest,
  });
const withRow = (values) => problems({ rows: [row("F-001", values), row("F-002", { source: "gap" })] });

test("a complete map and backlog have no problems", () => {
  assert.deepEqual(problems(), []);
});

test("a review row missing from the map is refused", () => {
  const map = { status: "draft", fail: { "log COL-02": "F-001" }, gap: {} };
  assert.deepEqual(problems({ map }), ["C1 1 FAIL rows mapped, not 2", "C4 0 GAP rows mapped, not 1"]);
});

test("a review row mapped to a row the backlog lacks is refused by its key", () => {
  const map = { status: "draft", fail: { "log COL-02": "F-001", "foods COL-02": "F-009" }, gap: { "log INT-05": "F-008" } };
  assert.deepEqual(problems({ map }), [
    "C1 foods COL-02 is mapped to F-009, which is not in the backlog",
    "C4 log INT-05 is mapped to F-008, which is not in the backlog",
  ]);
});

test("a map that differs from the review is refused by its keys", () => {
  const review = { fail: ["log COL-02", "train COL-02"], gap: ["log INT-05"] };
  assert.deepEqual(problems({ review }), [
    "C1 train COL-02 is a FAIL row in the review but not in the map",
    "C1 foods COL-02 is in the map but not a FAIL row in the review",
  ]);
});

test("a cause or a bug without a backlog row is refused", () => {
  assert.deepEqual(problems({ required: ["F-001", "F-002", "F-003"] }), ["C4 F-003 is a known cause without a backlog row"]);
  assert.deepEqual(problems({ bugs: ["B-01"] }), ["C1 B-01 has no backlog row"]);
  assert.deepEqual(
    problems({ bugs: ["B-01"], rows: [row("F-001", { source: "bug B-01" }), row("F-002", { source: "gap" })] }),
    [],
  );
});

test("a repeated id, an unknown status and a broken row are refused", () => {
  assert.deepEqual(problems({ rows: [row("F-001"), row("F-001"), row("F-002")] }), ["F-001 is in the backlog twice"]);
  assert.deepEqual(withRow({ status: "done" }), ["F-001 has an unknown status: done"]);
  assert.deepEqual(problems({ rows: [row("F-001"), row("F-002"), "| F-003 | short |"] }), ["F-003 has 2 columns, not 13"]);
});

test("a row past open needs a test, but an open or refused one does not", () => {
  for (const status of ["red", "fixed", "verified"]) {
    assert.deepEqual(withRow({ status }), [`C2 F-001 is ${status} without a test`]);
    assert.deepEqual(withRow({ status, test: RING }), []);
  }
  assert.deepEqual(withRow({ status: "wontfix", approved: "kristian: not worth it" }), []);
});

test("a manual test needs a reason and a check step", () => {
  assert.deepEqual(withRow({ test: "manual: needs a camera", manual: "Scan a barcode" }), []);
  assert.deepEqual(withRow({ test: "manual: needs a camera" }), ["C2 F-001 is manual without a check step"]);
  assert.deepEqual(withRow({ test: "manual:", manual: "Scan a barcode" }), ["C2 F-001 is manual without a reason"]);
});

test("a named test must exist in e2e or src and be switched on", () => {
  const missing = (value) => [`C3 F-001 names a test that does not exist: ${value}`];
  assert.deepEqual(withRow({ test: 'e2e/ring.spec.ts "F-001 ${path} has a ring"' }), []);
  assert.deepEqual(withRow({ test: 'e2e/ring.spec.ts "F-001 kg \\| lb"' }), []);
  assert.deepEqual(withRow({ test: `${RING}; e2e/gone.spec.ts "F-001"` }), missing('e2e/gone.spec.ts "F-001"'));
  for (const value of [
    'e2e/ring.spec.ts "F-001 ring"',
    'e2e/ring.spec.ts "F-001 commented out"',
    'e2e/ring.spec.ts "F-001 switched off"',
    'scripts/ring.test.mjs "F-001 ring is 3:1"',
    "e2e/ring.spec.ts",
  ]) {
    assert.deepEqual(withRow({ test: value }), missing(value));
  }
});

test("wontfix needs Kristian's reason", () => {
  for (const approved of ["", "kristian:", "agent: too hard"]) {
    assert.deepEqual(withRow({ status: "wontfix", approved }), ["F-001 is wontfix without Kristian's reason"]);
  }
});
