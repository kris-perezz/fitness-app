import test from "node:test";
import assert from "node:assert/strict";

import { AMOUNT, ENTRY, GOAL, canBecomeRight, numberFault, tooMuch } from "./faults.ts";

test("F-235 a refused number is unfinished only while more digits can repair it", () => {
  const goalWeight = { name: "Goal weight", min: 40, max: 1_500 };
  const cases: [string, Parameters<typeof numberFault>[1], boolean][] = [
    ["1", goalWeight, true],
    ["18", goalWeight, true],
    ["180", goalWeight, false],
    ["18.", goalWeight, false],
    ["39.5", goalWeight, false],
    ["1501", goalWeight, false],
    [".", goalWeight, false],
    ["0", AMOUNT, true],
    ["0.", AMOUNT, true],
    ["0.00", AMOUNT, true],
    ["0.000", AMOUNT, false],
    ["0.0009", AMOUNT, false],
    [".", AMOUNT, true],
    [".", ENTRY.kcal, true],
    ["", AMOUNT, false],
    ["-", AMOUNT, false],
    ["-1", AMOUNT, false],
    ["abc", AMOUNT, false],
    ["100001", AMOUNT, false],
  ];
  for (const [text, range, expected] of cases) assert.equal(canBecomeRight(text, range), expected, `"${text}"`);
});

test("F-036 a typed number is refused with its own name and limits", () => {
  const cases: [string, Parameters<typeof numberFault>[1], string | null][] = [
    ["", AMOUNT, null],
    ["  ", AMOUNT, null],
    ["0.5", AMOUNT, null],
    ["0", AMOUNT, "Amount must be a number above 0"],
    ["-1", AMOUNT, "Amount must be a number above 0"],
    ["abc", AMOUNT, "Amount must be a number above 0"],
    ["1e999", AMOUNT, "Amount must be a number above 0"],
    ["0", ENTRY.kcal, null],
    ["20000", ENTRY.kcal, null],
    ["20001", ENTRY.kcal, "Calories must be a number from 0 to 20,000"],
    ["-1", ENTRY.protein_g, "Protein must be a number from 0 to 5,000 g"],
    ["1,5", { name: "Fat" }, "Fat must be a number, 0 or more"],
  ];
  for (const [text, range, expected] of cases) assert.equal(numberFault(text, range), expected, `"${text}"`);
});

test("F-171 a number past a limit is told which way it is wrong", () => {
  const weight = { name: "Weight", above: 0, min: 0.1 };
  const cases: [string, Parameters<typeof numberFault>[1], string | null][] = [
    ["0.001", AMOUNT, null],
    ["0.0009", AMOUNT, "Amount must be 0.001 or more"],
    ["100000", AMOUNT, null],
    ["100001", AMOUNT, "Amount must be 100,000 or less"],
    ["0.1", weight, null],
    ["0.04", weight, "Weight must be 0.1 or more"],
    ["0", weight, "Weight must be a number above 0"],
  ];
  for (const [text, range, expected] of cases) assert.equal(numberFault(text, range), expected, `"${text}"`);
});

test("F-037 goals have the limits the server keeps", () => {
  assert.equal(numberFault("20000", GOAL.calorie_goal), null);
  assert.equal(numberFault("99999", GOAL.calorie_goal), "Daily calories must be a number from 0 to 20,000");
  assert.equal(numberFault("2000", GOAL.fat_goal_g), null);
  assert.equal(numberFault("2001", GOAL.fat_goal_g), "Fat must be a number from 0 to 2,000 g");
});

test("F-036 an amount that makes the entry too big says what one entry can hold", () => {
  const macros = { kcal: 100, protein_g: 5, carb_g: 5, fat_g: 5, fiber_g: 1, sodium_mg: null };
  assert.equal(tooMuch(macros), null);
  assert.equal(tooMuch({ ...macros, kcal: 20_001 }), "Too much for one entry, which holds up to 20,000 cal");
  assert.equal(tooMuch({ ...macros, carb_g: 5_001 }), "Too much for one entry, which holds up to 5,000 g of carbs");
});
