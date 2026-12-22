import assert from "node:assert/strict";
import test from "node:test";
import { annotation } from "./ci-shell.mjs";

test("a failed step is reported on one line, which is all GitHub reads", () => {
  assert.equal(annotation("one\r\ntwo 50%\n"), "::error title=End of the output::one%0Atwo 50%25");
});

test("colour codes are dropped and only the end of a long output is kept", () => {
  assert.equal(annotation("\u001b[31mred\u001b[39m"), "::error title=End of the output::red");
  const long = annotation(`start${"x".repeat(9000)}end`);
  assert.ok(long.endsWith("xend") && !long.includes("start") && long.length < 5000);
});
