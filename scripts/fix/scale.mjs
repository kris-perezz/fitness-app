// R6: fails on spacing, font sizes, corners and colours in src/ that are off the locked scales:
//   node scripts/fix/scale.mjs
// docs/fix/off-scale.json holds the uses that are still allowed. The guard refuses any commit that makes it grow.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LENGTH, TEXT_RULES, className, scanCode } from "./measure/code.mjs";

const LIST = "docs/fix/off-scale.json";

const SPACED = "p[trblxyse]?|m[trblxyse]?|gap(?:-[xy])?|space-[xy]";
// Steps of 4 px, so 4, 8, 12, 16, 24 and 32 px. The half step is a hairline.
const ON_SCALE = "0|0\\.5|1|2|3|4|6|8";
const END = String.raw`(?![\w.-])`;

const RULES = {
  ...TEXT_RULES,
  spacing: className(String.raw`(?:${SPACED})-(?:${LENGTH}|(?!(?:${ON_SCALE})${END})[\d.]+${END})`),
  type: className(`text-(?:lg|3xl|[5-9]xl)${END}`),
  // The other corner steps are set in the theme; these two keep Tailwind's own 2 and 4 px.
  corner: className(`rounded(?:-(?:[trblse]|[tb][lr]|[se][se]))?(?:-xs)?${END}`),
};
const IS_SPACING = new RegExp(`^-?(?:${SPACED})-`);

/** `[{ where, what }]` for `{ path: source }`. */
export function findOffScale(sources) {
  const { "COD-02": sizes, ...rest } = scanCode(sources, RULES);
  // The spacing rule already has these, and unlike this one it takes no comment as an excuse.
  return [...sizes.filter(({ what }) => !IS_SPACING.test(what)), ...Object.values(rest).flat()];
}

/** Problems where the code and the list `{ file: { class: count } }` differ, in either direction. */
export function compareWithList(found, list) {
  const key = (file, what) => `${file} ${what}`;
  const uses = Map.groupBy(found, ({ where, what }) => key(where.replace(/:\d+$/, ""), what));
  const allowed = new Map(
    Object.entries(list).flatMap(([file, counts]) => Object.entries(counts).map(([what, n]) => [key(file, what), n])),
  );
  const problems = [];
  for (const [id, hits] of uses) {
    const n = allowed.get(id) ?? 0;
    if (hits.length > n) {
      const places = hits.map(({ where }) => where).join(", ");
      problems.push(`off the scale: ${hits[0].what}, ${hits.length} used and ${n} allowed, at ${places}`);
    }
  }
  for (const [id, n] of allowed) {
    const now = uses.get(id)?.length ?? 0;
    if (now === 0) problems.push(`no longer used, remove it from ${LIST}: ${id}`);
    else if (now < n) problems.push(`used less often, lower it in ${LIST}: ${id} from ${n} to ${now}`);
  }
  return problems;
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z", "src"], { cwd: root, encoding: "utf8" })
    .split("\0")
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file) && existsSync(root + file));
  const found = findOffScale(Object.fromEntries(files.map((file) => [file, readFileSync(root + file, "utf8")])));
  const problems = compareWithList(found, JSON.parse(readFileSync(root + LIST, "utf8")));
  if (problems.length) {
    console.error(problems.join("\n"));
    console.error(`design scale: ${problems.length} problem(s). scripts/fix/scale.mjs says what is on the scale.`);
    process.exit(1);
  }
  console.log(`design scale: ok, ${found.length} older uses still allowed`);
}
