import { test, expect, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open, pressAndExpect } from "./press";
import { shot } from "./shots";

/** Opens a food sheet and searches it for chicken. */
async function openSearch(page: Page, view: "addsheet" | "foodsave" | "addingredient") {
  const { on, press, area } = OVERLAYS[view];
  await open(page, SCREENS[on as keyof typeof SCREENS]);
  for (const target of press) await target(page).click();
  const sheet = area(page);
  const field = sheet.getByPlaceholder("Search for a food");
  // The field takes the focus shortly after the sheet opens, which would undo a quicker press.
  await expect(field).toBeFocused();
  await field.fill("chicken");
  return { sheet, field };
}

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

for (const view of ["addsheet", "foodsave", "addingredient"] as const) {
  test(`F-215 Enter in the food search of ${view} moves the focus to the results`, async ({ page }) => {
    const { sheet, field } = await openSearch(page, view);
    await field.press("Enter");
    await page.waitForTimeout(500);
    // A phone's keyboard shows for as long as the field has the focus.
    await expect.soft(sheet.getByRole("region", { name: "Results" }), "the results").toBeFocused();
    await shot(page, `${view}-enter`);
    await page.keyboard.press("Tab");
    await expect.soft(sheet.locator("li button").first(), "Tab goes on to the first result").toBeFocused();
  });
}

const CATALOGS = [
  {
    catalog: "Health Canada",
    hits: [
      { code: 1, description: "Made-up food one" },
      { code: 2, description: "Made-up food two" },
    ],
  },
  {
    catalog: "Open Food Facts",
    hits: [
      { barcode: "1", name: "Made-up food one", kcal: 100, unit: "g" },
      { barcode: "2", name: "Made-up food two", kcal: 200, unit: "g" },
    ],
  },
];

for (const { catalog, hits } of CATALOGS) {
  for (const found of ["results", "nothing"]) {
    test(`F-215 Search ${catalog} that finds ${found} hands the focus to its answer`, async ({ page }) => {
      const { sheet } = await openSearch(page, "addsheet");
      await page.route("**/*", async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        // One letter is answered with an empty list, without asking the catalog over the internet.
        const response = await route.fetch({ postData: '["c"]' });
        const body = await response.text();
        expect(body, "the answer to one letter").toContain('"hits":[]');
        const headers = response.headers();
        delete headers["content-length"];
        delete headers["content-encoding"];
        const list = JSON.stringify(found === "results" ? hits : []);
        return route.fulfill({ status: response.status(), headers, body: body.replace('"hits":[]', `"hits":${list}`) });
      });
      await sheet.getByRole("button", { name: `Search ${catalog}` }).press("Enter");
      const text = found === "results" ? "Made-up food one" : "Nothing in ";
      const answer = sheet.getByText(text);
      await expect(answer).toBeVisible();
      await page.waitForTimeout(500);
      await expect.soft(sheet.locator(":focus"), "what has the focus").toContainText(text, { timeout: 1000 });
      await expect.soft(answer, "the answer").toBeInViewport({ ratio: 1 });
      await shot(page, `${catalog.split(" ")[0].toLowerCase()}-${found}`);
      if (found === "nothing") return;
      await page.keyboard.press("Tab");
      await expect.soft(sheet.getByRole("button", { name: "Made-up food two" }), "Tab goes on to the next result").toBeFocused();
    });
  }
}
