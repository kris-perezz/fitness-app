import assert from "node:assert/strict";
import { test } from "node:test";

import { safeNext } from "./next-path.ts";

test("a same-site path is kept with its query and hash", () => {
  assert.equal(safeNext("/train/abc?day=2026-12-01#set"), "/train/abc?day=2026-12-01#set");
});

test("anything that reaches another origin falls back", () => {
  for (const next of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://evil.com", "evil.com"]) {
    assert.equal(safeNext(next), "/log", JSON.stringify(next));
  }
});

test("nothing given falls back", () => {
  assert.equal(safeNext(null), "/log");
  assert.equal(safeNext("", "/goals"), "/goals");
});
