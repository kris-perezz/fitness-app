// Saves a spec's screenshots for one row: node scripts/fix/shots.mjs F-001 before licence
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [row, moment, ...specs] = process.argv.slice(2);
if (!/^F-\d{3}$/.test(row ?? "") || !["before", "after"].includes(moment) || specs.length === 0) {
  throw new Error("Usage: node scripts/fix/shots.mjs F-NNN before|after <spec> [playwright args]");
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const run = spawnSync(
  process.execPath,
  ["scripts/fix/with-local-db.mjs", "test:e2e", "--project=phone", ...specs],
  { cwd: root, stdio: "inherit", env: { ...process.env, SHOTS: `docs/fix/shots/${row}/${moment}` } },
);
process.exitCode = run.status ?? 1;
