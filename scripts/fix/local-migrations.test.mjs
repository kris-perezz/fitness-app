import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const ids = (relative) => {
  const sql = readFileSync(new URL(relative, import.meta.url), "utf8");
  return [...sql.matchAll(/^\s*\('([a-z_]+)',/gm)].map((m) => m[1]);
};

test("the local import holds exactly the exercises that 0013 classifies and 0010 does not seed", () => {
  const seeded = new Set(ids("../../supabase/migrations/0010_seed_exercises.sql"));
  const imported = ids("../../supabase/migrations/0013_muscle_groups.sql").filter((id) => !seeded.has(id));
  const local = ids("./db/local-migrations/00125_imported_exercises.sql");
  assert.equal(imported.length, 54);
  assert.deepEqual(local.toSorted(), imported.toSorted());
});
