import { test, expect, type Locator, type Page } from "./test";
import { freezeDate } from "../scripts/fix/measure/freeze.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { SEED_NOW } from "../scripts/fix/seed-data.mjs";
import { answerLabel, upload } from "./label";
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

const discard = (page: Page) => page.locator("main").getByRole("button", { name: "Discard changes", exact: true });

/** Opens the form with edits that came back, and waits until the message about them has gone. */
async function comeBack(page: Page, view: View) {
  const stored = await type(page, view);
  await expect(discard(page), "not while they are only being typed").toHaveCount(0);
  await open(page, SCREENS[view]);
  await expectValues(page, FORMS[view].typed, "after a reload");
  await expect(back(page)).toHaveCount(0, { timeout: 15_000 });
  return stored;
}

for (const view of VIEWS) {
  for (const width of [390, 1440]) {
    test(`F-257 edits that came back on ${view} can be discarded after the message has gone, ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const stored = await comeBack(page, view);
      await shot(page, `${view}-${width}`, page.locator("main").getByRole("button", { name: FORMS[view].save, exact: true }));
      await expect(discard(page)).toBeVisible({ timeout: 2000 });
      await discard(page).focus();
      await page.keyboard.press("Enter");
      await expectValues(page, stored, "after Discard");
      await expect(discard(page), "nothing left to discard").toHaveCount(0);
      expect(await page.evaluate(() => document.activeElement?.tagName), "the focus stays on the page").not.toBe("BODY");

      await open(page, SCREENS[view]);
      await page.waitForTimeout(500);
      await expectValues(page, stored, "after another reload");
      await expect(discard(page), "after another reload").toHaveCount(0);
    });
  }

  test(`F-257 a double click on Discard on ${view} presses nothing else`, async ({ page }) => {
    const stored = await comeBack(page, view);
    await expect(discard(page)).toBeVisible({ timeout: 2000 });
    await discard(page).dblclick({ delay: 30 });
    await page.waitForTimeout(500);
    await expectValues(page, stored, "after Discard");
    await expect(page).toHaveURL(new RegExp(`${SCREENS[view]}$`));
    await expect(page.locator("[role=menu], [role=dialog], [role=alertdialog], [data-sonner-toast]")).toHaveCount(0);
  });

  test(`F-257 Discard and Save on ${view} show their whole text at 200% text`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await comeBack(page, view);
    await expect(discard(page)).toBeVisible({ timeout: 2000 });
    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await shot(page, `${view}-large-text`, discard(page));
    for (const button of [discard(page), page.locator("main").getByRole("button", { name: FORMS[view].save, exact: true })]) {
      const cut = await button.evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el);
        const [inner, outer, room] = [text, el, el.parentElement!].map((part) => part.getBoundingClientRect());
        return inner.left < outer.left || inner.right > outer.right || outer.right > room.right + 1;
      });
      expect.soft(cut, await button.innerText()).toBe(false);
    }
  });
}

for (const width of [390, 1440]) {
  test(`F-057 Delete recipe does not move to where Discard was at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await comeBack(page, "recipe");
    const placeOf = (button: Locator) =>
      button.evaluate((el) => {
        const { top, bottom } = el.getBoundingClientRect();
        return { top: top + scrollY, bottom: bottom + scrollY };
      });
    await expect(discard(page)).toBeVisible({ timeout: 2000 });
    const gone = await placeOf(discard(page));
    await discard(page).click();
    await expect(discard(page)).toHaveCount(0);
    const remove = page.locator("main").getByRole("button", { name: "Delete recipe", exact: true });
    await shot(page, `recipe-discarded-${width}`, remove);
    const now = await placeOf(remove);
    expect(Math.max(now.top - gone.bottom, gone.top - now.bottom), "px between the two places").toBeGreaterThanOrEqual(0);
  });
}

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

test("F-263 Discard in Describe stops an estimate that is running", async ({ page }) => {
  const macros = { protein_g: 10, fat_g: 5, carb_g: 40, fiber_g: 2, sodium_mg: 300 };
  const answer = (title: string) => ({
    status: "ok",
    estimate: { title, assumptions: "", components: [{ item: title, grams: 200, kcal: 260, ...macros }], kcal: 260, ...macros },
  });
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/estimate", async (route) => {
    const { description } = route.request().postDataJSON() as { description: string };
    if (description !== "A bowl of rice") return route.fulfill({ json: answer("Soup") });
    await held;
    // The app may have given up on it by now.
    await route.fulfill({ json: answer("Rice bowl") }).catch(() => {});
  });
  await open(page, SCREENS.log);
  await openDescribe(page);
  await typedIn(page, "Description").fill("A bowl of rice");
  await pressIn(page, "Close");
  await expect(sheet(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  await openDescribe(page);
  await expect(keptIn(page)).toBeVisible();

  await pressIn(page, "Estimate");
  await expect(sheet(page).getByRole("button", { name: "Stop" })).toBeVisible();
  await page.waitForTimeout(700);
  await pressIn(page, "Discard");
  await expect(typedIn(page, "Description")).toHaveValue("");
  await expect.soft(sheet(page).getByRole("button", { name: "Stop" }), "nothing left to stop").toHaveCount(0, { timeout: 1000 });
  release();
  // Long enough for an answer to show up.
  await page.waitForTimeout(1000);
  await shot(page, "describe-discarded");
  await expect.soft(typedIn(page, "Name"), "after the answer").toHaveValue("", { timeout: 1000 });
  await expect.soft(typedIn(page, "Calories"), "after the answer").toHaveValue("", { timeout: 1000 });
  expect(await sheet(page).evaluate((el) => el.contains(document.activeElement)), "the focus stays in the sheet").toBe(true);

  await typedIn(page, "Description").fill("A bowl of soup");
  await pressIn(page, "Estimate");
  await expect(typedIn(page, "Name"), "other words can be estimated").toHaveValue("Soup");
});

const mealPhoto = (page: Page) => sheet(page).getByAltText("The meal being estimated");

async function reopenDescribe(page: Page) {
  await expect(sheet(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  await openDescribe(page);
}

for (const width of [390, 1440]) {
  test(`F-264 a photo without words is still there after Describe closed, until it is discarded, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, SCREENS.log);
    await refuseWrites(page);
    await openDescribe(page);
    await upload(page, sheet(page), "tap");
    await expect(mealPhoto(page)).toBeVisible();
    const added = await mealPhoto(page).getAttribute("src");
    for (const [way, close] of Object.entries({ Close: (on: Page) => pressIn(on, "Close"), Back: backOut })) {
      await close(page);
      await reopenDescribe(page);
      await page.waitForTimeout(600);
      if (way === "Close") await shot(page, `photo-${width}`);
      await expect(mealPhoto(page), `after ${way}`).toHaveAttribute("src", added!, { timeout: 2000 });
      await expect(keptIn(page), `it says so after ${way}`).toHaveText("Your photo is back.");
    }

    await pressIn(page, "Discard");
    await expect(mealPhoto(page), "after Discard").toHaveCount(0);
    await expect(keptIn(page), "after Discard").toHaveCount(0);
    expect(await sheet(page).evaluate((el) => el.contains(document.activeElement)), "the focus stays in the sheet").toBe(true);
    await pressIn(page, "Close");
    await reopenDescribe(page);
    await page.waitForTimeout(600);
    await expect(mealPhoto(page), "opened once more").toHaveCount(0);
    await expect(keptIn(page), "opened once more").toHaveCount(0);
  });
}

test("F-264 a photo comes back with its words and is estimated with them", async ({ page }) => {
  const sent: { description: string; image: string | null }[] = [];
  await open(page, SCREENS.log);
  await refuseWrites(page);
  await page.route("**/api/estimate", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { status: "vague", message: "Say a little more." } });
  });
  await openDescribe(page);
  await typedIn(page, "Description").fill("A bowl of rice");
  await upload(page, sheet(page), "tap");
  await expect(mealPhoto(page)).toBeVisible();
  const added = await mealPhoto(page).getAttribute("src");
  await pressIn(page, "Close");
  await reopenDescribe(page);
  await expect(mealPhoto(page)).toBeVisible({ timeout: 2000 });
  await expect(keptIn(page)).toHaveText("What you typed is back, with the photo.");
  await pressIn(page, "Estimate");
  await expect(sheet(page).getByText("Say a little more.")).toBeVisible();
  expect(sent).toEqual([{ description: "A bowl of rice", image: added }]);

  await pressIn(page, "Remove");
  await expect(mealPhoto(page)).toHaveCount(0);
  await pressIn(page, "Close");
  await reopenDescribe(page);
  await expect(keptIn(page), "after Remove").toHaveText("What you typed is back.");
  await expect(mealPhoto(page), "after Remove").toHaveCount(0);
});

test("F-264 Discard in Describe also takes away a photo that was added since", async ({ page }) => {
  await open(page, SCREENS.log);
  await refuseWrites(page);
  await openDescribe(page);
  await typedIn(page, "Description").fill("A bowl of rice");
  await pressIn(page, "Close");
  await reopenDescribe(page);
  await expect(keptIn(page)).toBeVisible();
  await upload(page, sheet(page), "tap");
  await expect(mealPhoto(page)).toBeVisible();
  await page.waitForTimeout(600);
  await pressIn(page, "Discard");
  await expect(typedIn(page, "Description")).toHaveValue("");
  await expect(mealPhoto(page)).toHaveCount(0, { timeout: 2000 });
});

test("F-264 a photo added on another day says which day that was", async ({ page }) => {
  await open(page, "/log?date=2026-12-20");
  await refuseWrites(page);
  await openDescribe(page);
  await upload(page, sheet(page), "tap");
  await expect(mealPhoto(page)).toBeVisible();
  await pressIn(page, "Close");
  await expect(sheet(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  // A link of the app, because a page that is loaded again has no photo left.
  await tab(page, "Progress").click();
  await elsewhere(page);
  await tab(page, "Food").click();
  await expect(page).toHaveURL(/\/log$/);
  await expect(page.locator("main:not([aria-busy])")).toBeVisible();
  await openDescribe(page);
  await expect(mealPhoto(page)).toBeVisible({ timeout: 2000 });
  await expect(keptIn(page)).toContainText("Sun, Dec 20");
});

test("F-264 a photo is not there any more after signing out", async ({ page }) => {
  await open(page, SCREENS.log);
  await refuseWrites(page);
  await openDescribe(page);
  await upload(page, sheet(page), "tap");
  await expect(mealPhoto(page)).toBeVisible();
  await pressIn(page, "Close");
  await expect(sheet(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  await tab(page, "Profile").click();
  await page.locator("main:not([aria-busy])").getByRole("button", { name: "Sign out" }).click();
  await page.waitForTimeout(500);
  await tab(page, "Food").click();
  await expect(page).toHaveURL(/\/log$/);
  await openDescribe(page);
  await page.waitForTimeout(600);
  await expect(mealPhoto(page)).toHaveCount(0);
  await expect(keptIn(page)).toHaveCount(0);
});

test("F-264 after the app was loaded again, Describe says that a photo without words is gone", async ({ page }) => {
  const gone = sheet(page).getByRole("status").filter({ hasText: "photo" });
  await open(page, SCREENS.log);
  await refuseWrites(page);
  await openDescribe(page);
  await upload(page, sheet(page), "tap");
  await expect(mealPhoto(page)).toBeVisible();
  await open(page, SCREENS.log);
  await openDescribe(page);
  await expect(gone).toHaveText("The photo you added was not kept.", { timeout: 2000 });
  await shot(page, "photo-gone");
  await upload(page, sheet(page), "tap");
  await expect(mealPhoto(page)).toBeVisible();
  await expect(gone, "with another photo").toHaveCount(0);

  await open(page, SCREENS.log);
  await openDescribe(page);
  await expect(gone).toBeVisible();
  await page.waitForTimeout(600);
  await pressIn(page, "Discard");
  await expect(gone, "after Discard").toHaveCount(0);
  await pressIn(page, "Close");
  await reopenDescribe(page);
  await page.waitForTimeout(600);
  await expect(gone, "opened once more").toHaveCount(0);
});

const search = (page: Page) => sheet(page).getByPlaceholder(/^Search /);

/** Opens a sheet that starts with a search, and presses one of the buttons under it. */
async function openStep(page: Page, view: "addsheet" | "foodsave" | "addingredient" | "exercisepicker", step: string) {
  for (const target of OVERLAYS[view].press) await target(page).click();
  // The search takes the focus shortly after the sheet opens.
  await expect(search(page)).toBeFocused();
  await pressIn(page, step);
}

async function backToSearch(page: Page) {
  await page.goBack();
  await expect(search(page), "the step before").toBeVisible({ timeout: 2000 });
  // A press at the place of the last one is ignored for a moment.
  await page.waitForTimeout(600);
}

async function backOut(page: Page) {
  await backToSearch(page);
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await page.waitForTimeout(600);
}

/** Has the server refuse other input, before it stores anything, and turns the refusal into the given answer. */
async function answerAction(page: Page, input: string, refusal: RegExp, answer: object, times = Infinity) {
  let left = times;
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST" || left === 0) return route.fallback();
    left--;
    const response = await route.fetch({ postData: input });
    const body = await response.text();
    expect(body, "the refusal").toMatch(refusal);
    const headers = response.headers();
    delete headers["content-length"];
    delete headers["content-encoding"];
    return route.fulfill({ status: response.status(), headers, body: body.replace(refusal, JSON.stringify(answer)) });
  });
}

const EMPTY_LABEL = "Photograph the nutrition panel";

async function readLabel(page: Page) {
  await upload(page, sheet(page), "tap");
  await expect(typedIn(page, "Name")).toHaveValue("Made-up crackers");
  await typedIn(page, "Name").fill("Corrected crackers");
  await typedIn(page, "Calories").fill("123");
}

for (const view of ["addsheet", "foodsave", "addingredient"] as const) {
  test(`F-258 a label that was read is still there after ${view} was closed, until it is discarded`, async ({ page }) => {
    const path = SCREENS[OVERLAYS[view].on as keyof typeof SCREENS];
    await open(page, path);
    await refuseWrites(page);
    await answerLabel(page);
    await openStep(page, view, "Label");
    await readLabel(page);
    await backOut(page);

    await openStep(page, view, "Label");
    await page.waitForTimeout(600);
    await shot(page, `label-${view}`);
    await expect(typedIn(page, "Name")).toHaveValue("Corrected crackers", { timeout: 2000 });
    await expect(typedIn(page, "Calories")).toHaveValue("123");
    await expect(keptIn(page), "it says so").toBeInViewport({ ratio: 1 });

    await open(page, path);
    await openStep(page, view, "Label");
    await expect(typedIn(page, "Calories"), "after a reload").toHaveValue("123");
    await page.waitForTimeout(600);
    await pressIn(page, "Discard");
    await expect(sheet(page).getByText(EMPTY_LABEL), "after Discard").toBeVisible();
    await expect(keptIn(page), "after Discard").toHaveCount(0);
    expect(await sheet(page).evaluate((el) => el.contains(document.activeElement)), "the focus stays in the sheet").toBe(true);
    await backOut(page);
    await openStep(page, view, "Label");
    await expect(sheet(page).getByText(EMPTY_LABEL), "opened once more").toBeVisible();
  });
}

test("F-258 a label read for a barcode comes back for that barcode and behind Label, not for another one", async ({ page }) => {
  await page.addInitScript(() => {
    // The same on every PC, with or without a camera.
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("", "NotFoundError"));
  });
  await open(page, SCREENS.log);
  await answerAction(page, '["x"]', /\{"source":"error"[^}]*\}/, { source: "miss", food: null, error: null });
  await answerLabel(page);
  const lookUp = async (code: string) => {
    await typedIn(page, "Barcode number").fill(code);
    await pressIn(page, "Look up");
  };

  await openStep(page, "addsheet", "Scan");
  await lookUp("00000000");
  await expect(sheet(page).getByText("Barcode 00000000 scanned")).toBeVisible();
  await readLabel(page);
  await backOut(page);

  await openStep(page, "addsheet", "Scan");
  await lookUp("11111111");
  await expect(sheet(page).getByText("Barcode 11111111 scanned"), "another barcode").toBeVisible();
  await expect(typedIn(page, "Calories"), "another barcode").toHaveCount(0);
  await backToSearch(page);
  await pressIn(page, "Scan");
  await lookUp("00000000");
  await expect(typedIn(page, "Name"), "the same barcode").toHaveValue("Corrected crackers", { timeout: 2000 });
  await expect(keptIn(page), "it says so").toBeVisible();
  await backOut(page);

  await openStep(page, "addsheet", "Label");
  await expect(typedIn(page, "Name"), "behind Label").toHaveValue("Corrected crackers", { timeout: 2000 });
  await expect(sheet(page).getByText("Saved against barcode 00000000"), "it still belongs to its barcode").toBeVisible();
  await page.waitForTimeout(600);
  await shot(page, "label-barcode");
  await pressIn(page, "Discard");
  // Otherwise the next label would be saved for a packet that is no longer at hand.
  await expect(sheet(page).getByText(EMPTY_LABEL), "no barcode after Discard").toBeVisible();
});

test("F-258 a label does not come back once it is saved", async ({ page }) => {
  await open(page, SCREENS.log);
  await refuseWrites(page);
  await answerLabel(page);
  await openStep(page, "addsheet", "Label");
  await readLabel(page);
  const food = {
    id: "label_made-up",
    name: "Corrected crackers",
    aliases: [],
    basis: "per_100g",
    unit: "g",
    weight_unit: "g",
    grams_per_unit: 50,
    kcal: 246,
    protein_g: 20,
    fat_g: 16,
    carb_g: 44,
    fiber_g: 4,
    sodium_mg: 600,
    sugar_g: null,
    micros: {},
    source: "label",
    barcode: null,
    verified: true,
  };
  await answerAction(page, '[{"name":""},null]', /\{"food":null[^}]*\}/, { food, error: null }, 1);
  await pressIn(page, "Save food");
  await expect(sheet(page).getByRole("heading", { name: "Corrected crackers" })).toBeVisible();
  await backToSearch(page);
  await pressIn(page, "Label");
  await expect(sheet(page).getByText(EMPTY_LABEL)).toBeVisible();
  await expect(keptIn(page)).toHaveCount(0);
});

const LISTS = { "Muscle group": 0, Equipment: 1 };
// Neither list has a name of its own.
const list = (page: Page, name: keyof typeof LISTS) => sheet(page).getByRole("combobox").nth(LISTS[name]);

async function choose(page: Page, name: keyof typeof LISTS, option: string) {
  await list(page, name).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(list(page, name)).toHaveText(option);
  await page.waitForTimeout(600);
}

for (const width of [390, 1440]) {
  test(`F-258 a half-made exercise is still there after its sheet closed by accident, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, SCREENS.workout);
    await refuseWrites(page);
    await openStep(page, "exercisepicker", "Create an exercise");
    await choose(page, "Muscle group", "Chest");
    await choose(page, "Equipment", "Cable");
    const closings = { ...CLOSINGS, Back: backOut, "a reload": () => open(page, SCREENS.workout) };
    for (const [way, close] of Object.entries(closings)) {
      // On a phone this step fills the screen, which leaves nothing outside to press.
      if (way === "a press outside" && width === 390) continue;
      await typedIn(page, "Name").fill(`Made up after ${way}`);
      await close(page);
      await expect(sheet(page), way).toHaveCount(0);
      await page.waitForTimeout(600);
      await openStep(page, "exercisepicker", "Create an exercise");
      await page.waitForTimeout(600);
      if (way === "Escape") await shot(page, `exercise-${width}`);
      await expect(typedIn(page, "Name"), `after ${way}`).toHaveValue(`Made up after ${way}`, { timeout: 2000 });
      await expect(list(page, "Muscle group"), `after ${way}`).toHaveText("Chest");
      await expect(list(page, "Equipment"), `after ${way}`).toHaveText("Cable");
      await expect(keptIn(page), `it says so after ${way}`).toBeInViewport({ ratio: 1 });
    }

    await pressIn(page, "Discard");
    await expect(typedIn(page, "Name"), "after Discard").toHaveValue("");
    await expect(list(page, "Muscle group"), "after Discard").toHaveText("Pick one");
    await expect(keptIn(page), "after Discard").toHaveCount(0);
    expect(await sheet(page).evaluate((el) => el.contains(document.activeElement)), "the focus stays in the sheet").toBe(true);
    await backOut(page);
    await openStep(page, "exercisepicker", "Create an exercise");
    await expect(typedIn(page, "Name"), "opened once more").toHaveValue("");
    await expect(keptIn(page), "opened once more").toHaveCount(0);
  });
}

test("F-258 Back in Create an exercise goes to the search and loses nothing", async ({ page }) => {
  await open(page, SCREENS.workout);
  await refuseWrites(page);
  await openStep(page, "exercisepicker", "Create an exercise");
  await typedIn(page, "Name").fill("Made-up press");
  await backToSearch(page);
  await pressIn(page, "Create an exercise");
  await expect(typedIn(page, "Name"), "after the phone's Back").toHaveValue("Made-up press");
  await pressIn(page, "Back");
  await expect(search(page)).toBeVisible();
  await page.waitForTimeout(600);
  await pressIn(page, "Create an exercise");
  await expect(typedIn(page, "Name"), "after the arrow").toHaveValue("Made-up press");
});

test("F-258 an exercise does not come back once it is created", async ({ page }) => {
  await open(page, SCREENS.workout);
  await refuseWrites(page);
  await openStep(page, "exercisepicker", "Create an exercise");
  await typedIn(page, "Name").fill("Made-up press");
  await choose(page, "Muscle group", "Chest");
  const exercise = {
    id: "made-up_press",
    name: "Made-up press",
    aliases: [],
    muscle_group: "Chest",
    primary_muscles: ["Chest"],
    secondary_muscles: [],
    equipment: null,
  };
  const nameless = '[{"name":"","muscle_group":"","equipment":null}]';
  // Once, because the next request adds the exercise to the workout, which must not arrive.
  await answerAction(page, nameless, /\{"exercise":null[^}]*\}/, { exercise, error: null }, 1);
  await pressIn(page, "Create and add");
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByText("No connection. Try again.")).toBeVisible();
  await page.waitForTimeout(600);
  await openStep(page, "exercisepicker", "Create an exercise");
  await expect(typedIn(page, "Name")).toHaveValue("");
  await expect(keptIn(page)).toHaveCount(0);
});

const MADE_UP_FOOD = {
  id: "label_made-up",
  name: "Corrected crackers",
  aliases: [],
  basis: "per_100g",
  unit: "g",
  weight_unit: "g",
  grams_per_unit: 50,
  kcal: 246,
  protein_g: 20,
  fat_g: 16,
  carb_g: 44,
  fiber_g: 4,
  sodium_mg: 600,
  sugar_g: null,
  micros: {},
  source: "label",
  barcode: null,
  verified: true,
};

/** A form in a sheet that saves something new, so sending it twice stores it twice. */
type NewForm = {
  on: string;
  reopen: (page: Page) => Promise<void>;
  type: (page: Page) => Promise<void>;
  close: (page: Page) => Promise<void>;
  /** Tells its requests from those of the page. */
  name: string;
  holds: readonly [field: string, text: string];
  save: string;
  saving: string;
  /** Has the server answer as if it had stored the form. */
  store: (page: Page) => Promise<void>;
  /** What is on the screen once it was saved. */
  saved: (page: Page) => Promise<void>;
};

const labelOf = (view: "addsheet" | "foodsave" | "addingredient", saved: NewForm["saved"]): NewForm => ({
  on: SCREENS[OVERLAYS[view].on as keyof typeof SCREENS],
  reopen: (page) => openStep(page, view, "Label"),
  type: async (page) => {
    await answerLabel(page);
    await readLabel(page);
  },
  close: backOut,
  name: "Corrected crackers",
  holds: ["Calories", "123"],
  save: "Save food",
  saving: "Saving",
  store: (page) => answerAction(page, '[{"name":""},null]', /\{"food":null[^}]*\}/, { food: MADE_UP_FOOD, error: null }, 1),
  saved,
});

async function asksHowMuch(page: Page) {
  await expect(sheet(page).getByRole("heading", { name: "Corrected crackers" })).toBeVisible();
}

async function isClosed(page: Page) {
  await expect(sheet(page)).toHaveCount(0);
  // A press at the place of the last one is ignored for a moment.
  await page.waitForTimeout(600);
}

const NEW: Record<string, NewForm> = {
  "a described food": {
    on: SCREENS.log,
    reopen: openDescribe,
    type: async (page) => {
      await typedIn(page, "Name").fill("Made-up stew");
      await typedIn(page, "Calories").fill("777");
      // Add is away while a field has the focus.
      await typedIn(page, "Calories").blur();
    },
    close: async (page) => {
      await pressIn(page, "Close");
      await isClosed(page);
    },
    name: "Made-up stew",
    holds: ["Calories", "777"],
    save: "Add",
    saving: "Adding",
    store: (page) => {
      const none = { protein_g: 0, fat_g: 0, carb_g: 0, fiber_g: 0, sodium_mg: 0 };
      const entry = {
        id: "00000000-0000-4000-8000-000000000259",
        log_date: SEED_NOW.slice(0, 10),
        food_id: null,
        name: "Made-up stew",
        description: null,
        meal: "Breakfast",
        qty: 1,
        unit: "serving",
        estimate: true,
        kcal: 777,
        ...none,
      };
      return answerAction(page, '[{"name":""}]', /\{"entry":null[^}]*\}/, { entry, error: null }, 1);
    },
    saved: async (page) => {
      await expect(search(page)).toBeVisible();
      await expect(page.locator("main li").filter({ hasText: "Made-up stew" })).toHaveCount(1);
    },
  },
  "a label in the log": labelOf("addsheet", asksHowMuch),
  "a label in My foods": labelOf("foodsave", isClosed),
  "a label in a recipe": labelOf("addingredient", asksHowMuch),
  "a new exercise": {
    on: SCREENS.workout,
    reopen: (page) => openStep(page, "exercisepicker", "Create an exercise"),
    type: async (page) => {
      await typedIn(page, "Name").fill("Made-up press");
      await choose(page, "Muscle group", "Chest");
    },
    close: async (page) => {
      await page.keyboard.press("Escape");
      await isClosed(page);
    },
    name: "Made-up press",
    holds: ["Name", "Made-up press"],
    save: "Create and add",
    saving: "Creating",
    store: (page) => {
      const exercise = {
        id: "made-up_press",
        name: "Made-up press",
        aliases: [],
        muscle_group: "Chest",
        primary_muscles: ["Chest"],
        secondary_muscles: [],
        equipment: null,
      };
      const nameless = '[{"name":"","muscle_group":"","equipment":null}]';
      return answerAction(page, nameless, /\{"exercise":null[^}]*\}/, { exercise, error: null }, 1);
    },
    saved: isClosed,
  },
};

/** Opens a form, sends it, and closes its sheet before the answer has come. */
async function sendAndClose(page: Page, form: NewForm) {
  await open(page, form.on);
  await refuseWrites(page);
  await form.store(page);
  const sent: string[] = [];
  let answer: (how: "fail" | "save") => void = () => {};
  const answered = new Promise<"fail" | "save">((resolve) => (answer = resolve));
  await page.route("**/*", async (route) => {
    const body = route.request().postData() ?? "";
    if (route.request().method() !== "POST" || !body.includes(form.name)) return route.fallback();
    sent.push(body);
    return (await answered) === "fail" ? route.abort() : route.fallback();
  });
  await form.reopen(page);
  await form.type(page);
  await page.waitForTimeout(600);
  await pressIn(page, form.save);
  await expect(sheet(page).getByRole("button", { name: form.saving, exact: true })).toBeVisible();
  await form.close(page);
  return { sent, answer };
}

/** Presses Save in the form that was opened again, if it lets itself be pressed. */
async function saveAgain(page: Page, form: NewForm) {
  await page.waitForTimeout(600);
  await expect
    .soft(sheet(page).getByRole("button", { name: form.saving, exact: true }), "still on its way")
    .toBeDisabled({ timeout: 1000 });
  await expect.soft(keptIn(page), "nothing to discard yet").toHaveCount(0, { timeout: 1000 });
  const again = sheet(page).getByRole("button", { name: form.save, exact: true });
  if ((await again.count()) > 0) await again.click();
}

for (const [what, form] of Object.entries(NEW)) {
  test(`F-259 ${what} is sent once when its sheet is closed and opened again, and can be sent again once that failed`, async ({ page }) => {
    const { sent, answer } = await sendAndClose(page, form);
    await form.reopen(page);
    await expect(typedIn(page, form.holds[0]), "while it is on its way").toHaveValue(form.holds[1]);
    await shot(page, what.replaceAll(" ", "-"));
    await saveAgain(page, form);
    answer("fail");
    await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
    // Counted after the answer, because a second request leaves only once the first is done.
    await page.waitForTimeout(700);
    expect(sent.length, "requests sent").toBe(1);
    await expect(typedIn(page, form.holds[0]), "after it failed").toHaveValue(form.holds[1]);
    await expect(keptIn(page), "after it failed").toBeVisible();
    await expect(sheet(page).getByRole("button", { name: form.save, exact: true })).toBeEnabled();
  });

  test(`F-259 ${what} is saved once, and gone from the form that was opened again`, async ({ page }) => {
    const { sent, answer } = await sendAndClose(page, form);
    await form.reopen(page);
    await saveAgain(page, form);
    answer("save");
    await form.saved(page);
    await page.waitForTimeout(700);
    expect(sent.length, "requests sent").toBe(1);
    await open(page, form.on);
    await form.reopen(page);
    await page.waitForTimeout(600);
    await expect(keptIn(page), "opened once more").toHaveCount(0);
    const left = await sheet(page).locator("input:not([type=file])").evaluateAll((all) => all.map((el) => (el as HTMLInputElement).value));
    expect(left.join(""), "opened once more").toBe("");
  });
}

for (const what of ["a described food", "a label in the log"]) {
  test(`F-259 a search is left alone when ${what} was saved from the sheet before it`, async ({ page }) => {
    const form = NEW[what];
    const { sent, answer } = await sendAndClose(page, form);
    await OVERLAYS.addsheet.press[0](page).click();
    await expect(search(page)).toBeFocused();
    await search(page).fill("yogurt");
    answer("save");
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: form.name }), "it says so").toBeVisible();
    await page.waitForTimeout(500);
    await expect(search(page)).toBeVisible();
    await expect(search(page)).toHaveValue("yogurt");
    expect(sent.length, "requests sent").toBe(1);
    await pressIn(page, what === "a described food" ? "Describe" : "Label");
    await page.waitForTimeout(600);
    await expect(keptIn(page), "nothing waits").toHaveCount(0);
  });
}

/** Without a cookie the server knows nobody, as when a login ran out. */
async function loseLogin(page: Page) {
  await page.context().clearCookies();
  await page.goto("/log", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/login/);
}

async function signIn(page: Page, email: string) {
  // Signing in is a request that writes.
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(process.env.TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/log");
  await page.waitForLoadState("networkidle");
  await refuseWrites(page);
}

const setForm = (page: Page) => page.locator("main form");

/** Leaves something typed in every kind of form that keeps it. */
async function typeEverywhere(page: Page) {
  await type(page, "goals");
  await open(page, SCREENS.recipe);
  await field(page, "Name").fill("Sunday stew");
  await open(page, SCREENS.foods);
  await openFood(page);
  await typedIn(page, "Calories").fill("4321");
  await open(page, SCREENS.workout);
  await openStep(page, "exercisepicker", "Create an exercise");
  await typedIn(page, "Name").fill("Made-up press");
  await open(page, SCREENS.workout);
  await page.getByRole("button", { name: "Add set" }).first().click();
  await setForm(page).getByLabel("Reps", { exact: true }).fill("7");
  await open(page, SCREENS.log);
  await openDescribe(page);
  await typedIn(page, "Description").fill("Three bowls of stew");
  await open(page, SCREENS.log);
  await answerLabel(page);
  await openStep(page, "addsheet", "Label");
  await readLabel(page);
}

const keptNames = (page: Page) =>
  page.evaluate(() => Object.keys(localStorage).filter((name) => /^(edits|set-draft):/.test(name)).sort());

test("F-261 the next account finds nothing of what was typed before a login ran out", async ({ page }) => {
  await typeEverywhere(page);
  expect((await keptNames(page)).length, "kinds of forms that kept something").toBe(7);
  await loseLogin(page);
  await signIn(page, process.env.TEST_EMPTY_EMAIL!);

  await openDescribe(page);
  await page.waitForTimeout(600);
  await shot(page, "describe-next-account");
  await expect.soft(typedIn(page, "Description")).toHaveValue("", { timeout: 1000 });
  await expect.soft(keptIn(page), "Describe").toHaveCount(0, { timeout: 1000 });
  await open(page, SCREENS.log);
  await openStep(page, "addsheet", "Label");
  await page.waitForTimeout(600);
  await expect.soft(sheet(page).getByText(EMPTY_LABEL), "Label").toBeVisible({ timeout: 1000 });
  expect.soft(await keptNames(page), "left in the browser").toEqual([]);

  await loseLogin(page);
  await signIn(page, process.env.TEST_EMAIL!);
  await open(page, SCREENS.workout);
  await page.waitForTimeout(600);
  await expect.soft(setForm(page), "a half-typed set, back on the first account").toHaveCount(0, { timeout: 1000 });
});

test("F-261 whoever signs in again after a login ran out still finds what they typed", async ({ page }) => {
  await typeEverywhere(page);
  const kept = await keptNames(page);
  await loseLogin(page);
  await signIn(page, process.env.TEST_EMAIL!);
  expect(await keptNames(page), "left in the browser").toEqual(kept);

  await openDescribe(page);
  await expect(typedIn(page, "Description")).toHaveValue("Three bowls of stew", { timeout: 2000 });
  await expect(keptIn(page), "it says so").toBeVisible();
  await open(page, SCREENS.workout);
  await expect(setForm(page).getByLabel("Reps", { exact: true })).toHaveValue("7", { timeout: 2000 });
  await open(page, SCREENS.goals);
  await expectValues(page, FORMS.goals.typed, "Profile");
});
