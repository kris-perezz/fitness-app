// Checks every commit since origin/main plus whatever is staged:
//   node scripts/fix/guard.mjs [--new] [--message "the commit message you are about to use"]
// --new checks only the commits that are not pushed yet. The runner and CI check them all at every push.
// R3 and R9 are not here: critic rounds and the runner settings cover them. For R6 only the list of
// allowed uses is checked here; scripts/fix/scale.mjs compares it with the code.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { raisedOrNew, raisedOrRemoved } from "./baseline.mjs";

const PUSHED = "origin/fix/ui-backlog";
const BASE = process.argv.includes("--new") ? PUSHED : "origin/main";
const BACKLOG = "docs/fix/backlog.md";
const BASELINE = "docs/fix/baseline.json";
const OFF_SCALE = "docs/fix/off-scale.json";
const THRESHOLDS = "e2e/thresholds.ts";
const EMAIL_FILE = "docs/fix/private/account-email.txt";

/** R12: agent folders and skill files stay out of the public repo. */
export function agentFiles(paths) {
  return paths.filter((p) => /(^|\/)\.claude\/|(^|\/)skill\.md$/i.test(p));
}

const LOCKED = [
  ["R7", /^docs\/strict-review\/(?!scripts\/)/],
  ["R8", /^supabase\//],
  ["R11", /(^|\/)\.auth\/|(^|\/)\.env|^docs\/fix\/private\//],
];

/** R7, R8 and R11: paths that no commit may touch. */
export function lockedFiles(paths) {
  return paths.flatMap((path) => LOCKED.filter(([, re]) => re.test(path)).map(([rule]) => ({ rule, path })));
}

const isTest = (path) => /^e2e\/.*\.[cm]?[jt]sx?$|\.(test|spec)\.[cm]?[jt]sx?$/.test(path) && path !== THRESHOLDS;
const codeLines = (text) =>
  (text ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !/^(\/\/|\/?\*)/.test(l));

const ASSERTION = /\bexpect(\.\w+)?\(|\bassert(\.\w+)*\(/;
const SWITCHED_OFF = /\.(skip|only|fixme)\b|\btest\.fail\b|\b(skip|only|fixme|todo)\s*:\s*(true|["'`])/;

/** Lines of `a` that `b` has fewer copies of, so moving a line within a file is no loss. */
function lost(a, b) {
  const left = Map.groupBy(b, (l) => l);
  return [...Map.groupBy(a, (l) => l)].filter(([l, copies]) => copies.length > (left.get(l)?.length ?? 0)).map(([l]) => l);
}

/** R1, R2 and R6: every way `after` is weaker than `before`, as key -> problem. */
function weakened(path, before, after) {
  const found = new Map();
  if (path === BASELINE) {
    for (const [key, problem] of raisedOrRemoved(before, after)) found.set(key, `R2 ${problem}`);
  } else if (path === OFF_SCALE) {
    if (before !== null && after === null) found.set("deleted", "R6 list deleted");
    // Only the commit that first adds the list may fill it.
    if (before !== null) for (const [key, problem] of raisedOrNew(before, after)) found.set(key, `R6 ${problem}`);
  } else if (path === THRESHOLDS) {
    for (const l of lost(codeLines(before), codeLines(after))) found.set(l, `R1 threshold changed: ${l}`);
  } else if (isTest(path)) {
    const [was, now] = [codeLines(before), codeLines(after)];
    if (before !== null && after === null) found.set("deleted", "R1 test file deleted");
    for (const l of lost(was.filter((l) => ASSERTION.test(l)), now)) found.set(`-${l}`, `R1 assertion removed: ${l}`);
    for (const l of lost(now.filter((l) => SWITCHED_OFF.test(l)), was)) found.set(`+${l}`, `R1 test switched off: ${l}`);
  }
  return found;
}

/** Backlog rows as id -> { line, approved }. */
function parseRows(markdown) {
  const cells = (line) => line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
  const table = (markdown ?? "").split("\n").filter((l) => l.startsWith("|"));
  const column = table.length ? cells(table[0]).indexOf("approved") : -1;
  const rows = table.filter((l) => /^F-\d+$/.test(cells(l)[0]));
  return new Map(
    rows.map((line) => [cells(line)[0], { line, approved: /^kristian:\s*\S/.test(cells(line)[column] ?? "") }]),
  );
}

const namedRows = (message) => message.match(/\[(F-\d+(?:, ?F-\d+)*)\]$/)?.[1].split(/, ?/) ?? [];

/**
 * Problems of one commit. `read` gives a file as it ends up, because a commit cannot be taken back
 * from this branch: a weakening counts only while it still stands. A null message skips the message rules.
 */
export function commitProblems({ id, message, changes }, read, backlog) {
  const problems = [];
  const named = namedRows(message ?? "");
  const rows = parseRows(backlog);
  const approved = named.some((row) => rows.get(row)?.approved);

  if (message !== null) {
    if (!/^(feat|fix|test|chore|refactor|docs): [^\n—]+$/.test(message)) {
      problems.push(`R10 ${id} message does not match the pattern: ${message.split("\n")[0]}`);
    }
    if (message.startsWith("fix:") && !named.length) problems.push(`R5 ${id} a fix must end with its row, like [F-004]`);
  }

  for (const { path, before, after } of changes) {
    if (path === BACKLOG && message?.startsWith("fix:") && named.length) {
      const [was, now] = [parseRows(before), parseRows(after)];
      const changed = [...new Set([...was.keys(), ...now.keys()])].filter((r) => was.get(r)?.line !== now.get(r)?.line);
      const extra = changed.filter((r) => !named.includes(r));
      if (extra.length) problems.push(`R5 ${id} changes rows it does not name: ${extra.join(", ")}`);
    }
    if (approved) continue;
    const step = weakened(path, before, after);
    if (!step.size) continue;
    const still = weakened(path, before, read(path));
    const standing = still.has("deleted") ? ["deleted"] : [...step.keys()].filter((key) => still.has(key));
    for (const key of standing) {
      const [rule, ...text] = still.get(key).split(" ");
      problems.push(`${rule} ${id} ${path} ${text.join(" ")}`);
    }
  }
  return problems;
}

/** Gives a list that was deleted and added again its last contents as `before`, so it is not taken for a first one. */
export function keepLastList(commits) {
  let last = null;
  for (const change of commits.flatMap((c) => c.changes).filter((c) => c.path === OFF_SCALE)) {
    change.before ??= last;
    last = change.after ?? change.before;
  }
}

/** R4: scripts that reach a database refuse production, and the seed deletes only its own user's rows. */
export function missingRefusals(paths, read) {
  const SEED = "scripts/fix/seed.mjs";
  const RUNNER = "scripts/fix/with-local-db.mjs";
  const measures = paths.filter((p) => /^scripts\/(.*\/)?measure[^/]*\.mjs$/.test(p) && !p.endsWith(".test.mjs"));
  const problems = [];
  for (const path of new Set(["playwright.config.ts", SEED, RUNNER, ...measures])) {
    const code = codeLines(read(path)).join("\n");
    const body = code.replace(/^import\b[^;]*;\n?/gm, "");
    // The runner works out the local address first, so only there may other code come before the call.
    const refuses = path === RUNNER ? /^assertLocalSupabase\(/m : /^assertLocalSupabase\(/;
    if (!refuses.test(body)) problems.push(`R4 ${path} must call assertLocalSupabase() before anything else`);
    else if (path === SEED) {
      const deletes = body.match(/\.delete\(\)(\.eq\(owner, id\))?/g) ?? [];
      if (!deletes.length || deletes.some((d) => !d.endsWith(".eq(owner, id)"))) {
        problems.push(`R4 ${path} must limit every delete to the test user with .eq(owner, id)`);
      }
    }
  }
  return problems;
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
const nulls = (text) => text.split("\0").filter(Boolean);

/** Name and status pairs from git, read with content only where a rule needs it. */
function readChanges(statuses, before, after) {
  const changes = [];
  for (let i = 0; i < statuses.length; i += 2) {
    const [status, path] = [statuses[i], statuses[i + 1]];
    const needed = [BACKLOG, BASELINE, OFF_SCALE, THRESHOLDS].includes(path) || isTest(path);
    changes.push({
      path,
      before: needed && status !== "A" ? git("show", `${before}:${path}`) : null,
      after: needed && status !== "D" ? git("show", `${after}:${path}`) : null,
    });
  }
  return changes;
}

/** R11: reports only where the address is, never the address, not even through a git error. */
function emailProblems(commits) {
  const file = new URL(`../../${EMAIL_FILE}`, import.meta.url);
  const emails = existsSync(file) ? readFileSync(file, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : [];
  if (!emails.length) {
    console.log(`guard: account email check skipped, ${EMAIL_FILE} is missing or empty`);
    return [];
  }
  const search = (email, ...args) => {
    const options = ["-i", `-S${email}`, "--no-renames", "--name-only"];
    const run = spawnSync("git", [...args, ...options], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
    if (run.status !== 0) throw new Error("The account email search failed");
    return run.stdout.split("\n").filter(Boolean);
  };
  // Only what this branch adds: main already publishes a contact address on its legal pages.
  const hits = emails.flatMap((email) => [
    ...search(email, "diff", "--cached"),
    ...search(email, "log", "--format=", `${BASE}..HEAD`),
    ...commits.filter((c) => c.message?.toLowerCase().includes(email.toLowerCase())).map((c) => `message of ${c.id}`),
  ]);
  return [...new Set(hits)].map((where) => `R11 the account email is in: ${where}`);
}

if (import.meta.main) {
  if (git("rev-parse", "--is-shallow-repository").trim() !== "false") {
    throw new Error("guard needs the full history (fetch-depth: 0)");
  }
  const flag = process.argv.indexOf("--message");
  const message = flag === -1 ? null : (process.argv[flag + 1] ?? "");

  // Merges bring in commits that main already checked.
  const hashes = git("rev-list", "--reverse", "--no-merges", `${BASE}..HEAD`).split("\n").filter(Boolean);
  const commits = hashes.map((hash) => ({
    id: hash.slice(0, 7),
    message: git("log", "-1", "--format=%B", hash).trim(),
    changes: readChanges(
      nulls(git("diff-tree", "-r", "-z", "--no-commit-id", "--name-status", "--no-renames", hash)),
      `${hash}^`,
      hash,
    ),
  }));
  commits.push({
    id: "staged",
    message,
    changes: readChanges(nulls(git("diff", "--cached", "-z", "--name-status", "--no-renames")), "HEAD", ""),
  });

  keepLastList(commits);

  const tracked = new Set(nulls(git("ls-files", "-z")));
  const read = (path) => (tracked.has(path) ? git("show", `:${path}`) : null);
  const backlog = read(BACKLOG);
  // Every commit counts, since a file deleted later still shows in public history.
  const touched = [...new Set(commits.flatMap((c) => c.changes.map((change) => change.path)))];

  const problems = [
    ...commits.flatMap((c) => commitProblems(c, read, backlog)),
    ...missingRefusals([...tracked], read),
    ...lockedFiles(touched).map(({ rule, path }) => `${rule} must not be committed or changed: ${path}`),
    ...agentFiles(touched).map((path) => `R12 agent files must stay out of the repo: ${path}`),
    ...emailProblems(commits),
  ];
  if (problems.length) {
    console.error(problems.slice(0, 50).join("\n"));
    console.error(`guard: ${problems.length} problem(s)`);
    process.exit(1);
  }
  console.log(`guard: ok, ${hashes.length} commits since ${BASE} and the staged files`);
}
