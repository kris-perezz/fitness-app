import { tooSmall } from "./targets.mjs";

/** What breaks each rule on one measured page. */
export const RULES = {
  "INT-01": (page) => tooSmall(page.targets),
};

/** `{ rule: { screen: n } }`. Zeros stay in, so a screen that was clean cannot get worse unnoticed. */
export function countRules(pages) {
  const perScreen = (broken) =>
    Object.fromEntries(Object.entries(pages).map(([screen, page]) => [screen, broken(page).length]));
  return Object.fromEntries(Object.entries(RULES).map(([rule, broken]) => [rule, perScreen(broken)]));
}
