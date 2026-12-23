import { violationsIn } from "./axe.mjs";
import { contrastOf, tooFaint } from "./contrast.mjs";
import { faintMarks, unseen } from "./marks.mjs";
import { lostWhenLarge } from "./resize.mjs";
import { offGrid, offRadius, offType, tooTiny } from "./scale.mjs";
import { tooSmall } from "./targets.mjs";

const mapValues = (object, fn) =>
  Object.fromEntries(Object.entries(object).map(([key, value]) => [key, fn(value, key)]));

const unseenDisabled = (texts) => texts.filter((t) => t.disabled && contrastOf(t) < 3);
const unseenStates = ({ marks, texts }, theme) => [
  ...unseen(marks[theme].focus),
  ...unseen(marks[theme].states),
  ...unseenDisabled(texts[theme] ?? []),
];

/** What breaks each rule on one measured page: a list, or one list per theme where the theme decides. */
export const RULES = {
  "INT-01": (page) => tooSmall(page.targets),
  "COL-01": (page) => mapValues(page.texts, tooFaint),
  "COL-02": (page) =>
    mapValues(page.marks, ({ shapes, focus, fields }) => [...faintMarks(shapes), ...unseen(focus), ...unseen(fields)]),
  "COL-07": (page) => unseenStates(page, "dark"),
  // Apart from the one above, whose saved counts are one number per screen and may not be removed.
  "COL-07 other themes": (page) => {
    const others = Object.keys(page.marks).filter((theme) => theme !== "dark");
    return Object.fromEntries(others.map((theme) => [theme, unseenStates(page, theme)]));
  },
  "LAY-01": (page) => offGrid(page.boxes),
  "SHP-01": (page) => offRadius(page.boxes),
  "TYP-01": (page) => offType(page.texts.dark),
  "TYP-02": (page, screen) => tooTiny(page.texts.dark, screen),
  "A11Y-01": (page) => mapValues(page.axe, violationsIn),
  "A11Y-06": (page) => lostWhenLarge(page.resized),
};

const tally = (broken) => (Array.isArray(broken) ? broken.length : mapValues(broken, tally));

/** `{ rule: { screen: n } }`, with `{ theme: n }` for n where the theme decides. Zeros stay in, so a clean screen cannot get worse unnoticed. */
export const countRules = (pages) =>
  mapValues(RULES, (broken) => mapValues(pages, (page, screen) => tally(broken(page, screen))));
