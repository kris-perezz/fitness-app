import assert from "node:assert/strict";
import { test } from "node:test";

const load = () => import("./scale.mjs");

const FILE = "src/components/a.tsx";
const offScale = async (classes) => {
  const { findOffScale } = await load();
  return findOffScale({ [FILE]: `const a = <p className="${classes}" />;` }).map((hit) => hit.what);
};

test("every step of the locked scales is allowed", async () => {
  const good = [
    "p-0 px-1 mt-2 gap-3 space-y-4 pb-6 -mx-8 gap-0.5 p-px mt-auto p-(--card-pad) hover:p-4 p-4!",
    "text-xs text-sm text-base text-xl text-2xl text-4xl text-center text-muted-foreground",
    "rounded-sm rounded-md rounded-lg rounded-xl rounded-full rounded-none rounded-t-xl",
    "size-9 h-37 w-10 top-5 min-h-11",
  ];
  for (const classes of good) assert.deepEqual(await offScale(classes), [], classes);
});

test("spacing off the scale is found, after a variant or a minus sign too", async () => {
  const bad = ["px-5", "py-10", "gap-1.5", "gap-x-2.5", "space-y-7", "-mt-5", "md:pl-7", "mb-16", "p-5!", "ps-9"];
  assert.deepEqual(await offScale(bad.join(" ")), ["px-5", "py-10", "gap-1.5", "gap-x-2.5", "space-y-7", "-mt-5", "pl-7", "mb-16", "p-5", "ps-9"]);
});

test("font sizes and corners off the scale are found", async () => {
  assert.deepEqual((await offScale("text-lg md:text-3xl text-5xl")).sort(), ["text-3xl", "text-5xl", "text-lg"]);
  assert.deepEqual((await offScale("rounded rounded-t rounded-xs rounded-bl-xs")).sort(), [
    "rounded",
    "rounded-bl-xs",
    "rounded-t",
    "rounded-xs",
  ]);
});

test("a value written straight into a class is found once", async () => {
  for (const one of ["text-[11px]", "p-[13px]", "rounded-[10px]", "bg-[#fff]", "bg-red-500", "w-[13px]"]) {
    assert.equal((await offScale(one)).length, 1, one);
  }
});

test("a comment with the number excuses a size but never spacing", async () => {
  const { findOffScale } = await load();
  const found = (cls) => findOffScale({ [FILE]: `// 13px is the width of the mark\nconst a = "${cls}";` });
  assert.equal(found("w-[13px]").length, 0);
  assert.equal(found("p-[13px]").length, 1);
});

test("comments do not count, and each place is named", async () => {
  const { findOffScale } = await load();
  const found = findOffScale({ [FILE]: '// px-5\nconst a = "px-5 px-5";\nconst b = "px-5";' });
  assert.deepEqual(found, [
    { where: `${FILE}:2`, what: "px-5" },
    { where: `${FILE}:2`, what: "px-5" },
    { where: `${FILE}:3`, what: "px-5" },
  ]);
});

test("the list allows exactly what it holds", async () => {
  const { compareWithList } = await load();
  const hit = (line, what = "px-5", file = FILE) => ({ where: `${file}:${line}`, what });
  const list = { [FILE]: { "px-5": 2 } };
  assert.deepEqual(compareWithList([hit(1), hit(2)], list), []);

  const more = compareWithList([hit(1), hit(2), hit(9)], list);
  assert.equal(more.length, 1);
  assert.match(more[0], /px-5.*:9/);

  assert.equal(compareWithList([hit(1), hit(2), hit(3, "p-7")], list).length, 1);
  assert.equal(compareWithList([hit(1), hit(2), hit(3, "px-5", "src/b.tsx")], list).length, 1);
});

test("the list must shrink together with the code", async () => {
  const { compareWithList } = await load();
  const list = { [FILE]: { "px-5": 2 } };
  const fewer = compareWithList([{ where: `${FILE}:1`, what: "px-5" }], list);
  assert.equal(fewer.length, 1);
  assert.match(fewer[0], /from 2 to 1/);
  assert.match(compareWithList([], list).join(), /remove/);
});
