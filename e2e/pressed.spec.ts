import { test, expect, type Locator, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { answerLabel, upload } from "./label";
import { holdSaves, open, pressAndExpect, swipeLeft } from "./press";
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
      json: { error_code: "same_password", msg: "New password should be different from the old password." },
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

/** Opens the add sheet at one of the steps behind its three buttons. */
async function openStep(page: Page, step: "Scan" | "Label" | "Describe") {
  await open(page, SCREENS.log);
  for (const target of OVERLAYS.addsheet.press) await target(page).click();
  const sheet = OVERLAYS.addsheet.area(page);
  // The search takes the focus shortly after the sheet opens.
  await expect(sheet.getByPlaceholder("Search for a food")).toBeFocused();
  await sheet.getByRole("button", { name: step, exact: true }).press("Enter");
  return sheet;
}

test("F-224 a label that has been read hands the focus to its first field", async ({ page }) => {
  await answerLabel(page);
  const sheet = await openStep(page, "Label");
  await upload(page, sheet, "key");
  const name = sheet.getByLabel("Name");
  await expect(name).toHaveValue("Made-up crackers");
  await page.waitForTimeout(500);
  await expect.soft(name, "the first field").toBeFocused({ timeout: 1000 });
  await shot(page, "label-read");
  await page.keyboard.press("Tab");
  await expect.soft(sheet.getByLabel("Calories"), "Tab goes on to the next field").toBeFocused({ timeout: 1000 });
});

test("F-224 a label read after a tap leaves the phone's keyboard down", async ({ page }) => {
  await answerLabel(page);
  const sheet = await openStep(page, "Label");
  await upload(page, sheet, "tap");
  await expect(sheet.getByLabel("Name")).toHaveValue("Made-up crackers");
  await page.waitForTimeout(500);
  // A phone's keyboard would cover the numbers that have to be checked.
  await expect(sheet.locator("input:focus"), "fields with the focus").toHaveCount(0);
});

/** Opens a food sheet with Train as the page before, so that a Back too many shows. */
async function openAfterTrain(page: Page, view: "addsheet" | "foodsave" | "addingredient") {
  const { on, press, area } = OVERLAYS[view];
  const path = SCREENS[on as keyof typeof SCREENS];
  await open(page, SCREENS.train);
  await open(page, path);
  for (const target of press) await target(page).click();
  const sheet = area(page);
  const search = sheet.getByPlaceholder("Search for a food");
  await expect(search).toBeFocused();
  return { sheet, search, path };
}

for (const width of [390, 1440]) {
  test(`F-253 Back in Describe goes to the search and keeps what was typed, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const { sheet, search } = await openAfterTrain(page, "addsheet");
    const describe = sheet.getByRole("button", { name: "Describe", exact: true });
    await describe.click();
    const [description, calories] = [sheet.getByLabel("Description"), sheet.getByLabel("Calories")];
    await description.fill("Three bowls of stew");
    await calories.fill("850");

    await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    await page.waitForTimeout(700);
    await expect(calories, "after Escape and a press outside").toBeVisible();

    await page.goBack();
    await page.waitForTimeout(700);
    await shot(page, `describe-back-${width}`);
    await expect(page, "still on Food").toHaveURL(/\/log$/);
    await expect(search, "the step before").toBeVisible();

    await describe.click();
    await expect(description).toHaveValue("Three bowls of stew");
    await expect(calories).toHaveValue("850");
    await shot(page, `describe-again-${width}`);

    await page.goBack();
    await expect(search).toBeVisible();
    await page.goBack();
    await expect(sheet, "Back on the first step closes the sheet").toBeHidden();
    await expect(page).toHaveURL(/\/log$/);
    await page.goBack();
    await expect(page, "one more Back leaves Food").toHaveURL(/\/train$/);
  });

  test(`F-253 Describe closed or left by its arrow takes no extra Back, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const { sheet, search } = await openAfterTrain(page, "addsheet");
    const describe = sheet.getByRole("button", { name: "Describe", exact: true });
    await describe.click();
    await sheet.getByRole("button", { name: "Back", exact: true }).click();
    await expect(search).toBeVisible();
    await page.waitForTimeout(700);
    await describe.click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/log$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/train$/);
  });
}

for (const view of ["addsheet", "foodsave", "addingredient"] as const) {
  test(`F-253 Back from a label that was read keeps it in ${view}`, async ({ page }) => {
    await answerLabel(page);
    const { sheet, search, path } = await openAfterTrain(page, view);
    const label = sheet.getByRole("button", { name: "Label", exact: true });
    await label.click();
    await upload(page, sheet, "tap");
    const name = sheet.getByLabel("Name");
    await expect(name).toHaveValue("Made-up crackers");
    await name.fill("Corrected crackers");

    await page.goBack();
    await page.waitForTimeout(700);
    await shot(page, `label-back-${view}`);
    await expect(page, "still on the same screen").toHaveURL(new RegExp(`${path}$`));
    await expect(search, "the step before").toBeVisible();
    await label.click();
    await expect(name).toHaveValue("Corrected crackers");

    await sheet.getByRole("button", { name: "Back", exact: true }).click();
    await expect(search).toBeVisible();
    await page.waitForTimeout(700);
    await label.click();
    await expect(sheet.getByText("Photograph the nutrition panel"), "the arrow makes room for a new label").toBeVisible();
  });
}

for (const [width, height] of [[360, 780], [390, 844], [1024, 768]]) {
  test(`F-124 a recipe that is being deleted says so and is sent once at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, SCREENS.recipes);
    const row = page.locator("main li a").filter({ hasText: "Turkey and rice skillet" });
    const other = page.locator("main li a").filter({ hasText: "Soup idea" });
    const question = page.getByRole("alertdialog");
    const { sent, answer } = await holdSaves(page);

    await swipeLeft(page, row);
    await question.getByRole("button", { name: "Delete", exact: true }).dblclick();
    await expect(question).toHaveCount(0);
    // Longer than a double click.
    await page.waitForTimeout(700);
    await expect.soft(row, "while it is deleted").toContainText("Deleting", { timeout: 1000 });
    await expect.soft(row, "while it is deleted").toHaveAttribute("aria-disabled", "true", { timeout: 1000 });
    await expect.soft(other, "another recipe").not.toContainText("Deleting");
    await expect.soft(other, "another recipe").not.toHaveAttribute("aria-disabled", "true");
    await shot(page, `deleting-${width}`);

    await swipeLeft(page, row);
    await page.waitForTimeout(500);
    await expect.soft(question, "asked again").toHaveCount(0, { timeout: 1000 });
    // An answer to the second question would be a second request.
    if (await question.count()) await question.getByRole("button", { name: "Delete", exact: true }).click();
    await page.waitForTimeout(500);
    await row.click({ force: true });
    await page.waitForTimeout(500);
    await expect.soft(page, "pressed while it is deleted").toHaveURL(/\/recipes$/, { timeout: 1000 });

    answer("fail");
    await expect(page.getByText("No connection. Try again.").first()).toBeVisible();
    await page.waitForTimeout(700);
    expect.soft(sent.length, "requests sent").toBe(1);
    await expect(row, "after it failed").toContainText("cal / serving", { timeout: 1000 });
    await expect(row, "after it failed").not.toHaveAttribute("aria-disabled", "true", { timeout: 1000 });
    await swipeLeft(page, row);
    await expect(question, "it can be tried again").toBeVisible();
  });
}

test("F-224 Remove hands the focus to the photo button beside it", async ({ page }) => {
  const sheet = await openStep(page, "Describe");
  await upload(page, sheet, "key");
  const remove = sheet.getByRole("button", { name: "Remove" });
  await pressAndExpect(page, remove, "Upload", sheet.getByRole("button", { name: "Upload" }));
  await expect(remove).toHaveCount(0);
  await shot(page, "photo-removed");
});

test("F-224 a barcode that could not be looked up hands the focus to Try again", async ({ page }) => {
  await page.addInitScript(() => {
    // The same on every PC, with or without a camera.
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("", "NotFoundError"));
  });
  const sheet = await openStep(page, "Scan");
  await sheet.getByLabel("Barcode number").fill("00000000");

  let fail = () => {};
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await new Promise<void>((resolve) => (fail = resolve));
    return route.abort();
  });
  const again = sheet.getByRole("button", { name: "Try again" });
  for (const button of [sheet.getByRole("button", { name: "Look up" }), again]) {
    const pressed = await button.innerText();
    await pressAndExpect(page, button, `while looking up, after ${pressed}`, sheet.getByText("Looking up that barcode"));
    if (pressed === "Look up") await shot(page, "barcode-looking-up");
    fail();
    await expect(sheet.getByText("No connection. Try again.")).toBeVisible();
    await page.waitForTimeout(500);
    await expect.soft(again, `after ${pressed} has failed`).toBeFocused({ timeout: 1000 });
  }
  await shot(page, "barcode-failed");
});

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

/** Searches a catalog with the keyboard and has it find the given foods. */
async function searchCatalog(page: Page, sheet: Locator, catalog: string, hits: object[]) {
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    // One letter is answered with an empty list, without asking the catalog over the internet.
    const response = await route.fetch({ postData: '["c"]' });
    const body = await response.text();
    expect(body, "the answer to one letter").toContain('"hits":[]');
    const headers = response.headers();
    delete headers["content-length"];
    delete headers["content-encoding"];
    const list = JSON.stringify(hits);
    return route.fulfill({ status: response.status(), headers, body: body.replace('"hits":[]', `"hits":${list}`) });
  });
  await sheet.getByRole("button", { name: `Search ${catalog}` }).press("Enter");
}

for (const { catalog, hits } of CATALOGS) {
  for (const found of ["results", "nothing"]) {
    test(`F-215 Search ${catalog} that finds ${found} hands the focus to its answer`, async ({ page }) => {
      const { sheet } = await openSearch(page, "addsheet");
      await searchCatalog(page, sheet, catalog, found === "results" ? hits : []);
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

  test(`F-225 a result of ${catalog} that cannot be added keeps the focus`, async ({ page }) => {
    const { sheet } = await openSearch(page, "addsheet");
    await searchCatalog(page, sheet, catalog, hits);
    const result = sheet.getByRole("button", { name: "Made-up food one" });
    const other = sheet.getByRole("button", { name: "Made-up food two" });
    await expect(result).toBeVisible();

    let sent = 0;
    let fail = () => {};
    await page.unroute("**/*");
    await page.route("**/*", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      sent++;
      await new Promise<void>((resolve) => (fail = resolve));
      return route.abort();
    });
    const picture = catalog.split(" ")[0].toLowerCase();

    await pressAndExpect(page, result, "while it is being added");
    await expect.soft(result, "the pressed result").toBeDisabled();
    await expect.soft(other, "the other result").toBeDisabled();
    await shot(page, `${picture}-adding`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    expect.soft(sent, "requests after a second press").toBe(1);

    fail();
    await expect(page.getByText("No connection. Try again.")).toBeVisible();
    await page.waitForTimeout(500);
    await expect.soft(result, "after it has failed").toBeFocused({ timeout: 1000 });
    await expect.soft(result, "after it has failed").toBeEnabled();
    await shot(page, `${picture}-failed`);
    await page.keyboard.press("Enter");
    await expect.soft.poll(() => sent, { message: "requests after trying again", timeout: 2000 }).toBe(2);
    fail();
  });
}
