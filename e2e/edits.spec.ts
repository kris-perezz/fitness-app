import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

test.use({ isMobile: true, hasTouch: true });

const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name }).filter({ visible: true });
const field = (page: Page, name: string | RegExp) => page.locator("main:not([aria-busy])").getByLabel(name, { exact: true });
const back = (page: Page) => page.locator("[data-sonner-toast]").filter({ hasText: "Your unsaved changes are back" });

/** Nothing in this file may reach the server: the account is shared with the other tests. */
const refuseWrites = (page: Page) =>
  page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));

const FORMS = {
  goals: {
    typed: { "Daily calories": "2345", "Goal weight (lb)": "141.5" },
    save: "Save",
  },
  recipe: {
    typed: { Name: "Sunday stew", Servings: "7", "Cooked weight (g)": "1234" },
    save: "Save changes",
  },
} as const;
type View = keyof typeof FORMS;
const VIEWS = Object.keys(FORMS) as View[];

const values = async (page: Page, view: View) => {
  const all: Record<string, string> = {};
  for (const name of Object.keys(FORMS[view].typed)) all[name] = await field(page, name).inputValue();
  return all;
};

async function type(page: Page, view: View) {
  await open(page, SCREENS[view]);
  await refuseWrites(page);
  const stored = await values(page, view);
  for (const [name, text] of Object.entries(FORMS[view].typed)) await field(page, name).fill(text);
  return stored;
}

async function expectValues(page: Page, wanted: Record<string, string>, when: string) {
  for (const [name, text] of Object.entries(wanted)) await expect.soft(field(page, name), `${when}: ${name}`).toHaveValue(text, { timeout: 3000 });
}

async function elsewhere(page: Page) {
  await expect(page).toHaveURL(/\/progress$/);
  await expect(page.locator("main:not([aria-busy]) a[href^='/exercise/']").first()).toBeVisible();
}

for (const view of VIEWS) {
  const { typed, save } = FORMS[view];

  test(`F-246 what was typed on ${view} is still there after pressing a tab and coming back`, async ({ page }) => {
    await type(page, view);
    await tab(page, "Progress").click();
    await elsewhere(page);
    if (view === "goals") await tab(page, "Profile").click();
    else await page.goBack();
    await expect(field(page, Object.keys(typed)[0])).toBeVisible();
    await page.waitForTimeout(500);
    await shot(page, `${view}-after-a-tab`);
    await expectValues(page, typed, "after coming back");
    await expect.soft(back(page), "it says so").toBeVisible({ timeout: 1000 });
    await expect.soft(page.locator("main").getByRole("button", { name: save, exact: true }), "can still be saved").toBeEnabled();
  });

  test(`F-246 what was typed on ${view} is still there after a reload, until it is discarded`, async ({ page }) => {
    const stored = await type(page, view);
    await open(page, SCREENS[view]);
    await expectValues(page, typed, "after a reload");
    await expect(back(page), "it says so").toBeVisible({ timeout: 1000 });
    await back(page).getByRole("button", { name: "Discard" }).click();
    await expectValues(page, stored, "after Discard");
    await expect(back(page)).toHaveCount(0);
    await open(page, SCREENS[view]);
    await page.waitForTimeout(500);
    await expectValues(page, stored, "after another reload");
    await expect(back(page), "nothing came back").toHaveCount(0);
  });

  test(`F-246 typing the stored values again leaves nothing behind on ${view}`, async ({ page }) => {
    const stored = await type(page, view);
    for (const [name, text] of Object.entries(stored)) await field(page, name).fill(text);
    if (view === "goals") await field(page, "Daily calories").blur();
    await open(page, SCREENS[view]);
    await page.waitForTimeout(500);
    await expectValues(page, stored, "after a reload");
    await expect(back(page)).toHaveCount(0);
  });

  test(`F-246 signing out leaves nothing typed on ${view} behind`, async ({ page }) => {
    const stored = await type(page, view);
    await open(page, SCREENS.goals);
    await page.locator("main").getByRole("button", { name: "Sign out" }).click();
    await page.waitForTimeout(500);
    await open(page, SCREENS[view]);
    await page.waitForTimeout(500);
    await expectValues(page, stored, "after signing out");
    await expect(back(page)).toHaveCount(0);
  });

  test(`F-246 ${view} keeps what was typed until the app is closed where the browser refuses to store it`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      for (const name of ["getItem", "setItem", "removeItem"] as const) {
        Storage.prototype[name] = () => {
          throw new DOMException("refused", "SecurityError");
        };
      }
    });
    await type(page, view);
    await tab(page, "Progress").click();
    await elsewhere(page);
    await page.goBack();
    await expectValues(page, typed, "after coming back");
    expect(errors).toEqual([]);
  });
}

test("F-246 the unit and the switches changed on Profile come back with the numbers", async ({ page }) => {
  await open(page, SCREENS.goals);
  await refuseWrites(page);
  await field(page, "Goal weight (lb)").fill("150");
  await page.getByRole("radio", { name: "kg", exact: true }).click();
  await expect(field(page, "Goal weight (kg)")).toHaveValue("68");
  const burn = page.getByRole("switch", { name: "Adaptive expenditure" });
  const gain = page.getByRole("radio", { name: "Gain", exact: true });
  await gain.click();
  // Turned off, it hides the choice made above.
  await burn.click();

  await open(page, SCREENS.goals);
  await expect(page.getByRole("radio", { name: "kg", exact: true })).toBeChecked({ timeout: 3000 });
  await expect(field(page, "Goal weight (kg)")).toHaveValue("68");
  await expect(burn).not.toBeChecked();
  await burn.click();
  await expect(gain).toBeChecked();

  await back(page).getByRole("button", { name: "Discard" }).click();
  await expect(field(page, "Goal weight (lb)")).toHaveValue("150");
  await expect(burn).toBeChecked();
  await expect(page.getByRole("radio", { name: "Lose", exact: true })).toBeChecked();
  await expect(page.locator("main").getByRole("button", { name: "Save", exact: true }), "nothing left to save").toBeDisabled();
});

test("F-246 edits discarded on leaving a recipe with Back do not return", async ({ page }) => {
  const stored = await type(page, "recipe");
  await page.getByRole("button", { name: "All recipes" }).click();
  await page.getByRole("button", { name: "Discard edits" }).click();
  await expect(page).toHaveURL(/\/recipes$/);
  await open(page, SCREENS.recipe);
  await page.waitForTimeout(500);
  await expectValues(page, stored, "after coming back");
  await expect(back(page)).toHaveCount(0);
});
