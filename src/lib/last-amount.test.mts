import test from "node:test";
import assert from "node:assert/strict";

import * as lib from "./food.ts";
import type { Food, IntakeEntry } from "./food.ts";

type Start = { mode: "count" | "measure"; qty: number };
const { newestFirst, lastPortion } = lib as unknown as {
  newestFirst: (entries: IntakeEntry[]) => IntakeEntry[];
  lastPortion: (food: Food, newest: IntakeEntry[]) => Start | null;
};

const food = (over: Partial<Food>) => ({ id: "f", basis: "per_unit", unit: "cup", grams_per_unit: 250, weight_unit: "ml", ...over }) as Food;
const entry = (over: Partial<IntakeEntry>) => ({ food_id: "f", log_date: "2026-01-02", qty: 1, unit: "cup", ...over }) as IntakeEntry;

test("F-130 the last portion is the one of the newest day, and the one added last on that day", () => {
  const entries = [
    entry({ qty: 1 }),
    entry({ qty: 2 }),
    // Added later, for an earlier day.
    entry({ qty: 3, log_date: "2026-01-01" }),
    entry({ qty: 4, food_id: "other" }),
    entry({ qty: 5, food_id: null }),
  ];
  assert.deepEqual(lastPortion(food({}), newestFirst(entries)), { mode: "count", qty: 2 });
  assert.equal(entries[0].qty, 1);
});

test("F-130 the last portion keeps the way it was measured", () => {
  const bottle = food({ basis: "per_100g", unit: "ml", grams_per_unit: 355 });
  assert.deepEqual(lastPortion(food({}), [entry({ qty: 150, unit: "millilitres" })]), { mode: "measure", qty: 150 });
  assert.deepEqual(lastPortion(bottle, [entry({ qty: 1, unit: "serving" })]), { mode: "count", qty: 1 });
  assert.deepEqual(lastPortion(bottle, [entry({ qty: 2, unit: "servings" })]), { mode: "count", qty: 2 });
  assert.deepEqual(lastPortion(bottle, [entry({ qty: 200, unit: "millilitres" })]), { mode: "measure", qty: 200 });
});

test("F-130 there is no last portion when the food is new or is measured in something else by now", () => {
  assert.equal(lastPortion(food({}), []), null);
  assert.equal(lastPortion(food({ unit: "glass" }), [entry({ qty: 2 })]), null);
  const weighed = food({ basis: "per_100g", unit: "g", weight_unit: "g", grams_per_unit: null });
  assert.equal(lastPortion(weighed, [entry({ qty: 2, unit: "servings" })]), null);
  assert.equal(lastPortion(food({ grams_per_unit: null }), [entry({ qty: 150, unit: "millilitres" })]), null);
});
