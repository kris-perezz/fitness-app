import test from "node:test";
import assert from "node:assert/strict";

import { hasArrived, notSaved, type SentSet } from "./sent-sets.ts";
import type { WorkoutSet } from "./training.ts";

const sent = (load_lb: number, reps: number, after = 1): SentSet => ({
  load_lb,
  reps,
  rir: null,
  set_type: "straight",
  after,
});

const saved = (...sets: [load_lb: number, reps: number][]): WorkoutSet[] =>
  sets.map(([load_lb, reps], set_index) => ({
    id: String(set_index),
    workout_exercise_id: "slot",
    set_index,
    load_lb,
    reps,
    rir: null,
    skipped: false,
    set_type: "straight",
  }));

const WARM: [number, number] = [45, 10];

test("F-252 a sent set is not saved while the server holds only what it held before", () => {
  const sets = [sent(185, 5), sent(95, 9)];
  assert.deepEqual(notSaved(sets, saved(WARM)), sets);
});

test("F-252 a set that arrived is told apart from one that did not, whichever was sent first", () => {
  const [first, second] = [sent(185, 5), sent(95, 9)];
  assert.deepEqual(notSaved([first, second], saved(WARM, [185, 5])), [second]);
  assert.deepEqual(notSaved([first, second], saved(WARM, [95, 9])), [first]);
  assert.deepEqual(notSaved([first, second], saved(WARM, [185, 5], [95, 9])), []);
});

test("F-252 of two equal sets, one that arrived accounts for one only", () => {
  const equal = [sent(185, 5), sent(185, 5)];
  assert.equal(notSaved(equal, saved(WARM, [185, 5])).length, 1);
  assert.equal(notSaved(equal, saved(WARM, [185, 5], [185, 5])).length, 0);
});

test("F-252 an equal set that was there before does not count as the one sent", () => {
  const again = [sent(45, 10)];
  assert.deepEqual(notSaved(again, saved(WARM)), again);
});

test("F-260 a set sent again has arrived only when an equal one is not accounted for", () => {
  const again = sent(185, 5);
  assert.equal(hasArrived(again, 0, saved(WARM)), false);
  assert.equal(hasArrived(again, 0, saved(WARM, [185, 5])), true);
  assert.equal(hasArrived(again, 1, saved(WARM, [185, 5])), false);
  assert.equal(hasArrived(again, 1, saved(WARM, [185, 5], [185, 5])), true);
});

test("F-260 an equal set from before the first try does not count as the one sent again", () => {
  assert.equal(hasArrived(sent(45, 10), 0, saved(WARM)), false);
  assert.equal(hasArrived(sent(185, 5), 0, saved(WARM, [95, 9])), false);
});

test("F-252 a warm-up and another number of reps left are other sets", () => {
  const sets = [{ ...sent(185, 5), set_type: "warmup" as const }, { ...sent(185, 5), rir: 0 }];
  assert.deepEqual(notSaved(sets, saved(WARM, [185, 5])), sets);
});
