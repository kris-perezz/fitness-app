// Builds docs/fix/backlog.md and docs/fix/row-map.json from the review and the causes in causes.mjs:
//   node scripts/fix/backlog.mjs
// It needs docs/strict-review/, which is never committed, so it runs on this PC only.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

export const COLUMNS = [
  "id", "title", "source", "rules", "sev", "screens", "phase",
  "test", "manual", "status", "approved", "before → after", "commits",
];
const BY_HAND = COLUMNS.slice(7);
const PHASES = ["L", "A", "B", "C", "D"];
const SCREENS = [
  "log", "logmonth", "foods", "recipes", "recipe", "goals", "progress", "trends", "train", "workout", "exercise",
  "privacy", "terms", "notfound", "addsheet", "addsheetmenu", "entrydrawer", "foodsave", "newrecipe", "addingredient",
  "deleterecipeconfirm", "goalshint", "thememenu", "whichday", "weighin", "exercisepicker",
];

export const cells = (line) => line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
const words = (text) => text.split(/\s+/).filter(Boolean);
const sorted = (map) => Object.fromEntries([...map].sort(([a], [b]) => (a < b ? -1 : 1)));

/** The FAIL and GAP rows of one grade file. */
export function parseGrades(markdown) {
  return markdown
    .split("\n")
    .filter((l) => l.startsWith("|"))
    .map(cells)
    .filter(([, , verdict]) => verdict === "FAIL" || verdict === "GAP")
    .map(([screen, rule, verdict]) => ({ screen, rule, verdict }));
}

/** Gives every review row exactly one cause, or throws with everything that is wrong. */
export function groupRows(rows, causes) {
  const problems = [];
  const ids = new Set();
  for (const { id } of causes) {
    if (ids.has(id)) problems.push(`repeated id: ${id}`);
    ids.add(id);
  }

  const group = (kind) => {
    const keys = new Set();
    for (const { screen, rule, verdict } of rows) {
      if (verdict !== kind.toUpperCase()) continue;
      if (keys.has(`${screen} ${rule}`)) problems.push(`repeated row: ${screen} ${rule}`);
      keys.add(`${screen} ${rule}`);
    }
    const named = new Map();
    const rest = new Map();
    for (const cause of causes) {
      for (const [rule, screens] of Object.entries(cause[kind] ?? {})) {
        const [target, claims] = screens === "*" ? [rest, [rule]] : [named, words(screens).map((s) => `${s} ${rule}`)];
        for (const claim of claims) {
          if (target.has(claim)) problems.push(`two causes: ${claim} (${target.get(claim)}, ${cause.id})`);
          if (target === named && !keys.has(claim)) problems.push(`not in the review: ${claim} (${cause.id})`);
          target.set(claim, cause.id);
        }
      }
    }
    const mapped = new Map();
    for (const key of keys) {
      const id = named.get(key) ?? rest.get(key.split(" ")[1]);
      if (id) mapped.set(key, id);
      else problems.push(`no cause: ${key}`);
    }
    return sorted(mapped);
  };

  const map = { fail: group("fail"), gap: group("gap") };
  if (problems.length) throw new Error(problems.join("\n"));
  return map;
}

/** The backlog, sorted in working order. Hand-edited columns and rows of `previous` survive. */
export function renderBacklog(causes, map, severities, previous) {
  const table = previous.split("\n").filter((l) => l.startsWith("|"));
  const old = new Map(table.filter((l) => /^F-\d+$/.test(cells(l)[0])).map((l) => [cells(l)[0], l]));

  const rows = causes.map((cause) => {
    const fails = Object.keys(map.fail).filter((k) => map.fail[k] === cause.id);
    const keys = [...fails, ...Object.keys(map.gap).filter((k) => map.gap[k] === cause.id)].map((k) => k.split(" "));
    const rules = [...new Set([...keys.map(([, rule]) => rule), ...words(cause.rules ?? "")])].sort();
    const screens = new Set([...keys.map(([screen]) => screen), ...words(cause.screens ?? "")]);
    const row = {
      id: cause.id,
      title: cause.title,
      source: cause.source ?? "review",
      rules: rules.join(", "),
      sev: cause.sev ?? rules.map((r) => severities[r]).sort()[0],
      screens: screens.size === SCREENS.length ? "all" : SCREENS.filter((s) => screens.has(s)).join(", "),
      phase: cause.phase,
      test: cause.test ?? "",
      manual: cause.manual ?? "",
      status: "open",
      approved: "",
      "before → after": fails.length ? `${fails.length} →` : "",
      commits: "",
    };
    if (old.has(cause.id)) {
      const was = cells(old.get(cause.id));
      for (const column of BY_HAND) {
        const value = was[COLUMNS.indexOf(column)] ?? "";
        // A count with no result yet was written by this script, so it follows the grouping.
        if (!/^(\d+ →)?$/.test(value)) row[column] = value;
      }
    }
    return row;
  });
  rows.sort(
    (a, b) =>
      PHASES.indexOf(a.phase) - PHASES.indexOf(b.phase) || a.sev.localeCompare(b.sev) || a.id.localeCompare(b.id),
  );

  const known = new Set(causes.map((c) => c.id));
  const added = [...old].filter(([id]) => !known.has(id)).map(([, line]) => line);
  const line = (values) => `| ${values.join(" | ")} |`;
  return `${[
    "# Fix backlog",
    "",
    "One row per cause, in working order: phase, then severity. `scripts/fix/backlog.mjs` writes the columns up to",
    "phase; the rest are edited by hand and survive a rerun. Only Kristian fills in `approved`.",
    "The first number in `before → after` is how many review rows failed for this cause.",
    "",
    line(COLUMNS),
    line(COLUMNS.map(() => "---")),
    ...rows.map((row) => line(COLUMNS.map((c) => row[c]))),
    ...added,
  ].join("\n")}\n`;
}

if (import.meta.main) {
  const { CAUSES } = await import("./causes.mjs");
  const review = new URL("../../docs/strict-review/", import.meta.url);
  const out = new URL("../../docs/fix/", import.meta.url);
  const read = (url) => (existsSync(url) ? readFileSync(url, "utf8") : "");

  const rows = readdirSync(new URL("grades/", review))
    .filter((f) => f.endsWith(".md"))
    .flatMap((f) => parseGrades(readFileSync(new URL(`grades/${f}`, review), "utf8")));
  const severities = Object.fromEntries(
    read(new URL("rulebook.md", review))
      .split("\n")
      .filter((l) => /^\| [A-Z0-9]+-\d+ \|/.test(l))
      .map((l) => [cells(l)[0], cells(l).at(-1)]),
  );

  const map = groupRows(rows, CAUSES);
  const mapUrl = new URL("row-map.json", out);
  const previous = JSON.parse(read(mapUrl) || '{"status":"draft"}');
  const { status, ...was } = previous;
  if (status === "frozen" && JSON.stringify(was) !== JSON.stringify(map)) {
    throw new Error("row-map.json is frozen and the causes no longer match it");
  }
  writeFileSync(mapUrl, `${JSON.stringify({ status, ...map }, null, 2)}\n`);
  const backlogUrl = new URL("backlog.md", out);
  writeFileSync(backlogUrl, renderBacklog(CAUSES, map, severities, read(backlogUrl)));

  const count = (o) => Object.keys(o).length;
  console.log(`backlog: ${CAUSES.length} rows from ${count(map.fail)} FAIL and ${count(map.gap)} GAP rows`);
}
