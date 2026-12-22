import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const USER = "11111111-1111-4111-8111-111111111111";
const DAY_MS = 86_400_000;

async function build() {
  const { buildSeed, CATALOG_EXERCISES, CATALOG_FOODS, SEED_TODAY } = await import("./seed-data.mjs");
  const food = (id) => ({
    id, name: id, aliases: [], basis: "per_100g", unit: "g", weight_unit: "g", grams_per_unit: null,
    kcal: 100, protein_g: 10, fat_g: 3, carb_g: 8, fiber_g: 1, sugar_g: 1, sodium_mg: 50, micros: { iron_mg: 1 },
    verified: true, source: "seed", barcode: null,
  });
  const exercise = (id) => ({ id, name: id, muscle_group: "Chest", primary_muscles: ["Chest"], secondary_muscles: [] });
  const catalog = { foods: CATALOG_FOODS.map(food), exercises: CATALOG_EXERCISES.map(exercise) };
  return { seed: buildSeed(USER, catalog), again: buildSeed(USER, catalog), today: SEED_TODAY };
}

const days = (rows) => [...new Set(rows.map((r) => r.log_date))].toSorted();

test("seeding refuses a hosted Supabase project and an unset URL", () => {
  for (const url of ["https://example.supabase.co", undefined]) {
    const env = { ...process.env, ALLOW_PROD_TEST_USER: "1" };
    delete env.NEXT_PUBLIC_SUPABASE_URL;
    if (url) env.NEXT_PUBLIC_SUPABASE_URL = url;
    const run = spawnSync(process.execPath, ["scripts/fix/seed.mjs"], { cwd: root, env, encoding: "utf8" });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /Refusing to run/);
  }
});

test("the same user always gets the same rows", async () => {
  const { seed, again } = await build();
  assert.deepEqual(seed, again);
});

test("every seeded row belongs to the test user, directly or through its parent", async () => {
  const { seed } = await build();
  const ids = (rows) => new Set(rows.map((r) => r.id));
  const parents = {
    recipe_ingredients: ["recipe_id", ids(seed.recipes)],
    workout_exercises: ["workout_id", ids(seed.workouts)],
    workout_sets: ["workout_exercise_id", ids(seed.workout_exercises)],
  };
  for (const [table, rows] of Object.entries(seed)) {
    assert.ok(rows.length > 0, `${table} is empty`);
    for (const row of rows) {
      if (parents[table]) assert.ok(parents[table][1].has(row[parents[table][0]]), table);
      else assert.equal(row.user_id ?? row.created_by, USER, table);
    }
  }
});

test("food covers about 60 days up to a half-logged today", async () => {
  const { seed, today } = await build();
  const logged = days(seed.intake_entries);
  assert.ok(logged.length >= 55 && logged.length <= 60, `${logged.length} days`);
  assert.equal(logged.at(-1), today);
  const meals = new Set(seed.intake_entries.filter((e) => e.log_date === today).map((e) => e.meal));
  assert.deepEqual([...meals].toSorted(), ["Breakfast", "Lunch"]);
  assert.ok(seed.foods.some((f) => f.source === "off"), "an Open Food Facts food");
});

test("training has 30 ended sessions, one a day, with exactly one long gap", async () => {
  const { seed, today } = await build();
  const dates = days(seed.workouts);
  assert.equal(seed.workouts.length, 30);
  assert.equal(dates.length, 30);
  assert.ok(seed.workouts.every((w) => w.ended_at > w.started_at));
  const gaps = dates.slice(1).map((d, i) => (Date.parse(d) - Date.parse(dates[i])) / DAY_MS);
  assert.equal(gaps.filter((g) => g >= 28).length, 1);
  assert.ok(gaps.filter((g) => g < 28).every((g) => g <= 4));
  // The browser specs start and delete a session and a weigh-in on today.
  assert.ok(dates.at(-1) < today);
  assert.ok(days(seed.weigh_ins).at(-1) < today);
});

test("the latest weight is close enough to the 150 lb the weigh-in spec types to save without a warning", async () => {
  const { isOutlier } = await import("../../src/lib/weight.ts");
  const { seed } = await build();
  const latest = seed.weigh_ins.toSorted((a, b) => a.log_date.localeCompare(b.log_date)).at(-1).weight_lb;
  assert.equal(isOutlier(150, latest), false, `${latest} lb`);
});

test("both test users reach every npm script", () => {
  const source = readFileSync(new URL("./with-local-db.mjs", import.meta.url), "utf8");
  assert.match(source, /TEST_EMPTY_EMAIL/);
});
