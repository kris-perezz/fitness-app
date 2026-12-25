import { test, expect, type Page } from "./test";
import { freezeDate } from "../scripts/fix/measure/freeze.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { SEED_NOW } from "../scripts/fix/seed-data.mjs";
import { upload } from "./label";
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

const sheet = (page: Page) => page.getByRole("dialog");
const typedIn = (page: Page, name: string) => sheet(page).getByLabel(name, { exact: true });
const pressIn = (page: Page, name: string) => sheet(page).getByRole("button", { name, exact: true }).click();
const keptIn = (page: Page) => sheet(page).getByRole("status").filter({ hasText: " back" });

async function openFood(page: Page) {
  await page.locator("main li button").filter({ hasText: "Plain Greek yogurt" }).first().click();
  await expect(typedIn(page, "Calories")).toBeVisible();
  // A press while the sheet still slides in would miss it.
  await page.waitForTimeout(600);
}

async function openDescribe(page: Page) {
  await OVERLAYS.addsheet.press[0](page).click();
  await expect(sheet(page).getByPlaceholder("Search for a food")).toBeFocused();
  await pressIn(page, "Describe");
  await expect(typedIn(page, "Description")).toBeVisible();
}

const CLOSINGS = {
  "a press outside": (page: Page) => page.mouse.click(5, 5),
  Escape: (page: Page) => page.keyboard.press("Escape"),
  Back: (page: Page) => page.goBack(),
};

for (const width of [390, 1440]) {
  test(`F-254 what was typed on a food is still there after its sheet closed by accident, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, SCREENS.foods);
    await refuseWrites(page);
    await openFood(page);
    const stored = await typedIn(page, "Calories").inputValue();
    let typed = 4321;
    for (const [way, close] of Object.entries(CLOSINGS)) {
      await typedIn(page, "Calories").fill(String(++typed));
      await close(page);
      await expect(sheet(page), way).toHaveCount(0);
      await page.waitForTimeout(500);
      await openFood(page);
      await expect.soft(typedIn(page, "Calories"), `after ${way}`).toHaveValue(String(typed), { timeout: 2000 });
      await expect.soft(keptIn(page), `it says so after ${way}`).toBeInViewport({ ratio: 1, timeout: 1000 });
    }
    await shot(page, `food-${width}`);

    await pressIn(page, "Discard");
    await expect(typedIn(page, "Calories"), "after Discard").toHaveValue(stored);
    await expect(keptIn(page), "after Discard").toHaveCount(0);
    expect(await sheet(page).evaluate((el) => el.contains(document.activeElement)), "the focus stays in the sheet").toBe(true);
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveCount(0);
    await page.waitForTimeout(500);
    await openFood(page);
    await expect(typedIn(page, "Calories"), "opened once more").toHaveValue(stored);
    await expect(keptIn(page), "opened once more").toHaveCount(0);
  });

  test(`F-254 what was typed in Describe is still there after its sheet was closed, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, SCREENS.log);
    await refuseWrites(page);
    await openDescribe(page);
    await typedIn(page, "Description").fill("Three bowls of stew");
    await typedIn(page, "Calories").fill("850");
    await pressIn(page, "Close");
    await expect(sheet(page)).toHaveCount(0);
    await page.waitForTimeout(500);

    await openDescribe(page);
    await expect.soft(typedIn(page, "Description")).toHaveValue("Three bowls of stew", { timeout: 2000 });
    await expect.soft(typedIn(page, "Calories")).toHaveValue("850");
    await expect.soft(keptIn(page), "it says so").toBeInViewport({ ratio: 1, timeout: 1000 });
    await shot(page, `describe-${width}`);

    await pressIn(page, "Discard");
    await expect(typedIn(page, "Description"), "after Discard").toHaveValue("");
    await expect(typedIn(page, "Calories"), "after Discard").toHaveValue("");
    await pressIn(page, "Close");
    await expect(sheet(page)).toHaveCount(0);
    await page.waitForTimeout(500);
    await openDescribe(page);
    await expect(typedIn(page, "Description"), "opened once more").toHaveValue("");
    await expect(keptIn(page), "opened once more").toHaveCount(0);
  });
}

for (const view of ["foods", "log"] as const) {
  test(`F-254 what was typed in a sheet of ${view} is still there after the app started a new day`, async ({ page }) => {
    const [reopen, name, text] =
      view === "foods" ? ([openFood, "Calories", "4321"] as const) : ([openDescribe, "Description", "Three bowls of stew"] as const);
    await open(page, SCREENS[view]);
    await refuseWrites(page);
    await reopen(page);
    await typedIn(page, name).fill(text);
    await page.locator("main").evaluate((el) => void (el.dataset.kept = "yes"));
    await page.evaluate(freezeDate, Date.parse(SEED_NOW) + 24 * 3_600_000);
    await page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.locator("main:not([aria-busy], [data-kept])"), "loaded again").toBeVisible();
    await page.waitForLoadState("networkidle");
    await reopen(page);
    await expect(typedIn(page, name)).toHaveValue(text, { timeout: 2000 });
    await expect(keptIn(page), "it says so").toBeVisible();
  });
}

test("F-254 a described food typed on another day says which day that was", async ({ page }) => {
  await open(page, "/log?date=2026-12-20");
  await refuseWrites(page);
  await openDescribe(page);
  await typedIn(page, "Description").fill("Three bowls of stew");
  // Opened twice, because the day must outlast the first look at it.
  for (const time of ["first", "second"]) {
    await open(page, SCREENS.log);
    await openDescribe(page);
    await expect(typedIn(page, "Description"), time).toHaveValue("Three bowls of stew", { timeout: 2000 });
    await expect(keptIn(page), time).toContainText("Sun, Dec 20");
  }
  await shot(page, "describe-another-day");
});

test("F-254 an estimate comes back with its corrections, and says that the photo is gone", async ({ page }) => {
  // Made up, because a real estimate costs money.
  const macros = { protein_g: 10, fat_g: 5, carb_g: 40, fiber_g: 2, sodium_mg: 300 };
  const estimate = {
    title: "Rice bowl",
    assumptions: "cooked in water",
    components: [{ item: "Rice", grams: 200, kcal: 260, ...macros }],
    kcal: 260,
    ...macros,
  };
  await page.route("**/api/estimate", (route) => route.fulfill({ json: { status: "ok", estimate } }));
  await open(page, SCREENS.log);
  await openDescribe(page);
  await typedIn(page, "Description").fill("A bowl of rice");
  await upload(page, sheet(page), "tap");
  await expect(sheet(page).getByAltText("The meal being estimated")).toBeVisible();
  await pressIn(page, "Estimate");
  await typedIn(page, "Fat (g)").fill("9");
  await typedIn(page, "Grams of Rice").fill("300");
  await expect(typedIn(page, "Calories")).toHaveValue("390");

  await open(page, SCREENS.log);
  await openDescribe(page);
  await expect(typedIn(page, "Name")).toHaveValue("Rice bowl", { timeout: 2000 });
  await expect(typedIn(page, "Grams of Rice")).toHaveValue("300");
  await expect(typedIn(page, "Calories")).toHaveValue("390");
  await expect(sheet(page).getByText("Assumed: cooked in water")).toBeVisible();
  await expect(keptIn(page)).toContainText("photo");
  await shot(page, "describe-estimate");
  await typedIn(page, "Grams of Rice").fill("100");
  await expect(typedIn(page, "Calories")).toHaveValue("130");
  await expect(typedIn(page, "Fat (g)"), "a corrected number stays").toHaveValue("9");
});
