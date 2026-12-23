import { test, expect, type Locator, type Page } from "@playwright/test";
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

async function expectEdges(page: Page, area: Locator, view: string) {
  // Sheets animate in.
  await page.waitForTimeout(600);
  for (const theme of THEMES) {
    await page.evaluate(
      ([all, name]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(name as string);
      },
      [THEMES, theme] as const,
    );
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

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("F-196 the edge of every field on the sign-in page is seen at 3:1", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel("Email").waitFor();
    await expectEdges(page, page.locator("body"), "login");
  });
});
