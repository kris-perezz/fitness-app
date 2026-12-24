import test from "node:test";
import assert from "node:assert/strict";

import * as training from "./training.ts";

type Entry = { load_lb: number; reps: number | null; rir: number | null };
type Faults = Record<"load" | "reps" | "rir", string | null>;
const { setFaults } = training as unknown as { setFaults(set: Entry, unit: string): Faults };
const faults = (over: Partial<Entry>, unit: "lb" | "kg" = "lb") =>
  setFaults({ load_lb: 205, reps: 8, rir: null, ...over }, unit);
const NONE = { load: null, reps: null, rir: null };

test("F-019 a possible set has no faults, up to and including each limit", () => {
  assert.deepEqual(faults({}), NONE);
  assert.deepEqual(faults({ load_lb: 0, reps: 1, rir: 0 }), NONE);
  assert.deepEqual(faults({ load_lb: 3000, reps: 200, rir: 10 }), NONE);
  assert.deepEqual(faults({ load_lb: 132.5 }), NONE);
  // Not filled in is not the same as wrong.
  assert.deepEqual(faults({ reps: null }), NONE);
});

test("F-019 an impossible value is refused under the name its field has on screen", () => {
  for (const reps of [8.5, 999, 201, 0, -1, NaN]) {
    assert.deepEqual(faults({ reps }), { ...NONE, reps: "Reps must be a whole number from 1 to 200" }, `${reps} reps`);
  }
  for (const load_lb of [NaN, -5, 3000.5, Infinity]) {
    assert.deepEqual(faults({ load_lb }), { ...NONE, load: "Load must be a number from 0 to 3,000 lb" }, `${load_lb} lb`);
  }
  for (const rir of [NaN, 11, -1, 1.5]) {
    assert.deepEqual(faults({ rir }), { ...NONE, rir: "Reps left must be a whole number from 0 to 10" }, `${rir} left`);
  }
});

test("F-019 the limit for a load is given in the reader's unit", () => {
  assert.equal(faults({ load_lb: NaN }, "kg").load, "Load must be a number from 0 to 1,360 kg");
});
