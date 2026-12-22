import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const { packages } = JSON.parse(readFileSync(new URL("../../package-lock.json", import.meta.url), "utf8"));

/** Looks a package up the way Node does: next to `from`, then one folder further out each time. */
function resolves(from, name) {
  for (let base = from; ; base = base.slice(0, Math.max(0, base.lastIndexOf("/node_modules/")))) {
    if (packages[`${base && `${base}/`}node_modules/${name}`]) return true;
    if (!base) return false;
  }
}

// npm on Windows leaves out what only other systems need, and then `npm ci` refuses the file on Linux.
test("the lock file holds every package its entries need, on every system", () => {
  const missing = Object.entries(packages).flatMap(([path, entry]) => {
    const peers = Object.keys(entry.peerDependencies ?? {}).filter((n) => !entry.peerDependenciesMeta?.[n]?.optional);
    return [...Object.keys(entry.dependencies ?? {}), ...Object.keys(entry.optionalDependencies ?? {}), ...peers]
      .filter((name) => !entry.bundleDependencies?.includes(name) && !resolves(path, name))
      .map((name) => `${path || "package.json"} needs ${name}`);
  });
  assert.deepEqual(missing, []);
});
