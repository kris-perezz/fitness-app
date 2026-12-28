import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => (existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "");

test("F-170 the repo carries the whole licence of the icons it uses", () => {
  const licence = read("node_modules/lucide-react/LICENSE").trim();
  assert.match(licence, /Copyright/);
  assert.ok(read("src/lib/licences/lucide.txt").includes(licence), "src/lib/licences/lucide.txt is missing or out of date");
});
