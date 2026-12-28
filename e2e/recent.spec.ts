import { test, expect, type Locator, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

type View = "addsheet" | "foodsave" | "addingredient";

async function openPicker(page: Page, view: View) {
  const { on, press, area } = OVERLAYS[view];
  await open(page, SCREENS[on as keyof typeof SCREENS]);
  for (const target of press) await target(page).click();
  const sheet = area(page);
  // The search takes the focus shortly after the sheet opens.
  await expect(search(sheet)).toBeFocused();
  return sheet;
}

const search = (sheet: Locator) => sheet.getByPlaceholder("Search for a food");
const names = (sheet: Locator) => sheet.getByRole("listitem").locator("[data-slot=item-title]").allInnerTexts();

for (const width of [390, 1440]) {
  test(`F-059 Add ingredient offers the foods logged last before anything is typed at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const sheet = await openPicker(page, "addingredient");
    await shot(page, `addingredient-${width}`);
    await expect.soft(sheet.getByText("Recent", { exact: true })).toBeVisible({ timeout: 1000 });
    const offered = await names(sheet);
    // The newest day first and its last food on top; rice and vegetables are left out, because the recipe has them.
    expect.soft(offered.slice(0, 4)).toEqual([
      "Fresh chicken breast (cooked)",
      "Butter",
      "Silver Hills The Big 16",
      "Whole egg (large)",
    ]);
    expect.soft(offered, "how many").toHaveLength(8);
    expect.soft(offered, "the recipe itself").not.toContain("Turkey and rice skillet");
  });

  test(`F-059 Save a food shows the foods saved last before anything is typed at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const sheet = await openPicker(page, "foodsave");
    await shot(page, `foodsave-${width}`);
    await expect.soft(sheet.getByText("Recently saved", { exact: true })).toBeVisible({ timeout: 1000 });
    const offered = await names(sheet);
    expect.soft(offered).toContain("Plain Greek yogurt 2%");
    // A recipe is corrected on its own page, not in the sheet a food opens here.
    expect.soft(offered, "a recipe").not.toContain("Miso chicken");
  });
}

test("F-059 a recent food opens its amount in Add ingredient", async ({ page }) => {
  const sheet = await openPicker(page, "addingredient");
  await sheet.getByRole("button", { name: /^Butter/ }).click({ timeout: 3000 });
  await expect(sheet.getByRole("heading", { name: "Butter" })).toBeVisible();
  await expect(sheet.getByLabel(/^Amount/)).toHaveValue("1");
});

test("F-059 a food saved before opens for correction in Save a food", async ({ page }) => {
  const sheet = await openPicker(page, "foodsave");
  await sheet.getByRole("button", { name: /^Plain Greek yogurt/ }).click({ timeout: 3000 });
  await expect(page.getByRole("dialog").getByLabel("Name")).toHaveValue("Plain Greek yogurt 2%");
});

test("F-059 the recent foods give way to a search and come back after it", async ({ page }) => {
  const sheet = await openPicker(page, "addingredient");
  const before = await names(sheet);
  expect(before.length).toBeGreaterThan(0);
  await search(sheet).fill("tilapia");
  await expect(sheet.getByText("Recent", { exact: true })).toHaveCount(0);
  await expect(sheet.getByRole("button", { name: /tilapia/i }).first()).toBeVisible();
  await search(sheet).fill("");
  await expect.poll(() => names(sheet)).toEqual(before);
});

/** What the amount starts at, and the measure it is in where the food has a choice. */
const STARTS: Record<"addsheet" | "addingredient", { food: string; amount: string; measure?: string }[]> = {
  // As logged last in the test data; the last two foods were never logged.
  addsheet: [
    { food: "Butter", amount: "0.5", measure: "tbsp" },
    { food: "Plain Greek yogurt 2%", amount: "1.5", measure: "servings" },
    { food: "Fresh chicken breast (cooked)", amount: "180" },
    { food: "Northfield Crunchy Oat & Honey Granola Bars", amount: "42", measure: "g" },
    { food: "Harbour Lane Sparkling Lemon Drink", amount: "355", measure: "ml" },
    { food: "Miso Paste", amount: "1", measure: "tbsp" },
    { food: "Basa Fillet", amount: "100" },
  ],
  // As in the recipe it was used in last; the last two were eaten, but are in no recipe.
  addingredient: [
    { food: "Plain Greek yogurt 2%", amount: "2" },
    { food: "Miso Paste", amount: "3" },
    { food: "Chicken thigh, boneless skinless (roasted)", amount: "700" },
    { food: "Butter", amount: "1" },
    { food: "Fresh chicken breast (cooked)", amount: "100" },
  ],
};

for (const view of ["addsheet", "addingredient"] as const) {
  test(`F-130 the amount in ${view} starts from the last one used`, async ({ page }) => {
    const sheet = await openPicker(page, view);
    for (const { food, amount, measure } of STARTS[view]) {
      await search(sheet).fill(food);
      await sheet.getByRole("listitem").getByRole("button").filter({ hasText: food }).first().click();
      const field = sheet.locator("#qty, #ingredient_qty");
      await expect(field).toBeFocused();
      await expect.soft(field, food).toHaveValue(amount, { timeout: 1000 });
      if (measure) await expect.soft(sheet.getByRole("radio", { name: measure, exact: true }), food).toBeChecked({ timeout: 1000 });
      if (food === STARTS[view][0].food) await shot(page, view);
      // A second press on the same spot counts as a double click for a moment.
      await page.waitForTimeout(600);
      await sheet.getByRole("button", { name: "Back" }).click();
      await page.waitForTimeout(600);
    }
  });
}

test.describe("an account without foods", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("F-059 Save a food still says how to start", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill(process.env.TEST_EMPTY_EMAIL!);
    await page.getByLabel("Password").fill(process.env.TEST_PASSWORD!);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/log");
    const sheet = await openPicker(page, "foodsave");
    await shot(page, "foodsave-empty");
    await expect(sheet.getByText("Search your foods")).toBeVisible();
    await expect(sheet.getByText("Recently saved")).toHaveCount(0);
  });
});
