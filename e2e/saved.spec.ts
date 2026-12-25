import { test, expect, type Locator, type Page } from "./test";
import { contrastOf } from "../scripts/fix/measure/contrast.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { holdSaves, open, pressAndExpect, swipeLeft } from "./press";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];

test.beforeEach(async ({ page }) => {
  for (const helper of Object.values(paint)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
});

test("F-207 Pin keeps the focus on a lift's page", async ({ page }) => {
  await open(page, SCREENS.exercise);
  const pin = page.locator("main header button[aria-pressed]");
  const was = await pin.getAttribute("aria-pressed");
  for (const state of [was === "true" ? "false" : "true", was!]) {
    await pressAndExpect(page, pin, `pinned: ${state}`);
    await expect(pin).toHaveAttribute("aria-pressed", state);
  }
});

const SAVES = [
  { view: "recipe", field: "Servings", button: /^(Save changes|Saving|Saved)$/, done: "Saved recipe" },
  { view: "goals", field: "Daily calories", button: /^(Save|Saving)$/, done: "Goals saved" },
] as const;

for (const { view, field, button, done } of SAVES) {
  test(`F-207 the save button of ${view} keeps the focus and still shows it`, async ({ page }) => {
    await open(page, SCREENS[view]);
    await page.addStyleTag({ content: "*{transition:none!important}" });
    const input = page.getByLabel(field, { exact: true });
    const save = page.locator("main").getByRole("button", { name: button });
    const was = await input.inputValue();
    let sent = 0;
    page.on("request", (request) => {
      if (request.method() === "POST") sent++;
    });

    // The second round puts the old value back.
    for (const value of [String(Number(was) + 1), was]) {
      await input.fill(value);
      // Profile settles the macros when the field is left.
      await input.blur();
      await expect(save).toBeEnabled();
      const before = sent;
      await pressAndExpect(page, save, `saved ${value}`);
      expect(sent, "it was saved").toBeGreaterThan(before);
      await expect(page.getByText(done).first()).toBeVisible();
      await expect.soft(save).toBeDisabled();
    }

    for (const theme of THEMES) {
      await page.evaluate(
        ([all, name]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(name as string);
        },
        [THEMES, theme] as const,
      );
      await shot(page, `${view}-saved-${theme}`, save);
      const look = await save.evaluate((el) => {
        const { behind, ringsOf } = globalThis as unknown as typeof paint;
        const cs = getComputedStyle(el);
        const gap = cs.outlineStyle === "none" ? 0 : parseFloat(cs.outlineOffset);
        return { opacity: behind(el).opacity, rings: ringsOf(el), gap, shadow: cs.boxShadow };
      });
      // The ring is as dark as the button, so without a gap the two would look like one block.
      expect.soft(look.gap, `${theme}: gap between button and ring`).toBeGreaterThan(0);
      expect.soft(look.shadow, `${theme}: nothing is drawn in the gap`).not.toMatch(/ [1-9]\d*px( inset)?(,|$)/);
      expect.soft(look.opacity, `${theme}: looks switched off`).toBeLessThanOrEqual(0.7);
      const strongest = Math.max(0, ...look.rings.map((ring) => contrastOf(ring)));
      expect.soft(strongest, `${theme}: focus ring`).toBeGreaterThanOrEqual(3);
    }

    const before = sent;
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await page.waitForTimeout(500);
    expect.soft(sent, "nothing is sent while it is switched off").toBe(before);
  });
}

for (const { view, field, button, done } of SAVES) {
  test(`F-246 edits on ${view} do not come back once they are saved, or over what was saved elsewhere`, async ({ page, context }) => {
    const input = (on: Page) => on.locator("main:not([aria-busy])").getByLabel(field, { exact: true });
    const save = async (on: Page, value: string) => {
      await input(on).fill(value);
      await input(on).blur();
      await on.locator("main").getByRole("button", { name: button }).click();
      await expect(on.getByText(done).first()).toBeVisible();
    };
    const back = page.getByText("Your unsaved changes are back");

    await open(page, SCREENS[view]);
    const was = await input(page).inputValue();
    const [first, second, third] = [1, 2, 3].map((more) => String(Number(was) + more));

    await save(page, first);
    await open(page, SCREENS[view]);
    await page.waitForTimeout(500);
    await expect(input(page), "after saving").toHaveValue(first);
    await expect(back, "after saving").toHaveCount(0);

    // Typed again after a save, and kept from there on.
    await input(page).fill(second);
    await open(page, SCREENS[view]);
    await expect.soft(input(page), "typed after a save").toHaveValue(second, { timeout: 3000 });

    const other = await context.newPage();
    await open(other, SCREENS[view]);
    await save(other, third);
    await open(page, SCREENS[view]);
    await page.waitForTimeout(500);
    await expect(input(page), "saved elsewhere").toHaveValue(third);
    await expect(back, "saved elsewhere").toHaveCount(0);

    await save(page, was);
  });
}

test("F-124 a recipe says that it is being deleted until it is gone", async ({ page }) => {
  const name = "Made-up recipe to delete";
  await open(page, SCREENS.recipes);
  await page.getByRole("button", { name: "New recipe" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(/\/recipes\/.+/);

  await open(page, SCREENS.recipes);
  const row = page.locator("main li a").filter({ hasText: name });
  await expect(row).toHaveCount(1);
  const { answer } = await holdSaves(page);
  await swipeLeft(page, row);
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect.soft(row, "while it is deleted").toContainText("Deleting", { timeout: 2000 });

  // A row that is back on for a moment could be opened or deleted again.
  await page.evaluate((wanted) => {
    const seen = ((globalThis as unknown as { seen: string[] }).seen = []) as string[];
    const look = () => {
      const row = [...document.querySelectorAll("main li a")].find((link) => link.textContent!.includes(wanted));
      if (row) seen.push(row.getAttribute("aria-disabled") ?? "on");
      requestAnimationFrame(look);
    };
    look();
  }, name);
  answer("save");
  await expect(row, "deleted").toHaveCount(0);
  const seen = await page.evaluate(() => [...new Set((globalThis as unknown as { seen: string[] }).seen)]);
  expect(seen, "states of the row until it went").toEqual(["true"]);

  await open(page, SCREENS.recipes);
  await expect(row, "after a reload").toHaveCount(0);
});

test("F-254 a food's edits do not come back once they are saved", async ({ page }) => {
  const sheet = page.getByRole("dialog");
  const name = sheet.getByLabel("Name", { exact: true });
  const reach = async (food: string) => {
    await page.locator("main li button").filter({ hasText: food }).first().click();
    await page.waitForTimeout(600);
  };
  const rename = async (to: string) => {
    await name.fill(to);
    await sheet.getByRole("button", { name: "Save changes" }).click();
    await expect(sheet).toHaveCount(0);
  };
  await open(page, SCREENS.foods);
  await reach("Plain Greek yogurt");
  const was = await name.inputValue();
  await name.fill("Typed and closed");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await page.waitForTimeout(500);
  await reach(was);
  await expect.soft(name, "closed by accident").toHaveValue("Typed and closed", { timeout: 2000 });

  await rename("Renamed yogurt");
  await open(page, SCREENS.foods);
  await reach("Renamed yogurt");
  await expect(name, "after saving").toHaveValue("Renamed yogurt");
  await expect(sheet.getByText("Your unsaved changes are back")).toHaveCount(0);
  await rename(was);
});

test("F-254 a described food does not come back once it is added", async ({ page }) => {
  const sheet = page.getByRole("dialog");
  const field = (name: string) => sheet.getByLabel(name, { exact: true });
  const describe = async () => {
    await page.getByRole("button", { name: /^Add food to/ }).first().click();
    await expect(sheet.getByPlaceholder("Search for a food")).toBeFocused();
    await sheet.getByRole("button", { name: "Describe", exact: true }).click();
  };
  const entry = page.locator("main li button.text-left").filter({ hasText: "Made-up stew" });
  await open(page, SCREENS.log);
  await describe();
  await field("Name").fill("Made-up stew");
  await field("Calories").fill("300");
  await open(page, SCREENS.log);
  await describe();
  await expect.soft(field("Name"), "after a reload").toHaveValue("Made-up stew", { timeout: 2000 });

  await field("Name").fill("Made-up stew");
  await field("Calories").fill("300");
  await field("Calories").blur();
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  await expect(sheet.getByPlaceholder("Search for a food")).toBeVisible();
  await open(page, SCREENS.log);
  await describe();
  await expect(field("Name"), "after adding it").toHaveValue("");
  await expect(field("Calories")).toHaveValue("");

  await open(page, SCREENS.log);
  await entry.first().click();
  await sheet.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(entry).toHaveCount(0);
  // The delete is sent only once the message with Undo has closed.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(8000);
  await open(page, SCREENS.log);
  await expect(entry, "deleted again").toHaveCount(0);
});

test.describe("an entry whose amount and day both change", () => {
  // A phone opens a picker; only a desktop lets the day be typed.
  test.use({ isMobile: false, hasTouch: false });

  // Whether the year comes first or last depends on the computer.
  let yearFirst = false;
  test.beforeEach(async ({ page }) => {
    await page.setContent('<input type="date" value="2020-05-05">');
    await page.locator("input").focus();
    await page.keyboard.press("ArrowUp");
    yearFirst = (await page.locator("input").inputValue()).startsWith("2021");
  });

  const onDay = (date: string) => `${SCREENS.log}?date=${date}`;
  const sheetOf = (page: Page) => page.getByRole("dialog");
  const amountOf = (page: Page) => sheetOf(page).getByLabel(/^Amount in/);
  const dayOf = (page: Page) => sheetOf(page).getByLabel("Day", { exact: true });
  const saveOf = (page: Page) => sheetOf(page).getByRole("button", { name: "Save", exact: true });

  async function edit(page: Page, row: Locator) {
    await row.click();
    // The sheet slides in, and a field takes the focus a moment later.
    await page.waitForTimeout(700);
    await sheetOf(page).getByRole("button", { name: "Edit amount" }).click();
    return { amount: await amountOf(page).inputValue(), day: await dayOf(page).inputValue() };
  }

  const firstRow = (page: Page) => page.locator("main li button.text-left").first();
  const rowWith = (page: Page, amount: string) =>
    page.locator("main li button.text-left").filter({ hasText: `${amount} ` });

  /** Types the day of the month with the keyboard, and gives back the date it makes. */
  async function typeDay(page: Page, stored: string, keys: string) {
    await dayOf(page).focus();
    for (let part = 0; part < (yearFirst ? 2 : 1); part++) await page.keyboard.press("ArrowRight");
    await page.keyboard.type(keys, { delay: 60 });
    const meant = stored.replace(/\d+$/, keys);
    await expect(dayOf(page), "typed").toHaveValue(meant);
    return meant;
  }

  async function putBack(page: Page, on: string, odd: string, was: { amount: string; day: string }) {
    await open(page, onDay(on));
    await edit(page, rowWith(page, odd));
    if (on !== was.day) {
      await dayOf(page).fill(was.day);
      await expect(sheetOf(page)).toHaveCount(0);
      await open(page, onDay(was.day));
      await edit(page, rowWith(page, odd));
    }
    await amountOf(page).fill(was.amount);
    await saveOf(page).click();
    await expect(sheetOf(page)).toHaveCount(0);
  }

  test("F-244 a typed amount stays in the sheet when another day is chosen, and can still be saved", async ({ page }) => {
    await open(page, SCREENS.log);
    const was = await edit(page, firstRow(page));
    const other = was.day.replace(/\d+$/, "14");
    await amountOf(page).fill("1.37");
    await dayOf(page).fill(other);
    await expect(page.getByText(/^Moved to /)).toBeVisible();
    // Longer than the sheet takes to slide away.
    await page.waitForTimeout(700);
    await shot(page, "day-chosen", amountOf(page));
    await expect(amountOf(page), "after the move").toHaveValue("1.37", { timeout: 1000 });
    await expect(dayOf(page), "after the move").toHaveValue(other);
    await saveOf(page).click();
    await expect(sheetOf(page), "after Save").toHaveCount(0);

    await open(page, onDay(other));
    await expect(rowWith(page, "1.37"), "what is stored").toHaveCount(1);
    await putBack(page, other, "1.37", was);
  });

  test("F-244 Save sends a typed amount together with a day that was just typed", async ({ page }) => {
    await open(page, SCREENS.log);
    const was = await edit(page, firstRow(page));
    await amountOf(page).fill("1.38");
    const other = await typeDay(page, was.day, "15");
    await saveOf(page).click();
    await expect(sheetOf(page), "after Save").toHaveCount(0);
    await expect(page.getByText(/^Moved to /)).toBeVisible();

    await open(page, onDay(other));
    await expect(rowWith(page, "1.38"), "what is stored").toHaveCount(1);
    await putBack(page, other, "1.38", was);
  });

  test("F-244 a typed amount and the focus stay when a typed day is sent after a pause", async ({ page }) => {
    await open(page, SCREENS.log);
    const was = await edit(page, firstRow(page));
    await amountOf(page).fill("1.39");
    const other = await typeDay(page, was.day, "16");
    await expect(page.getByText(/^Moved to /)).toBeVisible();
    await page.waitForTimeout(700);
    await expect(amountOf(page), "after the move").toHaveValue("1.39", { timeout: 1000 });
    await expect.soft(dayOf(page), "after the move").toBeFocused();
    await expect(dayOf(page), "after the move").toHaveValue(other);
    await saveOf(page).click();
    await expect(sheetOf(page), "after Save").toHaveCount(0);
    await putBack(page, other, "1.39", was);
  });

  test("F-244 a new day still closes the sheet when the amount was not changed", async ({ page }) => {
    await open(page, SCREENS.log);
    const was = await edit(page, firstRow(page));
    const other = was.day.replace(/\d+$/, "13");
    const name = await sheetOf(page).getByRole("heading", { level: 2 }).last().innerText();
    await dayOf(page).fill(other);
    await expect(sheetOf(page)).toHaveCount(0);

    await open(page, onDay(other));
    const moved = page.locator("main li button.text-left").filter({ hasText: name }).last();
    await moved.click();
    await page.waitForTimeout(700);
    await dayOf(page).fill(was.day);
    await expect(sheetOf(page)).toHaveCount(0);
  });

  test("F-244 a typed amount stays when neither it nor the typed day can be saved", async ({ page }) => {
    await open(page, SCREENS.log);
    const was = await edit(page, firstRow(page));
    await page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));
    await amountOf(page).fill("1.36");
    await typeDay(page, was.day, "15");
    const sent = page.waitForRequest((request) => (request.postData() ?? "").includes("1.36"), { timeout: 3000 });
    await saveOf(page).click();
    await sent;
    await expect(page.getByText("No connection. Try again.").first()).toBeVisible();
    await expect(amountOf(page)).toHaveValue("1.36");
  });
});

for (const online of [true, false]) {
  const state = online ? "that is saved" : "that cannot be saved";
  test(`F-215 the amount of an ingredient ${state} leaves the keyboard focus alone`, async ({ page }) => {
    await open(page, SCREENS.recipe);
    const amount = page.getByLabel(/^Amount of /).first();
    const remove = page.locator("main").getByRole("button", { name: /^Remove / }).first();
    const was = await amount.inputValue();
    const other = String(Number(was) + 1);
    let sent = 0;
    await page.route("**/*", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      sent++;
      // Slow enough for the next key to come while it is still saving.
      await new Promise((done) => setTimeout(done, 400));
      return online ? route.continue() : route.abort();
    });

    await amount.fill(other);
    await page.keyboard.press("Tab");
    await expect.soft(remove, "Tab after a change").toBeFocused({ timeout: 300 });
    await page.waitForTimeout(1500);
    await expect.soft(remove, "Tab after a change, once it is answered").toBeFocused();
    expect(sent, "one request").toBe(1);
    await expect(amount).toHaveValue(online ? other : was);

    await amount.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    await expect.soft(amount, "Enter without a change").toBeFocused();
    expect(sent, "nothing new to save").toBe(1);

    await amount.fill(online ? was : other);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1500);
    await expect.soft(amount, "Enter after a change").toBeFocused();
    expect(sent, "two requests").toBe(2);
    await expect(amount).toHaveValue(was);
    await shot(page, `amount-${online ? "saved" : "failed"}`, amount);

    if (online) {
      // Changed back before the first answer: the last amount typed is the one that counts.
      await amount.fill(other);
      await page.keyboard.press("Enter");
      await amount.fill(was);
      await page.keyboard.press("Tab");
      await page.waitForTimeout(2500);
      expect(sent, "four requests").toBe(4);
    }
    await page.unrouteAll();
    await page.reload({ waitUntil: "networkidle" });
    await expect(amount, "what is stored").toHaveValue(was);
  });
}
