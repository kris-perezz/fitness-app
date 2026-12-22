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
    log: { targets: [{ w: 44, h: 44, inline: false }], texts: {} },
    foods: { targets: [{ w: 340, h: 32, inline: false }], texts: {} },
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

const text = (color, layers, more = {}) => ({ color, layers, size: 14, weight: 400, disabled: false, ...more });
const WHITE = [255, 255, 255, 1];

test("contrast blends see-through text and backgrounds before comparing them", async () => {
  const { contrastOf } = await import("./measure/contrast.mjs");
  const ratio = (color, layers) => +contrastOf(text(color, layers)).toFixed(2);
  assert.equal(ratio([0, 0, 0, 1], [WHITE]), 21);
  assert.equal(ratio([102, 102, 102, 1], [[23, 23, 23, 1]]), 3.12);
  // Nearest layer first: half black over white is mid grey, and so is half black text on white.
  assert.equal(ratio([255, 255, 255, 1], [[0, 0, 0, 0.5], WHITE]), 3.98);
  assert.equal(ratio([0, 0, 0, 0.5], [WHITE]), 3.98);
  assert.equal(ratio([0, 0, 0, 1], []), 21);
});

test("text is too faint under 4.5:1, or under 3:1 when large, unless it is disabled", async () => {
  const { tooFaint } = await import("./measure/contrast.mjs");
  // 3.98:1 on white.
  const grey = (more) => text([127.5, 127.5, 127.5, 1], [WHITE], more);
  const faint = [grey(), grey({ size: 23.9 }), grey({ size: 18.66, weight: 600 }), text([200, 200, 200, 1], [WHITE], { size: 40 })];
  const fine = [grey({ size: 24 }), grey({ size: 18.66, weight: 700 }), grey({ disabled: true }), text([0, 0, 0, 1], [WHITE])];
  assert.deepEqual(tooFaint([...fine, ...faint]), faint);
});

test("faint text is counted per theme, so one theme cannot hide another getting worse", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const faint = text([200, 200, 200, 1], [WHITE]);
  const counts = countRules({ log: { targets: [], texts: { dark: [], light: [faint], strawberry: [faint, faint] } } });
  assert.deepEqual(counts["COL-01"], { log: { dark: 0, light: 1, strawberry: 2 } });
});
