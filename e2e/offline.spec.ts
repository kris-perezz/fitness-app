import { test, expect } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

for (const view of ["addsheet", "foodsave", "addingredient"] as const) {
  for (const catalog of ["Health Canada", "Open Food Facts"]) {
    test(`F-214 without a connection, Search ${catalog} keeps ${view} open and can be tried again`, async ({ page }) => {
      const { on, press, area } = OVERLAYS[view];
      await open(page, SCREENS[on as keyof typeof SCREENS]);
      for (const target of press) await target(page).click();
      const sheet = area(page);
      const field = sheet.getByPlaceholder("Search for a food");
      // The field takes the focus shortly after the sheet opens, which would undo a quicker press.
      await expect(field).toBeFocused();
      await field.fill("chicken");

      let sent = 0;
      await page.route("**/*", (route) => {
        if (route.request().method() !== "POST") return route.continue();
        sent++;
        return route.abort();
      });
      const search = sheet.getByRole("button", { name: `Search ${catalog}` });
      for (const attempt of [1, 2]) {
        await search.press("Enter");
        await expect.poll(() => sent, { message: "requests" }).toBe(attempt);
        // A crash comes only once the answer is drawn.
        await page.waitForTimeout(1000);
        if (attempt === 1) await shot(page, `${view}-${catalog.split(" ")[0].toLowerCase()}`);
        await expect(sheet, "the sheet").toBeVisible();
        await expect(field, "what was typed").toHaveValue("chicken");
        await expect(sheet.getByText("No connection. Try again."), "the message").toBeInViewport({ ratio: 1 });
        await expect(search, "the focus").toBeFocused();
      }
    });
  }
}

test("F-222 Food says which day it could not load, and Try again brings its food back", async ({ page, context }) => {
  const food = page.locator("main li button.text-left");
  await open(page, "/log?date=2026-11-07");
  const logged = await food.allInnerTexts();
  expect(logged.length, "foods on that day").toBeGreaterThan(0);

  await open(page, "/log");
  await context.setOffline(true);
  const previous = page.getByRole("button", { name: "Previous day" });
  for (let back = 0; back < 30; back++) await previous.click();
  // The last day that came with the page.
  await expect(food.first()).toBeVisible();
  for (let back = 30; back < 45; back++) await previous.click();
  await expect(page.locator("main h1")).toContainText("Nov 7");
  await expect.soft(page.getByText("Couldn't load this day"), "the message").toBeVisible({ timeout: 3000 });
  await expect.soft(page.getByText("Nothing logged this day"), "a false claim").toHaveCount(0, { timeout: 1000 });
  await expect.soft(page.getByText("Protein", { exact: true }), "figures").toHaveCount(0, { timeout: 1000 });
  await shot(page, "log-failed");

  const again = page.getByRole("button", { name: "Try again" });
  await again.press("Enter", { timeout: 3000 });
  await page.waitForTimeout(1000);
  await expect(again, "the focus after failing again").toBeFocused();
  await expect(again).toBeEnabled();

  await context.setOffline(false);
  await again.press("Enter");
  await expect(again).toHaveCount(0);
  await expect.poll(() => food.allInnerTexts()).toEqual(logged);
  await expect(page.locator("main :focus"), "the focus stays on the page").toHaveCount(1);
  await shot(page, "log-loaded");
});

test("F-222 Food does not call a day empty while it is still loading", async ({ page }) => {
  await open(page, "/log");
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/*", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  const previous = page.getByRole("button", { name: "Previous day" });
  for (let back = 0; back < 45; back++) await previous.click();
  await expect.soft(page.getByText("Loading this day"), "the message").toBeVisible({ timeout: 3000 });
  await expect.soft(page.getByText("Nothing logged this day"), "a false claim").toHaveCount(0, { timeout: 1000 });
  await shot(page, "log-loading");
  answer();
  await expect(page.locator("main li button.text-left").first()).toBeVisible();
});

for (const view of ["logmonth", "train"] as const) {
  test(`F-222 ${view} says which month it could not load, and Try again loads it`, async ({ page, context }) => {
    await open(page, SCREENS[view]);
    await context.setOffline(true);
    const calendar = page.locator("main [data-slot=calendar]");
    // Six months come with the page.
    for (let back = 0; back < 6; back++) await calendar.getByRole("button", { name: "Go to the Previous Month" }).click();
    await expect(calendar.getByRole("status")).toHaveText("June 2026");
    const message = page.getByText("Couldn't load this month");
    await expect.soft(message, "the message").toBeVisible({ timeout: 3000 });
    await expect.soft(page.getByText(/^Nothing logged/), "a false claim").toHaveCount(0, { timeout: 1000 });
    await shot(page, `${view}-failed`);

    await context.setOffline(false);
    const again = page.getByRole("button", { name: "Try again" });
    await again.press("Enter", { timeout: 3000 });
    await expect(again).toHaveCount(0);
    await expect(message).toHaveCount(0);
    await expect(page.locator("main :focus"), "the focus stays on the page").toHaveCount(1);
  });
}
