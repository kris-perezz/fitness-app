import { test, expect } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open, pressAndExpect } from "./press";
import { shot } from "./shots";

for (const view of ["progress", "train", "logmonth", "whichday"] as const) {
  test(`F-207 the month arrows of ${view} keep the focus`, async ({ page }) => {
    const overlay = view === "whichday" ? OVERLAYS.whichday : null;
    await open(page, SCREENS[(overlay?.on ?? view) as keyof typeof SCREENS]);
    for (const target of overlay?.press ?? []) await target(page).click();
    const calendar = (overlay ? overlay.area(page) : page.locator("main")).locator("[data-slot=calendar]");
    await calendar.waitFor();
    // Sheets take the focus as they open.
    await page.waitForTimeout(600);
    const title = calendar.getByRole("status");
    const arrow = (name: string) => calendar.getByRole("button", { name: `Go to the ${name} Month` });

    await pressAndExpect(page, arrow("Previous"), "one month back");
    await pressAndExpect(page, arrow("Previous"), "two months back");
    await expect(title).toHaveText("October 2026");
    await pressAndExpect(page, arrow("Next"), "one month on");
    await pressAndExpect(page, arrow("Next"), "back at this month");
    await expect(title).toHaveText("December 2026");
    await shot(page, `${view}-this-month`);
  });
}

test("F-207 Next day keeps the focus when it reaches today", async ({ page }) => {
  await open(page, "/log?date=2026-12-20");
  const next = page.getByRole("button", { name: "Next day" });
  await pressAndExpect(page, next, "the day before today");
  await pressAndExpect(page, next, "today");
  await expect(page.locator("main h1")).toHaveText("Today");
  await expect.soft(next).toBeDisabled();
  await shot(page, "next-day");

  await next.press("Enter");
  await expect.soft(page.locator("main h1"), "pressed once more").toHaveText("Today");
  await page.keyboard.press("Tab");
  expect.soft(await next.evaluate((el) => el.matches(":disabled")), "no Tab stop once the focus has left").toBe(true);
});

test("F-207 Today hands the focus to the date beside it", async ({ page }) => {
  await open(page, "/log?date=2026-12-20");
  const today = page.getByRole("button", { name: "Today", exact: true });
  await pressAndExpect(page, today, "the date", page.locator("main h1 a"));
  await expect(today).toHaveCount(0);
  await shot(page, "today");
});

test("F-207 the button of a form keeps the focus when the answer is an error", async ({ page }) => {
  // Faked, so the test user keeps its password.
  let sent = 0;
  await page.route("**/auth/v1/user", (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    sent++;
    return route.fulfill({
      status: 422,
      headers: { "access-control-allow-origin": "*" },
      json: { code: "same_password", message: "New password should be different from the old password." },
    });
  });
  await open(page, "/reset-password");
  await page.getByLabel("New password").fill("not-saved");
  await pressAndExpect(page, page.getByRole("button", { name: /^Sav(e password|ing)$/ }), "after the error");
  await expect(page.getByText(/different from the old/)).toBeVisible();
  expect(sent).toBe(1);
});
