// Checks that every review row has a backlog row and every worked-on backlog row has a real test:
//   node scripts/fix/coverage.mjs
// CI has no docs/strict-review/, so the comparison with the review itself only runs on this PC.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { cells, COLUMNS, parseGrades } from "./backlog.mjs";
import { CAUSES } from "./causes.mjs";

const TOTALS = { fail: 825, gap: 85 };
const BUGS = Array.from({ length: 16 }, (_, i) => `B-${String(i + 1).padStart(2, "0")}`);
const STATUSES = ["open", "red", "fixed", "verified", "wontfix"];
const KINDS = [["fail", "C1"], ["gap", "C4"]];

/** Backlog rows as objects by column name, with the number of cells found as `size`. */
function parseBacklog(markdown) {
  return markdown
    .split("\n")
    .filter((l) => /^\|\s*F-/.test(l))
    .map(cells)
    .map((row) => ({ ...Object.fromEntries(COLUMNS.map((c, i) => [c, row[i] ?? ""])), size: row.length }));
}

/** Whether `path "name"` is a switched-on test, with the name written as it is in the source. */
function testExists(reference, read) {
  const [, path, name] = reference.match(/^((?:e2e|src)\/\S+) "(.+)"$/) ?? [];
  if (!path) return false;
  const code = (read(path) ?? "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  const title = RegExp.escape(name.replaceAll("\\|", "|"));
  return new RegExp(`(?<![\\w.])test\\(\\s*(["'\`])${title}\\1`).test(code);
}

function rowProblems({ id, test, manual, status, approved }, read) {
  const problems = [];
  if (!STATUSES.includes(status)) problems.push(`${id} has an unknown status: ${status}`);
  if (status === "wontfix" && !/^kristian:\s*\S/.test(approved)) {
    problems.push(`${id} is wontfix without Kristian's reason`);
  }
  if (test.startsWith("manual:")) {
    if (test === "manual:") problems.push(`C2 ${id} is manual without a reason`);
    if (!manual) problems.push(`C2 ${id} is manual without a check step`);
  } else if (test) {
    for (const reference of test.split(/(?<="); /)) {
      if (!testExists(reference, read)) problems.push(`C3 ${id} names a test that does not exist: ${reference}`);
    }
  } else if (["red", "fixed", "verified"].includes(status)) {
    problems.push(`C2 ${id} is ${status} without a test`);
  }
  return problems;
}

/** Everything wrong with the map and the backlog. `review` holds the review's own keys, when it is present. */
export function coverageProblems({ map, backlog, required, totals, bugs, read, review }) {
  const problems = [];
  const rows = parseBacklog(backlog);
  const ids = new Set();
  for (const row of rows) {
    if (ids.has(row.id)) problems.push(`${row.id} is in the backlog twice`);
    ids.add(row.id);
  }

  for (const [kind, rule] of KINDS) {
    const name = kind.toUpperCase();
    const mapped = Object.entries(map[kind] ?? {});
    if (mapped.length !== totals[kind]) problems.push(`${rule} ${mapped.length} ${name} rows mapped, not ${totals[kind]}`);
    for (const [key, id] of mapped) {
      if (!ids.has(id)) problems.push(`${rule} ${key} is mapped to ${id}, which is not in the backlog`);
    }
    if (!review) continue;
    const [inMap, inReview] = [new Set(mapped.map(([key]) => key)), new Set(review[kind])];
    for (const key of inReview.difference(inMap)) {
      problems.push(`${rule} ${key} is a ${name} row in the review but not in the map`);
    }
    for (const key of inMap.difference(inReview)) {
      problems.push(`${rule} ${key} is in the map but not a ${name} row in the review`);
    }
  }

  for (const id of required) if (!ids.has(id)) problems.push(`C4 ${id} is a known cause without a backlog row`);
  for (const bug of bugs) {
    if (!rows.some((row) => row.source === `bug ${bug}`)) problems.push(`C1 ${bug} has no backlog row`);
  }
  for (const row of rows) {
    if (row.size !== COLUMNS.length) problems.push(`${row.id} has ${row.size} columns, not ${COLUMNS.length}`);
    else problems.push(...rowProblems(row, read));
  }
  return problems;
}

if (import.meta.main) {
  const root = new URL("../../", import.meta.url);
  const read = (path) => (existsSync(new URL(path, root)) ? readFileSync(new URL(path, root), "utf8") : null);
  const map = JSON.parse(read("docs/fix/row-map.json"));
  const backlog = read("docs/fix/backlog.md");

  const grades = "docs/strict-review/grades/";
  let review;
  if (existsSync(new URL(grades, root))) {
    const found = readdirSync(new URL(grades, root))
      .filter((f) => f.endsWith(".md"))
      .flatMap((f) => parseGrades(read(grades + f)));
    const keys = (kind) => found.filter((r) => r.verdict === kind).map((r) => `${r.screen} ${r.rule}`);
    review = { fail: keys("FAIL"), gap: keys("GAP") };
  }

  const required = CAUSES.map((cause) => cause.id);
  const problems = coverageProblems({ map, backlog, required, totals: TOTALS, bugs: BUGS, read, review });

  const count = (kind) => `${Object.keys(map[kind] ?? {}).length}/${TOTALS[kind]} ${kind.toUpperCase()}`;
  const rows = parseBacklog(backlog);
  const untested = rows.filter((row) => row.status === "open" && !row.test).length;
  console.log(`coverage: ${count("fail")} and ${count("gap")} rows mapped to ${rows.length} backlog rows (${map.status})`);
  console.log(`coverage: ${untested} open rows have no test yet`);
  console.log(`coverage: ${review ? "map compared with the review's grade files" : "review not present, comparison skipped"}`);
  for (const problem of problems) console.error(problem);
  if (problems.length) {
    console.error(`coverage: ${problems.length} problems`);
    process.exitCode = 1;
  }
}
