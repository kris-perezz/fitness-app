import { readdirSync, readFileSync } from "node:fs";
import { test, expect, type BrowserContext, type Page } from "./test";
import { scanCode } from "../scripts/fix/measure/code.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { collectBoxes, offRadius } from "../scripts/fix/measure/scale.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
const PICTURED = ["log", "logmonth", "foods", "recipe", "goals", "progress", "train", "addsheet", "entrydrawer", "foodsave", "thememenu", "whichday"];
const OPENED = {
  ...OVERLAYS,
  musclegroup: {
    on: "workout",
    press: [
      ...OVERLAYS.exercisepicker.press,
      (page: Page) => page.getByRole("button", { name: "Create an exercise" }),
      (page: Page) => page.getByRole("combobox").first(),
    ],
    area: (page: Page) => page.getByRole("listbox"),
  },
};
const VIEWS = [...Object.keys(SCREENS), ...Object.keys(OPENED)];

/** The first match decides, because a calendar day is also a button. */
const KINDS: [string, number][] = [
  ["[data-slot=calendar] td, [data-slot=calendar] td button", 8],
  ["[role^=menuitem], [role=option], [data-slot=toggle-group-item]", 8],
  ["[data-slot=button], [data-slot=input], [data-slot=input-group], [data-slot=textarea], [data-slot=select-trigger]", 12],
  ["[data-slot=dropdown-menu-content], [data-slot=select-content], [data-slot=popover-content]", 12],
  ["[data-slot=card], [data-slot=drawer-content], [data-slot=alert-dialog-content]", 16],
  ["[data-slot=badge]", 999],
];

type Shape = { what: string; want: number; radii: number[]; inParent: string | null };

test.beforeEach(async ({ context }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await context.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

/** Every box of a known kind, and whether it is rounder than the painted box around it. */
function collectShapes(area: Element, kinds: [string, number][]): Shape[] {
  const corners = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"] as const;
  const radiiOf = (el: Element) => corners.map((corner) => parseFloat(getComputedStyle(el)[corner]));
  // A corner cannot be drawn rounder than half the box.
  const drawn = (el: Element) => {
    const { width, height } = el.getBoundingClientRect();
    return Math.min(Math.max(...radiiOf(el)), width / 2, height / 2);
  };
  const painted = (el: Element) => {
    const { backgroundColor, borderTopWidth } = getComputedStyle(el);
    return borderTopWidth !== "0px" || !/^rgba\(0, 0, 0, 0\)$|^transparent$/.test(backgroundColor);
  };
  const name = (el: Element) => `${el.getAttribute("data-slot") ?? el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 20)}"`;
  return [area, ...area.querySelectorAll("*")].flatMap((el) => {
    const kind = kinds.find(([selector]) => el.matches(selector));
    if (!kind || el.getBoundingClientRect().height === 0) return [];
    let parent = el.parentElement;
    while (parent && !(painted(parent) && drawn(parent) > 0)) parent = parent.parentElement;
    const rounder = parent && painted(el) && drawn(el) > drawn(parent) + 0.1;
    return [{ what: name(el), want: kind[1], radii: radiiOf(el), inParent: rounder ? name(parent!) : null }];
  });
}

async function checkView(context: BrowserContext, view: string) {
  const page = await context.newPage();
  const overlay = OPENED[view as keyof typeof OPENED];
  await page.goto(SCREENS[(overlay?.on ?? view) as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  for (const target of overlay?.press ?? []) await target(page).click();
  const opened = overlay ? overlay.area(page) : page.locator("html");
  await opened.waitFor();
  await page.addStyleTag({ content: "*{transition:none!important}" });
  // Charts and sheets are still moving before this.
  await page.waitForTimeout(1200);
  const area = (await opened.elementHandle())!;

  for (const theme of THEMES) {
    await page.evaluate(
      ([all, name]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(name as string);
      },
      [THEMES, theme] as const,
    );
    if (theme === "dark" && PICTURED.includes(view)) await shot(page, view);

    const boxes = await page.evaluate(collectBoxes, area);
    expect.soft(boxes.length, `${view} ${theme}: boxes`).toBeGreaterThan(0);
    const off = (offRadius(boxes) as { el: string; name: string; radii: string[] }[]).map((box) => `${box.radii} ${box.el} ${box.name}`);
    expect.soft([...new Set(off)], `${view} ${theme}: off the radius scale`).toEqual([]);

    const shapes: Shape[] = await area.evaluate(collectShapes, KINDS);
    // Rows that fill a card, and the joined sides of a group, are square.
    const wrong = shapes.filter(({ want, radii }) => !radii.every((r) => r === 0 || (want === 999 ? r >= 999 : r === want)));
    expect.soft([...new Set(wrong.map((s) => `${s.what} ${s.radii} not ${s.want}`))], `${view} ${theme}: wrong step for its kind`).toEqual([]);
    const rounder = shapes.filter((s) => s.inParent).map((s) => `${s.what} in ${s.inParent}`);
    expect.soft(rounder, `${view} ${theme}: rounder than the box around it`).toEqual([]);
  }
  await page.close();
}

// Several pages at once, because each one waits for its charts.
for (let from = 0; from < VIEWS.length; from += 7) {
  const views = VIEWS.slice(from, from + 7);
  const names = views.join(", ");
  test(`F-012 every corner is 8, 12, 16 or a pill, by kind of component: ${names}`, async ({ context }) => {
    await Promise.all(views.map((view) => checkView(context, view)));
  });
}

for (const view of ["trends", "train"] as const) {
  test(`F-012 chart bars on ${view} have square corners`, async ({ page }) => {
    await page.goto(SCREENS[view], { waitUntil: "networkidle" });
    const bars = page.locator(".recharts-bar-rectangle path");
    await bars.first().waitFor();
    // The bars on Train grow into place before this.
    await page.waitForTimeout(1200);
    await bars.first().scrollIntoViewIfNeeded();
    await shot(page, `bars-${view}`);

    const drawn = await bars.evaluateAll((paths) => paths.map((path) => path.getAttribute("d") ?? ""));
    expect(drawn.length).toBeGreaterThan(0);
    // An arc or a curve in the outline is a rounded corner.
    expect(drawn.filter((outline) => /[acqs]/i.test(outline))).toEqual([]);
  });
}

test("F-012 no class sets a corner radius of its own", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file));
  const sources = Object.fromEntries(
    files.map((file) => [`src/${file.replaceAll("\\", "/")}`, readFileSync(`src/${file}`, "utf8")]),
  );
  const found = scanCode(sources)["COD-06"] as { where: string; what: string }[];
  expect(found.filter(({ what }) => what.startsWith("rounded")).map(({ where, what }) => `${where} ${what}`)).toEqual([]);
});
