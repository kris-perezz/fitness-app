import { test, expect, type Locator, type Page } from "./test";
import { contrastOf } from "../scripts/fix/measure/contrast.mjs";
import { collectFields, unseen } from "../scripts/fix/measure/marks.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
type Target = (page: Page) => Locator;
const VIEWS: Record<string, { on: string; press: Target[]; area: Target }> = {
  ...Object.fromEntries(
    ["foods", "goals", "recipe"].map((screen) => [
      screen,
      { on: screen, press: [], area: (page: Page) => page.locator("main") },
    ]),
  ),
  ...Object.fromEntries(
    (["addsheet", "entrydrawer", "foodsave", "newrecipe", "addingredient", "weighin", "exercisepicker", "setform"] as const).map(
      (name) => [name, OVERLAYS[name]],
    ),
  ),
  newexercise: {
    on: "workout",
    press: [
      ...OVERLAYS.exercisepicker.press,
      (page: Page) => page.getByRole("button", { name: "Create an exercise" }),
    ],
    area: (page: Page) => page.getByRole("dialog").filter({ has: page.getByRole("combobox") }),
  },
};
const PICTURED: Record<string, Target> = {
  foods: (page) => page.getByRole("textbox").first(),
  goals: (page) => page.getByRole("switch").first(),
  recipe: (page) => page.getByLabel("Servings"),
  setform: OVERLAYS.setform.area,
  weighin: OVERLAYS.weighin.area,
  newexercise: (page) => page.getByRole("combobox").first(),
};

test.beforeEach(async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

const wear = (page: Page, theme: string) =>
  page.evaluate(
    ([all, name]) => {
      document.documentElement.classList.remove(...all);
      document.documentElement.classList.add(name as string);
    },
    [THEMES, theme] as const,
  );

async function expectEdges(page: Page, area: Locator, view: string) {
  // Sheets animate in.
  await page.waitForTimeout(600);
  for (const theme of THEMES) {
    await wear(page, theme);
    if (view in PICTURED) await shot(page, `${view}-${theme}`, PICTURED[view](page));
    type Field = { el: string; name: string; marks: { color: number[]; layers: number[][] }[] };
    const fields: Field[] = await page.evaluate(collectFields, await area.elementHandle());
    expect.soft(fields.length, `${theme}: fields`).toBeGreaterThan(0);
    const faint = (unseen(fields) as Field[]).map(
      ({ el, name, marks }) => `${el} "${name}" ${Math.max(1, ...marks.map(contrastOf)).toFixed(2)}`,
    );
    expect.soft(faint, theme).toEqual([]);
  }
}

for (const [view, { on, press, area }] of Object.entries(VIEWS)) {
  test(`F-196 the edge of every field on ${view} is seen at 3:1`, async ({ page }) => {
    await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    for (const target of press) await target(page).click();
    await area(page).waitFor();
    await expectEdges(page, area(page), view);
  });
}

const labelsOf = (field: Locator) =>
  field.evaluate((input: HTMLInputElement) =>
    [...input.labels!].map((el) => {
      const box = el.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return {
        text: el.textContent,
        inSight: box.height >= 12 && box.left >= 0 && box.right <= innerWidth && el.contains(top),
        // In px at 100% text, because the gap grows with the text.
        gap: ((input.getBoundingClientRect().top - box.bottom) * 16) / parseFloat(getComputedStyle(document.documentElement).fontSize),
      };
    }),
  );

const SEARCHES = {
  foods: { typed: "chicken", label: "Find a saved food" },
  addsheet: { typed: "chicken", label: "Find a food" },
  foodsave: { typed: "chicken", label: "Find a food" },
  addingredient: { typed: "chicken", label: "Find a food" },
  exercisepicker: { typed: "press", label: "Find an exercise" },
};

for (const [view, { typed, label }] of Object.entries(SEARCHES)) {
  test(`F-127 the search field on ${view} keeps a label in sight while it is used`, async ({ page }) => {
    const { on, press, area } = VIEWS[view];
    for (const [width, height, percent] of [[390, 844, 100], [360, 640, 100], [320, 844, 200]]) {
      const state = `${width} × ${height}, ${percent}% text`;
      await page.setViewportSize({ width, height });
      await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
      await page.locator("main:not([aria-busy])").waitFor();
      await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);
      for (const target of press) await target(page).click();
      const field = area(page).getByPlaceholder(/^Search /);
      await field.waitFor();
      // Sheets animate in, and their search takes the focus shortly after.
      await page.waitForTimeout(800);
      for (const text of ["", typed]) {
        await field.fill(text);
        await page.waitForTimeout(300);
        if (percent === 100 || text) await shot(page, `${view}-${width}${text && "-typed"}`);
        const what = `${state}, ${text ? "typed" : "empty"}`;
        const labels = await labelsOf(field);
        expect.soft(labels.map((each) => each.text), `${what}: labels`).toEqual([label]);
        expect.soft(labels.every((each) => each.inSight), `${what}: in sight`).toBe(true);
        for (const { gap } of labels) {
          expect.soft(gap, `${what}: px above the field`).toBeGreaterThanOrEqual(4);
          expect.soft(gap, `${what}: px above the field`).toBeLessThanOrEqual(12);
        }
        await expect.soft(field, `${what}: name`).toHaveAccessibleName(label, { timeout: 1000 });
      }
      if (press.length === 0 || percent === 200) continue;
      // The ways to add something else stand under the field, and must not slip below the screen.
      const last = area(page).getByRole("button", { name: /^(Scan|Label|Describe|Create an exercise)$/ }).last();
      const { y, height: tall } = (await last.boundingBox())!;
      expect.soft(y + tall, `${state}: end of the buttons under the field`).toBeLessThanOrEqual(height);
    }
  });
}

const NUMBERS: Record<string, { then: Target[]; name: RegExp }> = {
  entrydrawer: {
    then: [(page) => OVERLAYS.entrydrawer.area(page).getByRole("button", { name: "Edit amount" })],
    name: /^Amount in \S/,
  },
  weighin: { then: [], name: /^Weight in pounds$/ },
};

for (const [view, { then, name }] of Object.entries(NUMBERS)) {
  test(`F-128 the number field on ${view} keeps a label in sight while it is used`, async ({ page }) => {
    const { on, press, area } = VIEWS[view];
    for (const [width, height, percent] of [[390, 844, 100], [360, 640, 100], [320, 844, 200]]) {
      await page.setViewportSize({ width, height });
      await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
      await page.locator("main:not([aria-busy])").waitFor();
      await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);
      for (const target of [...press, ...then]) {
        await target(page).click();
        // A second press at the same place counts as a double click for half a second.
        await page.waitForTimeout(800);
      }
      const field = area(page).getByLabel(name);
      await expect(field).toBeVisible();
      for (const text of ["", "151.5"]) {
        await field.fill(text);
        await page.waitForTimeout(300);
        await shot(page, `${view}-${width}-${percent}${text && "-typed"}`);
        const what = `${width} × ${height}, ${percent}% text, ${text ? "typed" : "empty"}`;
        const labels = await labelsOf(field);
        expect.soft(labels.length, `${what}: labels`).toBe(1);
        for (const label of labels) {
          expect.soft(label.text, `${what}: label`).toMatch(name);
          expect.soft(label.inSight, `${what}: in sight`).toBe(true);
          expect.soft(label.gap, `${what}: px above the field`).toBeGreaterThanOrEqual(4);
          expect.soft(label.gap, `${what}: px above the field`).toBeLessThanOrEqual(12);
        }
        await expect.soft(field, `${what}: name`).toHaveAccessibleName(name, { timeout: 1000 });
      }
    }
  });
}

const SHORT_NUMBERS: Record<string, [RegExp, string][]> = {
  goals: [[/^Daily calories$/, "20000"], [/^Goal weight/, "1499.5"]],
  weighin: [[/^Weight in/, "1499.5"]],
};

for (const [view, fields] of Object.entries(SHORT_NUMBERS)) {
  test(`F-132 the fields for short numbers on ${view} are about as wide as their numbers`, async ({ page }) => {
    const { on, press, area } = VIEWS[view];
    for (const [width, percent] of [[390, 100], [320, 100], [320, 200], [1440, 100]]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
      await page.locator("main:not([aria-busy])").waitFor();
      await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);
      for (const target of press) await target(page).click();
      await page.waitForTimeout(800);
      for (const [name, longest] of fields) {
        const what = `${width} px, ${percent}% text, ${name}`;
        const field = area(page).getByLabel(name);
        await shot(page, `${view}-${width}-${percent}-${name.source.replace(/\W+/g, "")}`, field);
        await field.fill(longest);
        const box = await field.evaluate((input: HTMLInputElement) => {
          const drawn = (input.closest("[data-slot=input-group]") ?? input).getBoundingClientRect();
          return {
            wide: (drawn.width * 16) / parseFloat(getComputedStyle(document.documentElement).fontSize),
            cut: input.scrollWidth - input.clientWidth,
            right: drawn.right,
          };
        });
        expect.soft(box.wide, `${what}: px wide at 100% text`).toBeLessThanOrEqual(144);
        expect.soft(box.cut, `${what}: px of the longest number cut`).toBeLessThanOrEqual(0);
        expect.soft(box.right, `${what}: right edge`).toBeLessThanOrEqual(width);
      }
    }
  });
}

test("F-201 the rate slider shows how far it is filled and how far it can go in every theme", async ({ page }) => {
  await page.goto(SCREENS.goals, { waitUntil: "networkidle" });
  const slider = page.locator("main:not([aria-busy]) [data-slot=slider]");
  await expect(slider).toHaveCount(1);
  for (const theme of THEMES) {
    await wear(page, theme);
    await shot(page, `slider-${theme}`, slider);
    const parts = await slider.evaluate((root) => {
      type Helpers = { rgba(css: string): number[]; behind(el: Element): { layers: number[][] } };
      const { rgba, behind } = globalThis as unknown as Helpers;
      return ["track", "range"].map((part) => {
        const el = root.querySelector(`[data-slot=slider-${part}]`)!;
        const { width, height } = el.getBoundingClientRect();
        return { part, width, height, color: rgba(getComputedStyle(el).backgroundColor), layers: behind(root).layers };
      });
    });
    for (const part of parts) {
      expect.soft(contrastOf(part), `${theme}: the ${part.part} against the card`).toBeGreaterThanOrEqual(3);
    }
    const [track, range] = parts;
    expect.soft(range.width, `${theme}: a part is filled`).toBeGreaterThan(0);
    expect.soft(range.width, `${theme}: a part is empty`).toBeLessThan(track.width);
    // Two colours that both stand out from the card can be equally dark, so thickness has to tell them apart.
    expect.soft(range.height, `${theme}: the filled part is thicker`).toBeGreaterThanOrEqual(track.height * 2);
  }
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("F-196 the edge of every field on the sign-in page is seen at 3:1", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel("Email").waitFor();
    await expectEdges(page, page.locator("body"), "login");
  });
});
