import { tooFaint } from "./contrast.mjs";
import { tooSmall } from "./targets.mjs";

const mapValues = (object, fn) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, fn(value)]));

/** What breaks each rule on one measured page: a list, or one list per theme where the theme decides. */
export const RULES = {
  "INT-01": (page) => tooSmall(page.targets),
  "COL-01": (page) => mapValues(page.texts, tooFaint),
};

const tally = (broken) => (Array.isArray(broken) ? broken.length : mapValues(broken, tally));

/** `{ rule: { screen: n } }`, with `{ theme: n }` for n where the theme decides. Zeros stay in, so a clean screen cannot get worse unnoticed. */
export const countRules = (pages) => mapValues(RULES, (broken) => mapValues(pages, (page) => tally(broken(page))));
