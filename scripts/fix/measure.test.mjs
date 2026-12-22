import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const FROZEN = "2031-05-06T07:08:09.000Z";

function run(args, env = {}) {
  return spawnSync(process.execPath, args, { cwd: root, env: { ...process.env, ...env }, encoding: "utf8" });
}

function underFrozenClock(expression, now = FROZEN) {
  const code = `console.log(JSON.stringify(${expression}))`;
  return run(["--import", "./scripts/fix/measure/clock.mjs", "-e", code], { FROZEN_NOW: now });
}

test("measuring refuses a hosted Supabase project, even with the production opt-in", () => {
  const { status, stderr } = run(["scripts/fix/measure.mjs"], {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    ALLOW_PROD_TEST_USER: "1",
  });
  assert.notEqual(status, 0);
  assert.match(stderr, /Refusing to run/);
});

test("the server clock freezes the current day but not token expiry times", () => {
  const { stdout, stderr } = underFrozenClock("[new Date(), new Date(0), new Date() instanceof Date, Date.now()]");
  assert.notEqual(stdout, "", stderr);
  const [now, epoch, isDate, real] = JSON.parse(stdout);
  assert.equal(now, FROZEN);
  assert.equal(epoch, "1970-01-01T00:00:00.000Z");
  assert.equal(isDate, true);
  assert.ok(Math.abs(real - Date.now()) < 60_000, "Date.now() must stay real");
});

test("the server clock refuses to start without a valid time", () => {
  const { status, stderr } = underFrozenClock("1", "not a time");
  assert.notEqual(status, 0);
  assert.match(stderr, /FROZEN_NOW/);
});

test("a target counts as too small when either side is under 44 px, except links inside text", async () => {
  const { tooSmall } = await import("./measure/targets.mjs");
  const target = (w, h, inline = false) => ({ w, h, inline });
  const small = [target(43.9, 44), target(44, 43.9), target(12, 12)];
  const fine = [target(44, 44), target(300, 48), target(40, 16, true)];
  assert.deepEqual(tooSmall([...fine, ...small]), small);
});

test("counts hold every measured screen, zeros included", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const counts = countRules({
    log: { targets: [{ w: 44, h: 44, inline: false }] },
    foods: { targets: [{ w: 340, h: 32, inline: false }] },
  });
  assert.deepEqual(counts["INT-01"], { log: 0, foods: 1 });
});

test("the 14 screens use the review's names", async () => {
  const { SCREENS } = await import("./measure/screens.mjs");
  const map = JSON.parse(readFileSync(new URL("../../docs/fix/row-map.json", import.meta.url), "utf8"));
  const known = new Set([...Object.keys(map.fail), ...Object.keys(map.gap)].map((key) => key.split(" ")[0]));
  assert.equal(Object.keys(SCREENS).length, 14);
  assert.deepEqual(Object.keys(SCREENS).filter((name) => !known.has(name)), []);
});
