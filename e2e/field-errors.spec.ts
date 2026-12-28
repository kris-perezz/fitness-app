import { test, expect, type Locator, type Page } from "./test";
import { collectTexts, contrastOf, tooFaint } from "../scripts/fix/measure/contrast.mjs";
import { MESSAGES, OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { answerLabel, upload } from "./label";
import { open } from "./press";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
const AMOUNT = "Amount must be a number above 0";

type Opener = { on: string; press: ((page: Page) => { click: () => Promise<void> })[]; area: (page: Page) => Locator };
type Refusal = { field: string | RegExp; values: string[]; message: string; fine: string };

test.use({ isMobile: true, hasTouch: true });

// Nothing here is ever saved: a write that gets through would change the data of every other test.
test.beforeEach(async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
  await page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));
});

// Closing the page leaves its field, which saves an ingredient's amount too late to be held back.
test.afterEach(async ({ page }) => {
  await page.goto("about:blank");
});

const inSheet = (name: string) => (page: Page) => page.getByRole("dialog").getByRole("button", { name, exact: true });
// The ingredient sheet lists no food until something is typed.
const searchFood = (page: Page) => ({
  click: () => page.getByRole("dialog").getByPlaceholder("Search for a food").fill("Plain Greek yogurt"),
});
const firstFood = (page: Page) => page.getByRole("dialog").locator("[data-slot=item]").filter({ visible: true }).first();
const main = (page: Page) => page.locator("main:not([aria-busy])");

async function reach(page: Page, { on, press, area }: Opener) {
  await open(page, SCREENS[on as keyof typeof SCREENS]);
  for (const target of press) await target(page).click();
  const place = area(page);
  await place.waitFor();
  // The sheet slides in, and a field takes the focus a moment later.
  await page.waitForTimeout(700);
  return place;
}

/** By its label, or by its id where the label depends on the food. */
const input = (place: Locator, field: string | RegExp) =>
  field === "#qty" ? place.locator(field) : place.getByLabel(field, { exact: true });

async function expectRefused(place: Locator, field: string | RegExp, message: string, when: string) {
  await expect.soft(place.getByRole("alert"), when).toHaveText([message], { timeout: 1000 });
  await expect.soft(input(place, field), when).toHaveAttribute("aria-invalid", "true", { timeout: 1000 });
  await expect.soft(input(place, field), when).toHaveAccessibleDescription(message, { timeout: 1000 });
}

const FORMS: Record<string, Opener & { button: string | RegExp; refused: Refusal[]; blank: [string | RegExp, string][] }> = {
  "the amount of an entry": {
    ...OVERLAYS.entrydrawer,
    press: [...OVERLAYS.entrydrawer.press, inSheet("Edit amount")],
    button: "Save",
    refused: [{ field: /^Amount in/, values: ["0", "-1", "abc"], message: AMOUNT, fine: "2" }],
    blank: [[/^Amount in/, "Enter an amount"]],
  },
  "the amount of a food": {
    ...OVERLAYS.addsheet,
    press: [...OVERLAYS.addsheet.press, firstFood],
    button: "Add",
    refused: [{ field: "#qty", values: ["0", "-1", "abc"], message: AMOUNT, fine: "2" }],
    blank: [["#qty", "Enter an amount"]],
  },
  "the amount of a new ingredient": {
    ...OVERLAYS.addingredient,
    press: [...OVERLAYS.addingredient.press, searchFood, firstFood],
    button: "Add ingredient",
    refused: [{ field: /^Amount/, values: ["0", "-1", "abc"], message: AMOUNT, fine: "2" }],
    blank: [[/^Amount/, "Enter an amount"]],
  },
  "a recipe": {
    on: "recipe",
    press: [],
    area: main,
    button: "Save changes",
    refused: [
      { field: "Servings", values: ["0", "-2", "abc"], message: "Servings must be a number above 0", fine: "77" },
      { field: "Cooked weight (g)", values: ["0", "-2", "abc"], message: "Cooked weight must be a number above 0", fine: "" },
    ],
    blank: [
      ["Name", "Enter a name"],
      ["Servings", "Enter the servings"],
    ],
  },
  "a new recipe": {
    ...OVERLAYS.newrecipe,
    button: "Create",
    refused: [],
    blank: [["What is the dish called?", "Enter a name"]],
  },
  "a weigh-in": {
    ...OVERLAYS.weighin,
    button: "Save",
    refused: [{ field: /^Weight in/, values: ["0", "-1", "abc"], message: "Weight must be a number above 0", fine: "150" }],
    blank: [[/^Weight in/, "Enter a weight"]],
  },
  "a described food": {
    ...OVERLAYS.addsheet,
    press: [...OVERLAYS.addsheet.press, inSheet("Describe")],
    button: "Add",
    refused: [
      { field: "Calories", values: ["-1", "abc", "20001"], message: "Calories must be a number from 0 to 20,000", fine: "300" },
      { field: "Protein (g)", values: ["-1", "abc", "5001"], message: "Protein must be a number from 0 to 5,000 g", fine: "" },
      { field: "Sodium (mg)", values: ["-1", "100001"], message: "Sodium must be a number from 0 to 100,000 mg", fine: "" },
      { field: "Name", values: ["n".repeat(201)], message: "Name must be 200 characters or fewer", fine: "Stew" },
    ],
    blank: [
      ["Name", "Enter a name"],
      ["Calories", "Enter the calories"],
    ],
  },
  "a food that is corrected": {
    on: "foods",
    press: [(page) => page.getByRole("button", { name: "Corner cafe grilled" })],
    area: (page) => page.getByRole("dialog"),
    button: "Save changes",
    refused: [
      { field: /^How much one/, values: ["0", "-1", "abc"], message: "This must be a number above 0", fine: "" },
      { field: "Calories", values: ["-1", "abc"], message: "Calories must be a number, 0 or more", fine: "300" },
      { field: "Fat (g)", values: ["-1", "abc"], message: "Fat must be a number, 0 or more", fine: "" },
    ],
    blank: [["Name", "Enter a name"]],
  },
  "the goals": {
    on: "goals",
    press: [],
    area: main,
    button: "Save",
    refused: [],
    blank: [],
  },
};

for (const [name, { button, refused, blank, ...opener }] of Object.entries(FORMS)) {
  if (refused.length + blank.length === 0) continue;
  test(`F-036 ${name} says beside the field what is wrong with it`, async ({ page }) => {
    const place = await reach(page, opener);
    const save = place.getByRole("button", { name: button, exact: true });
    await expect.soft(place.getByRole("alert"), "nothing is wrong before anything was typed").toHaveCount(0);

    // What every other field needs before the button can go on.
    for (const { field, fine } of refused) await input(place, field).fill(fine);
    for (const [field] of blank) {
      if (!refused.some((r) => String(r.field) === String(field))) await input(place, field).fill("Something");
    }
    // A described food shows its button only while no field has the focus.
    const leave = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await leave();
    await expect.soft(save, "with everything filled in").toBeEnabled();
    await expect.soft(place.getByRole("alert"), "with everything filled in").toHaveCount(0);

    for (const { field, values, message, fine } of refused) {
      for (const value of values) {
        await input(place, field).fill(value);
        await expectRefused(place, field, message, `${field}: ${value.slice(0, 10)}`);
        await leave();
        await expect.soft(save,`${field}: ${value.slice(0, 10)}`).toBeDisabled({ timeout: 1000 });
      }
      await shot(page, `${name.replaceAll(" ", "-")}-${String(field).replace(/\W+/g, "").slice(0, 12)}`, input(place, field));
      await input(place, field).fill(fine);
      await expect.soft(place.getByRole("alert"), `${field}: repaired`).toHaveCount(0);
    }

    for (const [field, message] of blank) {
      const was = await input(place, field).inputValue();
      await input(place, field).fill("");
      await expect.soft(place.getByRole("alert"), `${field}: emptied to type again`).toHaveCount(0);
      await input(place, field).blur();
      await expectRefused(place, field, message, `${field}: left blank`);
      await input(place, field).fill(was);
      await expect.soft(place.getByRole("alert"), `${field}: filled in again`).toHaveCount(0);
    }
  });
}

test("F-036 Enter in an empty New recipe says what is missing", async ({ page }) => {
  const sheet = await reach(page, OVERLAYS.newrecipe);
  await sheet.getByRole("textbox").press("Enter");
  await expectRefused(sheet, "What is the dish called?", "Enter a name", "Enter");
});

test("F-036 an ingredient keeps a wrong amount on screen and says why it is not saved", async ({ page }) => {
  await open(page, SCREENS.recipe);
  let sent = 0;
  page.on("request", (request) => {
    if (request.method() === "POST") sent++;
  });
  const amount = page.getByLabel(/^Amount of /).first();
  const row = page.locator("main li").filter({ has: page.getByLabel(/^Amount of /) }).first();
  const was = await amount.inputValue();
  for (const [value, message] of [["", "Enter an amount"], ["abc", AMOUNT], ["0", AMOUNT], ["-5", AMOUNT]]) {
    await amount.fill(value);
    await amount.blur();
    await expect.soft(amount, `"${value}" stays`).toHaveValue(value, { timeout: 1000 });
    await expectRefused(row, /^Amount of /, message, `"${value}"`);
  }
  await shot(page, "ingredient-amount", amount);
  await amount.fill(was);
  await amount.blur();
  await expect.soft(row.getByRole("alert")).toHaveCount(0);
  expect(sent, "requests").toBe(0);
});

test("F-036 an amount too large for one entry is refused beside the field", async ({ page }) => {
  const sheet = await reach(page, { ...OVERLAYS.addsheet, press: [...OVERLAYS.addsheet.press, firstFood] });
  await sheet.locator("#qty").fill("99999");
  await expect.soft(sheet.getByRole("alert")).toHaveText([/^Too much for one entry, which holds up to /], { timeout: 1000 });
  await expect.soft(sheet.getByRole("button", { name: "Add", exact: true })).toBeDisabled({ timeout: 1000 });
});

test("F-036 a day that has not happened is refused beside the field", async ({ page }) => {
  const sheet = await reach(page, OVERLAYS.entrydrawer);
  await sheet.getByLabel("Day").fill("2030-01-01");
  await expectRefused(sheet, "Day", "Pick a day up to today", "a day in the future");
});

test("F-237 a refused day stays in the field with its message until a day that is fine is chosen", async ({ page }) => {
  const sheet = await reach(page, OVERLAYS.entrydrawer);
  const day = sheet.getByLabel("Day");
  const stored = await day.inputValue();
  const expectFine = async (when: string) => {
    await expect.soft(sheet.getByRole("alert"), when).toHaveCount(0, { timeout: 1000 });
    await expect.soft(day, when).not.toHaveAttribute("aria-invalid", "true", { timeout: 1000 });
  };

  for (const [fine, when] of [[stored, "the stored day"], ["2025-03-04", "an earlier day"]]) {
    await day.fill("2030-01-01");
    await expectRefused(sheet, "Day", "Pick a day up to today", `before ${when}`);
    await expect.soft(day, `before ${when}`).toHaveValue("2030-01-01", { timeout: 1000 });
    await day.blur();
    await expect.soft(day, `left, before ${when}`).toHaveValue("2030-01-01", { timeout: 1000 });
    await expectRefused(sheet, "Day", "Pick a day up to today", `left, before ${when}`);
    await shot(page, "day-refused", day);
    await day.fill(fine);
    await expectFine(when);
    // The move itself never reaches the server here, so the entry keeps its day.
    await expect.soft(day, when).toHaveValue(stored, { timeout: 5000 });
  }
  await shot(page, "day-fine", day);

  await day.fill("2030-01-01");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  // The sheet slides out before it can open again.
  await page.waitForTimeout(700);
  for (const target of OVERLAYS.entrydrawer.press) await target(page).click();
  await expect.soft(day, "opened again").toHaveValue(stored);
  await expectFine("opened again");
});

test.describe("with a keyboard", () => {
  // A phone opens a picker; only a desktop lets the month, the day and the year be typed.
  test.use({ isMobile: false, hasTouch: false });

  test("F-237 a refused day can be repaired by typing another year", async ({ page }) => {
    // Whether the year comes first or last depends on the computer.
    await page.setContent('<input type="date" value="2020-05-05">');
    await page.locator("input").focus();
    await page.keyboard.press("ArrowUp");
    const yearFirst = (await page.locator("input").inputValue()).startsWith("2021");

    const sheet = await reach(page, OVERLAYS.entrydrawer);
    const day = sheet.getByLabel("Day");
    const stored = await day.inputValue();
    const typeYear = async (year: string) => {
      await day.focus();
      // Not day.press, which would go back to the first part each time.
      for (let part = 0; part < (yearFirst ? 0 : 2); part++) await page.keyboard.press("ArrowRight");
      await page.keyboard.type(year, { delay: 60 });
    };

    await typeYear("2030");
    await expect.soft(day, "a year to come").toHaveValue(stored.replace(/^\d+/, "2030"), { timeout: 1000 });
    await expectRefused(sheet, "Day", "Pick a day up to today", "a year to come");

    await day.blur();
    await typeYear("20");
    await expect.soft(sheet.getByRole("alert"), "half a year").toHaveCount(0, { timeout: 1000 });
    await day.blur();
    await expect.soft(day, "left half typed").toHaveValue(stored, { timeout: 1000 });

    const moved = page.waitForRequest((request) => /"date":"2025-/.test(request.postData() ?? ""), { timeout: 5000 });
    moved.catch(() => {});
    await typeYear("2025");
    expect.soft(await moved.then((r) => r.postData(), () => null), "the move that was asked for").toContain(
      stored.replace(/^\d+/, "2025"),
    );
    await expect.soft(sheet.getByRole("alert"), "a year that is fine").toHaveCount(0, { timeout: 1000 });
  });

  /** Opens the sheet with the day ready to type in, and notes each day the entry is asked to move to. */
  async function openDay(page: Page, part: "month" | "day") {
    // Whether the year comes first or last depends on the computer.
    await page.setContent('<input type="date" value="2020-05-05">');
    await page.locator("input").focus();
    await page.keyboard.press("ArrowUp");
    const yearFirst = (await page.locator("input").inputValue()).startsWith("2021");

    const asked: string[] = [];
    page.on("request", (request) => {
      const date = /"date":"([\d-]+)"/.exec(request.postData() ?? "")?.[1];
      if (date) asked.push(date);
    });
    const sheet = await reach(page, OVERLAYS.entrydrawer);
    const day = sheet.getByLabel("Day");
    const stored = await day.inputValue();
    await day.focus();
    const before = (yearFirst ? 1 : 0) + (part === "day" ? 1 : 0);
    for (let i = 0; i < before; i++) await page.keyboard.press("ArrowRight");
    return { sheet, day, asked, stored };
  }

  const TYPED = {
    "a day of two digits": { part: "day", keys: "15", meant: (stored: string) => stored.replace(/\d+$/, "15") },
    "a month and a day": { part: "month", keys: "1105", meant: (stored: string) => stored.replace(/-.*$/, "-11-05") },
  } as const;
  for (const [name, { part, keys, meant }] of Object.entries(TYPED)) {
    test(`F-241 ${name} can be typed without moving the entry on the way`, async ({ page }) => {
      const { day, asked, stored } = await openDay(page, part);
      await page.keyboard.type(keys, { delay: 250 });
      await expect.soft(day, "typed to the end").toHaveValue(meant(stored), { timeout: 1000 });
      await shot(page, name.replaceAll(" ", "-"), day);
      await expect.poll(() => asked.length, { timeout: 5000 }).toBeGreaterThan(0);
      // Long enough for a second move to follow the first.
      await page.waitForTimeout(2000);
      expect(asked, "the days the entry was asked to move to").toEqual([meant(stored)]);
    });
  }

  const SENT_BY = {
    Enter: (page: Page) => page.keyboard.press("Enter"),
    "leaving the field": (page: Page) => page.getByLabel("Day", { exact: true }).blur(),
    "a press outside the sheet": (page: Page) => page.mouse.click(5, 5),
  };
  for (const [name, act] of Object.entries(SENT_BY)) {
    test(`F-241 a typed day is sent at once by ${name}`, async ({ page }) => {
      const { asked, stored } = await openDay(page, "day");
      await page.keyboard.type("15", { delay: 60 });
      expect(asked, "before").toEqual([]);
      await act(page);
      await expect.poll(() => asked, { timeout: 700 }).toEqual([stored.replace(/\d+$/, "15")]);
      await page.waitForTimeout(2000);
      expect(asked, "sent once").toHaveLength(1);
    });
  }

  const DROPPED_BY = {
    Escape: (page: Page) => page.keyboard.press("Escape"),
    Delete: (page: Page) => page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click(),
  };
  for (const [name, act] of Object.entries(DROPPED_BY)) {
    test(`F-241 a typed day is dropped by ${name}`, async ({ page }) => {
      const { sheet, asked } = await openDay(page, "day");
      await page.keyboard.type("15", { delay: 60 });
      await act(page);
      await expect(sheet).toHaveCount(0);
      await page.waitForTimeout(2500);
      // A delete still waiting is sent when the page closes, too late to be held back.
      const undo = MESSAGES.toast.undo(page);
      if (await undo.isVisible()) await undo.click();
      expect(asked, "the days the entry was asked to move to").toEqual([]);
    });
  }

  test("F-241 a day that is chosen and not typed is sent at once", async ({ page }) => {
    const { day, asked } = await openDay(page, "day");
    await day.fill("2025-03-04");
    await expect.poll(() => asked, { timeout: 700 }).toEqual(["2025-03-04"]);
  });
});

test("F-036 what the estimator answers stays beside the description",async ({ page }) => {
  const sheet = await reach(page, { ...OVERLAYS.addsheet, press: [...OVERLAYS.addsheet.press, inSheet("Describe")] });
  const answer = async (json: object) => {
    await page.route("**/api/estimate", (route) => route.fulfill({ json }));
    await sheet.getByRole("button", { name: "Estimate", exact: true }).click();
  };
  await sheet.getByLabel("Description").fill("food");
  const vague = "Too vague to estimate. Add a size, a weight, or how it was cooked.";
  await answer({ status: "vague", message: vague });
  await expectRefused(sheet, "Description", vague, "too vague");
  // A pop-up would be gone by now.
  await page.waitForTimeout(6000);
  await expect.soft(sheet.getByRole("alert"), "later").toHaveText([vague]);
  await shot(page, "estimate-vague", sheet.getByLabel("Description"));
  await sheet.getByLabel("Description").fill("a bowl of stew");
  await expect.soft(sheet.getByRole("alert"), "described again").toHaveCount(0);

  const failed = "Estimating took too long.";
  await answer({ status: "error", message: failed });
  await expect.soft(sheet.getByRole("alert"), "failed").toHaveText([failed], { timeout: 1000 });
  await expect.soft(page.locator("[data-sonner-toast]"), "pop-ups").toHaveCount(0);

  const macros = { kcal: 200, protein_g: 5, fat_g: 5, carb_g: 30, fiber_g: 2, sodium_mg: 300 };
  const components = [{ item: "Rice", grams: 180, ...macros }];
  await answer({ status: "ok", estimate: { title: "Rice", assumptions: "", components, ...macros } });
  const grams = sheet.getByLabel("Grams of Rice");
  await grams.waitFor();
  await expect.soft(sheet.getByRole("alert"), "answered").toHaveCount(0);
  await grams.fill("abc");
  await expectRefused(sheet, "Grams of Rice", "Weight must be a number, 0 or more", "grams");
  await shot(page, "estimate-grams", grams);
});

test("F-036 a label that has been read says beside the field what is wrong with it", async ({ page }) => {
  await answerLabel(page);
  const sheet = await reach(page, OVERLAYS.foodsave);
  await sheet.getByRole("button", { name: "Label", exact: true }).click();
  await upload(page, sheet, "tap");
  const save = sheet.getByRole("button", { name: "Save food" });
  await expect(save).toBeEnabled();
  await input(sheet, "Calories").fill("abc");
  await expectRefused(sheet, "Calories", "Calories must be a number, 0 or more", "calories");
  await expect.soft(save).toBeDisabled({ timeout: 1000 });
  await input(sheet, "Calories").fill("200");

  const more = sheet.getByRole("button", { name: "Vitamins and minerals" });
  await more.click();
  await input(sheet, "Iron (mg)").fill("-2");
  await expectRefused(sheet, "Iron (mg)", "Iron must be a number, 0 or more", "iron");
  await shot(page, "label-iron", input(sheet, "Iron (mg)"));
  // Closed, it would leave the button off without a reason in sight.
  await more.click();
  await expect.soft(input(sheet, "Iron (mg)"), "stays open while something in it is wrong").toBeVisible();
  await input(sheet, "Iron (mg)").fill("2");
  await expect.soft(save).toBeEnabled();

  await input(sheet, "Name").fill("");
  await input(sheet, "Name").blur();
  await expectRefused(sheet, "Name", "Enter a name", "name");
});

test("F-037 the goals refuse what the server refuses and say why", async ({ page }) => {
  const place = await reach(page, FORMS["the goals"]);
  const save = place.getByRole("button", { name: "Save", exact: true });
  const macros = ["Protein (g)", "Carbs (g)", "Fat (g)"];
  const values = () => Promise.all(macros.map((field) => input(place, field).inputValue()));
  const before = await values();

  for (const [field, message, wrong] of [
    ["Daily calories", "Daily calories must be a number from 0 to 20,000", ["99999", "-1", "abc"]],
    ["Protein (g)", "Protein must be a number from 0 to 2,000 g", ["2001", "-1", "abc"]],
    ["Fat (g)", "Fat must be a number from 0 to 2,000 g", ["2001", "-1", "abc"]],
    ["Goal weight (lb)", "Goal weight must be a number from 40 to 1,500 lb", ["39", "1501", "-1", "abc"]],
  ] as const) {
    const was = await input(place, field).inputValue();
    for (const value of wrong) {
      await input(place, field).fill(value);
      await input(place, field).blur();
      await expect.soft(input(place, field), `${field}: ${value} stays`).toHaveValue(value, { timeout: 1000 });
      await expectRefused(place, field, message, `${field}: ${value}`);
      await expect.soft(save, `${field}: ${value}`).toBeDisabled({ timeout: 1000 });
    }
    await shot(page, `goals-${field.replace(/\W+/g, "-")}`, input(place, field));
    await input(place, field).fill(was);
    await input(place, field).blur();
    await expect.soft(place.getByRole("alert"), `${field}: repaired`).toHaveCount(0);
  }
  expect.soft(await values(), "the other goals after a wrong one").toEqual(before);

  // Hidden goals cannot be repaired, so a wrong one may not hold up the rest of the form.
  await input(place, "Daily calories").fill("99999");
  await place.getByRole("switch", { name: "Strict mode" }).click();
  await expect.soft(save, "with the goals hidden").toBeEnabled();
  await place.getByRole("switch", { name: "Strict mode" }).click();
  await expect.soft(place.getByRole("alert"), "shown again").toHaveCount(0);
});

const GOALS = {
  "Daily calories": "Enter the daily calories",
  "Protein (g)": "Enter the protein",
  "Carbs (g)": "Enter the carbs",
  "Fat (g)": "Enter the fat",
};
const goalsOf = async (place: Locator) =>
  Object.fromEntries(
    await Promise.all(Object.keys(GOALS).map(async (field) => [field, await input(place, field).inputValue()])),
  ) as Record<keyof typeof GOALS, string>;

test("F-232 an emptied goal says what is missing and leaves the other goals alone", async ({ page }) => {
  const place = await reach(page, FORMS["the goals"]);
  const save = place.getByRole("button", { name: "Save", exact: true });
  const before = await goalsOf(place);

  for (const [name, message] of Object.entries(GOALS)) {
    const field = name as keyof typeof GOALS;
    for (const leave of ["Tab", "Enter"]) {
      const when = `${field}, ${leave}`;
      await input(place, field).fill("");
      await expect.soft(place.getByRole("alert"), `${when}: emptied to type again`).toHaveCount(0);
      await input(place, field).press(leave);
      await expectRefused(place, field, message, when);
      expect.soft(await goalsOf(place), when).toEqual({ ...before, [field]: "" });
      await expect.soft(save, when).toBeDisabled({ timeout: 1000 });
      if (leave === "Tab") await shot(page, `goal-blank-${field.replace(/\W+/g, "-")}`, input(place, field));
      await input(place, field).fill(before[field]);
      await input(place, field).blur();
      await expect.soft(place.getByRole("alert"), `${when}: filled in again`).toHaveCount(0);
      expect.soft(await goalsOf(place), `${when}: filled in again`).toEqual(before);
    }
  }

  // Zero is an answer, and so is no goal weight.
  await input(place, "Goal weight (lb)").fill("");
  await input(place, "Goal weight (lb)").blur();
  await input(place, "Protein (g)").fill("0");
  await input(place, "Protein (g)").blur();
  await expect.soft(place.getByRole("alert"), "a typed 0 and no goal weight").toHaveCount(0);
  await expect.soft(save, "a typed 0 and no goal weight").toBeEnabled({ timeout: 1000 });
});

test("F-232 a goal left blank stays out of what fills in the other goals", async ({ page }) => {
  const place = await reach(page, FORMS["the goals"]);
  const before = await goalsOf(place);
  const spent = async () => {
    const now = await goalsOf(place);
    return Number(now["Protein (g)"]) * 4 + Number(now["Carbs (g)"]) * 4 + Number(now["Fat (g)"]) * 9;
  };

  await input(place, "Protein (g)").fill("");
  await input(place, "Daily calories").fill("2500");
  await input(place, "Daily calories").blur();
  expect.soft(await goalsOf(place), "new calories beside a blank protein").toEqual({
    ...before,
    "Daily calories": "2500",
    "Protein (g)": "",
  });
  await input(place, "Protein (g)").fill("170");
  await input(place, "Protein (g)").blur();
  await expect.soft(input(place, "Protein (g)")).toHaveValue("170");
  await expect.poll(spent, { message: "the goals add up again", timeout: 1000 }).toBe(2500);

  await input(place, "Protein (g)").fill("");
  await input(place, "Protein (g)").blur();
  await place.getByRole("button", { name: /^Use [\d,]+ cal$/ }).click();
  await expect.soft(place.getByRole("alert"), "after the suggested target").toHaveCount(0);
  expect.soft(Number(await input(place, "Protein (g)").inputValue()), "protein of the suggested target").toBeGreaterThan(50);
});

test("F-232 Strict mode puts a goal left blank back", async ({ page }) => {
  const place = await reach(page, FORMS["the goals"]);
  const strict = place.getByRole("switch", { name: "Strict mode" });
  const before = await goalsOf(place);
  await input(place, "Fat (g)").fill("");
  await strict.click();
  await expect.soft(place.getByRole("button", { name: "Save", exact: true }), "with the goals hidden").toBeEnabled();
  await strict.click();
  expect.soft(await goalsOf(place), "shown again").toEqual(before);
  await expect.soft(place.getByRole("alert"), "shown again").toHaveCount(0);
});

const TOO_LITTLE ="Amount must be 0.001 or more";
const TOO_MANY = "Amount must be 100,000 or less";
const LONG = "Name must be 200 characters or fewer";

/** What the server refuses, just past its limit, and the last value it takes where the form can hold it. */
const LIMITS: Record<string, { field: string | RegExp; past: string; message: string; last?: string }[]> = {
  "the amount of an entry": [
    { field: /^Amount in/, past: "0.0009", message: TOO_LITTLE, last: "0.001" },
    { field: /^Amount in/, past: "100001", message: TOO_MANY },
  ],
  "the amount of a food": [
    { field: "#qty", past: "0.0009", message: TOO_LITTLE, last: "0.001" },
    { field: "#qty", past: "100001", message: TOO_MANY },
  ],
  "the amount of a new ingredient": [
    { field: /^Amount/, past: "0.0009", message: TOO_LITTLE, last: "0.001" },
    { field: /^Amount/, past: "100001", message: TOO_MANY, last: "100000" },
  ],
  "a weigh-in": [{ field: /^Weight in/, past: "0.04", message: "Weight must be 0.1 or more", last: "0.1" }],
  "a recipe": [{ field: "Name", past: "n".repeat(201), message: LONG, last: "n".repeat(200) }],
  "a new recipe": [{ field: "What is the dish called?", past: "n".repeat(201), message: LONG, last: "n".repeat(200) }],
  "a food that is corrected": [{ field: "Name", past: "n".repeat(201), message: LONG, last: "n".repeat(200) }],
};

for (const [name, limits] of Object.entries(LIMITS)) {
  test(`F-171 ${name} stops at the limit the server keeps`, async ({ page }) => {
    const { button, ...opener } = FORMS[name];
    const place = await reach(page, opener);
    const save = place.getByRole("button", { name: button, exact: true });
    for (const { field, past, message, last } of limits) {
      await input(place, field).fill(past);
      await expectRefused(place, field, message, past.slice(0, 10));
      await expect.soft(save, past.slice(0, 10)).toBeDisabled({ timeout: 1000 });
      await shot(page, `limit-${name.replaceAll(" ", "-")}-${past.slice(0, 6)}`, input(place, field));
      if (last === undefined) continue;
      await input(place, field).fill(last);
      await expect.soft(place.getByRole("alert"), `${last.slice(0, 10)} is fine`).toHaveCount(0, { timeout: 1000 });
      await expect.soft(save, `${last.slice(0, 10)} is fine`).toBeEnabled({ timeout: 1000 });
    }
  });
}

test("F-171 an entry cannot be changed to more than one entry holds", async ({ page }) => {
  const sheet = await reach(page, FORMS["the amount of an entry"]);
  await input(sheet, /^Amount in/).fill("99999");
  await expect.soft(sheet.getByRole("alert")).toHaveText([/^Too much for one entry, which holds up to /], { timeout: 1000 });
  await expect.soft(sheet.getByRole("button", { name: "Save", exact: true })).toBeDisabled({ timeout: 1000 });
});

test("F-171 an ingredient past the limit is not sent", async ({ page }) => {
  await open(page, SCREENS.recipe);
  let sent = 0;
  page.on("request", (request) => {
    if (request.method() === "POST") sent++;
  });
  const row = page.locator("main li").filter({ has: page.getByLabel(/^Amount of /) }).first();
  const amount = row.getByLabel(/^Amount of /);
  for (const [value, message] of [["0.0009", TOO_LITTLE], ["100001", TOO_MANY]]) {
    await amount.fill(value);
    await amount.blur();
    await expect.soft(amount, `${value} stays`).toHaveValue(value, { timeout: 1000 });
    await expectRefused(row, /^Amount of /, message, value);
  }
  expect(sent, "requests").toBe(0);
});

test("F-171 the name of a label that has been read stops at the limit the server keeps", async ({ page }) => {
  await answerLabel(page);
  const sheet = await reach(page, OVERLAYS.foodsave);
  await sheet.getByRole("button", { name: "Label", exact: true }).click();
  await upload(page, sheet, "tap");
  const save = sheet.getByRole("button", { name: "Save food" });
  await expect(save).toBeEnabled();
  await input(sheet, "Name").fill("n".repeat(201));
  await expectRefused(sheet, "Name", LONG, "201 characters");
  await expect.soft(save).toBeDisabled({ timeout: 1000 });
  await input(sheet, "Name").fill("n".repeat(200));
  await expect.soft(sheet.getByRole("alert")).toHaveCount(0, { timeout: 1000 });
  await expect.soft(save).toBeEnabled({ timeout: 1000 });
});

const RIGHT: { name: string; opener: Opener; typed: [string | RegExp, string[]][] }[] = [
  { name: "the goals", opener: FORMS["the goals"], typed: [["Goal weight (lb)", ["180", "95.5"]], ["Protein (g)", [".5"]]] },
  { name: "the amount of an entry", opener: FORMS["the amount of an entry"], typed: [[/^Amount in/, ["0.5", ".5"]]] },
  { name: "the amount of a food", opener: FORMS["the amount of a food"], typed: [["#qty", ["0.5", ".5"]]] },
  { name: "the amount of a new ingredient", opener: FORMS["the amount of a new ingredient"], typed: [[/^Amount/, ["0.5", ".5"]]] },
  { name: "a recipe", opener: FORMS["a recipe"], typed: [["Servings", ["0.5"]], ["Cooked weight (g)", [".5"]], [/^Amount of /, ["0.5", ".5"]]] },
  { name: "a weigh-in", opener: FORMS["a weigh-in"], typed: [[/^Weight in/, ["0.5", ".5"]]] },
  { name: "a described food", opener: FORMS["a described food"], typed: [["Calories", [".5"]], ["Sodium (mg)", [".5"]]] },
  { name: "a food that is corrected", opener: FORMS["a food that is corrected"], typed: [[/^How much one/, ["0.5", ".5"]], ["Fat (g)", [".5"]]] },
];

/** Types key by key and returns every message that was on screen at any moment on the way. */
async function flashed(page: Page, field: Locator, text: string) {
  await field.fill("");
  await page.evaluate(() => {
    const seen = new Set<string>();
    const look = () => document.querySelectorAll("[data-slot=field-error]").forEach((el) => el.textContent && seen.add(el.textContent));
    const watch = new MutationObserver(look);
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    Object.assign(globalThis, { stopWatching: () => (look(), watch.disconnect(), [...seen]) });
  });
  await field.pressSequentially(text, { delay: 60 });
  return page.evaluate(() => (globalThis as unknown as { stopWatching: () => string[] }).stopWatching());
}

for (const { name, opener, typed } of RIGHT) {
  test(`F-235 ${name} never calls a right value wrong while it is typed`, async ({ page }) => {
    const place = await reach(page, opener);
    for (const [label, texts] of typed) {
      const field = input(place, label).first();
      for (const text of texts) {
        expect.soft(await flashed(page, field, text), `${label}: ${text}`).toEqual([]);
        await expect.soft(field, `${label}: ${text}`).toHaveValue(text);
      }
    }
  });
}

test("F-235 the grams of an estimate and the figures of a label are not called wrong while they are typed", async ({ page }) => {
  const macros = { kcal: 200, protein_g: 5, fat_g: 5, carb_g: 30, fiber_g: 2, sodium_mg: 300 };
  const estimate = { title: "Rice", assumptions: "", components: [{ item: "Rice", grams: 180, ...macros }], ...macros };
  await page.route("**/api/estimate", (route) => route.fulfill({ json: { status: "ok", estimate } }));
  const described = await reach(page, FORMS["a described food"]);
  await described.getByLabel("Description").fill("rice");
  await described.getByRole("button", { name: "Estimate", exact: true }).click();
  expect.soft(await flashed(page, described.getByLabel("Grams of Rice"), ".5"), "grams").toEqual([]);

  await answerLabel(page);
  const label = await reach(page, OVERLAYS.foodsave);
  await label.getByRole("button", { name: "Label", exact: true }).click();
  await upload(page, label, "tap");
  expect.soft(await flashed(page, input(label, "Calories"), ".5"), "calories of a label").toEqual([]);
});

test("F-235 a value left too low is named after a pause, on leaving and on Enter", async ({ page }) => {
  const place = await reach(page, FORMS["the goals"]);
  const field = input(place, "Goal weight (lb)");
  const save = place.getByRole("button", { name: "Save", exact: true });
  const message = "Goal weight must be a number from 40 to 1,500 lb";

  await field.evaluate((el) => el.scrollIntoView({ block: "center" }));
  expect.soft(await flashed(page, field, "18"), "still typing").toEqual([]);
  // Not with shot(), which waits until the pause is nearly over.
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/goal-weight-typing.png` });
  await expect.soft(save, "still typing").toBeDisabled();
  await expectRefused(place, "Goal weight (lb)", message, "after a pause");
  await shot(page, "goal-weight-after-a-pause", field);
  await field.press("End");
  await field.press("0");
  await expect.soft(place.getByRole("alert"), "completed").toHaveCount(0);
  await expect.soft(save, "completed").toBeEnabled();

  for (const leave of ["Tab", "Enter"]) {
    expect.soft(await flashed(page, field, "18"), `before ${leave}`).toEqual([]);
    await field.press(leave);
    // Shorter than the pause, so only the key itself can have brought it.
    await expect.soft(place.getByRole("alert"), leave).toHaveText([message], { timeout: 400 });
  }
});

test("F-235 a value that cannot become right is named at once", async ({ page }) => {
  const place = await reach(page, FORMS["the goals"]);
  const field = input(place, "Goal weight (lb)");
  const message = "Goal weight must be a number from 40 to 1,500 lb";
  for (const text of ["-1", "x", "1501", "18.5"]) {
    expect.soft(await flashed(page, field, text), text).toEqual([message]);
  }
});

const advice = (page: Page) => page.locator("main [data-slot=alert-title]");

/** Types key by key and returns the advice shown at any moment on the way, and how far the ingredients moved. */
async function advised(page: Page, field: Locator, text: string) {
  await page.evaluate(() => {
    const seen = new Set<string>();
    const place = () => {
      const heading = [...document.querySelectorAll("main h2")].find((el) => el.textContent === "Ingredients")!;
      return heading.getBoundingClientRect().top - document.querySelector("main")!.getBoundingClientRect().top;
    };
    const start = place();
    let moved = 0;
    const look = () => {
      document.querySelectorAll("main [data-slot=alert-title]").forEach((el) => seen.add(el.textContent!));
      moved = Math.max(moved, Math.round(Math.abs(place() - start)));
    };
    const watch = new MutationObserver(look);
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    Object.assign(globalThis, { stopAdvice: () => (look(), watch.disconnect(), { advice: [...seen], moved }) });
  });
  await field.fill("");
  await field.pressSequentially(text, { delay: 60 });
  return page.evaluate(() =>
    (globalThis as unknown as { stopAdvice: () => { advice: string[]; moved: number } }).stopAdvice(),
  );
}

test("F-248 a right cooked weight gets no advice about the yield while it is typed, and the page stays still", async ({ page }) => {
  const field = input(await reach(page, FORMS["a recipe"]), "Cooked weight (g)");
  for (const text of ["900", "1,320", "1500.5"]) {
    expect.soft(await advised(page, field, text), text).toEqual({ advice: [], moved: 0 });
    await page.waitForTimeout(1000);
    await expect.soft(advice(page), `${text}: after a pause`).toHaveCount(0);
  }
  await field.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await field.fill("");
  await field.press("9");
  // Not with shot(), which waits until the pause is nearly over.
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/cooked-weight-typing.png` });
});

test("F-248 a cooked weight that is far off gets its advice after a pause, which stays until another pause", async ({ page }) => {
  const field = input(await reach(page, FORMS["a recipe"]), "Cooked weight (g)");
  const low = "Only 7% of what went in came out";
  const high = "The dish weighs 198% of what went in";
  expect.soft(await advised(page, field, "100"), "too low").toEqual({ advice: [], moved: 0 });
  await expect.soft(advice(page), "too low").toHaveText([low], { timeout: 1500 });
  await shot(page, "cooked-weight-after-a-pause", field);
  expect.soft(await advised(page, field, "3000"), "too high").toEqual({ advice: [low], moved: 0 });
  await expect.soft(advice(page), "too high").toHaveText([high], { timeout: 1500 });
  expect.soft(await advised(page, field, "1320"), "corrected").toEqual({ advice: [high], moved: 0 });
  await expect.soft(advice(page), "corrected").toHaveCount(0, { timeout: 1500 });
});

test.describe("without the worker, which would load the page past the test", () => {
  test.use({ serviceWorkers: "block" });

  test("F-248 a yield that cannot be checked is not mentioned while the cooked weight is typed", async ({ page }) => {
    await open(page, SCREENS.recipes);
    const bowl = await page.getByRole("link", { name: /^Overnight oats/ }).getAttribute("href");
    // Every ingredient of the test data has a weight, so one loses it on the way to the browser.
    await page.route(`**${bowl}`, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replaceAll('\\"grams_per_unit\\":175', '\\"grams_per_unit\\":null');
      await route.fulfill({ response, body });
    });
    await open(page, bowl!);
    const field = page.getByLabel("Cooked weight (g)");
    const title = "Cannot check the yield";
    expect.soft(await advised(page, field, "640"), "typed").toEqual({ advice: [], moved: 0 });
    await expect.soft(advice(page), "after a pause").toHaveText([title], { timeout: 1500 });
    expect.soft(await advised(page, field, "650"), "typed again").toEqual({ advice: [title], moved: 0 });
    await field.fill("");
    await expect.soft(advice(page), "emptied").toHaveCount(0, { timeout: 1500 });
  });
});

test("F-248 the advice comes back together with a cooked weight that was not saved", async ({ page }) => {
  const field = input(await reach(page, FORMS["a recipe"]), "Cooked weight (g)");
  await field.fill("100");
  await expect(advice(page)).toHaveCount(1);
  await page.addInitScript(() => {
    const late: string[] = [];
    Object.assign(globalThis, { late });
    new MutationObserver(() => {
      const weight = document.querySelector<HTMLInputElement>("#recipe_cooked")?.value;
      if (weight === "100" && !document.querySelector("main [data-slot=alert-title]")) late.push(weight);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await open(page, SCREENS.recipe);
  await expect(field).toHaveValue("100");
  await expect(advice(page)).toHaveCount(1);
  expect(await page.evaluate(() => (globalThis as unknown as { late: string[] }).late), "without its advice").toEqual([]);
});

test("F-248 Save works at once after a cooked weight that is far off", async ({ page }) => {
  const place = await reach(page, FORMS["a recipe"]);
  // Tall enough to press Save without scrolling to it first.
  await page.setViewportSize({ width: 390, height: 1400 });
  await input(place, "Cooked weight (g)").fill("100");
  const sent = page.waitForRequest((request) => request.method() === "POST", { timeout: 3000 });
  const box = (await place.getByRole("button", { name: "Save changes" }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(100);
  await page.mouse.up();
  await sent;
});

type Press = (page: Page, x: number, y: number) => Promise<void>;
const mousePress = (held: number): Press => async (page, x, y) => {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(held);
  await page.mouse.up();
};
const PRESSES: Record<string, Press> = {
  click: mousePress(100),
  // Longer than the pause after which a half-typed number is named.
  "long press": mousePress(1000),
  tap: (page, x, y) => page.touchscreen.tap(x, y),
};

/** Near its upper edge, where a message that pushes the button down makes the press miss. */
async function pressTop(page: Page, button: Locator, press: Press) {
  const { x, y, width } = (await button.boundingBox())!;
  await press(page, x + width / 2, y + 4);
}

/** Tall enough to show the field and the button together, so that nothing scrolls between the two. */
const TALL = { width: 390, height: 1600 };
const fieldErrors = (page: Page) => page.locator("main [data-slot=field-error]").filter({ hasText: /\S/ });

for (const [way, press] of Object.entries(PRESSES)) {
  test(`F-262 the suggested calories are taken at the first ${way} after the goal was emptied`, async ({ page }) => {
    const place = await reach(page, FORMS["the goals"]);
    await page.setViewportSize(TALL);
    const use = place.getByRole("button", { name: /^Use [\d,]+ cal$/ });
    const wanted = (await use.innerText()).replace(/\D/g, "");
    await input(place, "Daily calories").fill("");
    await pressTop(page, use, press);
    await expect.soft(input(place, "Daily calories")).toHaveValue(wanted, { timeout: 1000 });
    await expect.soft(fieldErrors(page)).toHaveCount(0, { timeout: 1000 });
    await shot(page, `suggested-calories-${way.replace(" ", "-")}`);
  });

  for (const [state, value, message] of [["emptied", "", "Enter an amount"], ["set to 0", "0", AMOUNT]]) {
    test(`F-262 Add ingredient opens at the first ${way} after an amount was ${state}`, async ({ page }) => {
      const place = await reach(page, FORMS["a recipe"]);
      await page.setViewportSize(TALL);
      const add = place.getByRole("button", { name: "Add ingredient" });
      await input(place, /^Amount of /).last().fill(value);
      await pressTop(page, add, press);
      await expect.soft(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
      await expect.soft(fieldErrors(page), "named once the press has landed").toHaveText([message], { timeout: 1000 });
      await shot(page, `add-ingredient-${state}-${way}`.replaceAll(" ", "-"));
    });
  }
}

test("F-262 Add ingredient opens although advice about the yield is due during the press", async ({ page }) => {
  const place = await reach(page, FORMS["a recipe"]);
  await page.setViewportSize(TALL);
  const add = place.getByRole("button", { name: "Add ingredient" });
  await input(place, "Cooked weight (g)").fill("100");
  await pressTop(page, add, PRESSES["long press"]);
  await expect.soft(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
  await expect.soft(advice(page), "given once the press has landed").toHaveCount(1, { timeout: 1500 });
});

/** Types key by key, which is how a comma comes before the digits that say what it means. */
async function expectRead(page: Page, field: Locator, text: string, read: string, says: unknown[] = []) {
  expect.soft(await flashed(page, field, text), `${text}: messages while it is typed`).toEqual(says);
  await expect.soft(field, `${text}: while it is typed`).toHaveValue(text, { timeout: 1000 });
  await field.blur();
  await expect.soft(field, `${text}: once left`).toHaveValue(read, { timeout: 1000 });
}

// Over a thousand servings are too many for one entry, which shows that the number was read as one.
const TOO_BIG = [expect.stringMatching(/^Too much for one entry/)];
const WITH_COMMAS: {
  name: string;
  field: string | RegExp;
  thousand: [string, string, unknown[]?];
  /** What is left of 72,5 and 0,125 where the form keeps whole numbers only. */
  whole?: [string, string];
}[] = [
  { name: "the goals", field: "Daily calories", thousand: ["2,200", "2200"], whole: ["73", "0"] },
  { name: "the amount of an entry", field: /^Amount in/, thousand: ["1,250", "1250", TOO_BIG] },
  { name: "the amount of a food", field: "#qty", thousand: ["1,250.5", "1250.5", TOO_BIG] },
  { name: "the amount of a new ingredient", field: /^Amount/, thousand: ["12,500", "12500"] },
  { name: "a recipe", field: "Cooked weight (g)", thousand: ["1,320", "1320"] },
  { name: "a weigh-in", field: /^Weight in/, thousand: ["1,000", "1000"] },
  { name: "a described food", field: "Sodium (mg)", thousand: ["1,200", "1200"] },
  { name: "a food that is corrected", field: "Calories", thousand: ["1,100", "1100"] },
];

for (const { name, field, thousand, whole = ["72.5", "0.125"] } of WITH_COMMAS) {
  test(`F-242 ${name} takes a comma before three digits for a thousand`, async ({ page }) => {
    const place = await reach(page, FORMS[name]);
    await expectRead(page, input(place, field), ...thousand);
    await shot(page, `thousand-${name.replaceAll(" ", "-")}`, input(place, field));
  });

  test(`F-242 ${name} still takes any other comma for a decimal point`, async ({ page }) => {
    const place = await reach(page, FORMS[name]);
    await expectRead(page, input(place, field), "72,5", whole[0]);
    await expectRead(page, input(place, field), "0,125", whole[1]);
  });
}

test("F-242 a comma typed between two digits leaves the cursor behind it", async ({ page }) => {
  const field = input(await reach(page, FORMS["a weigh-in"]), /^Weight in/);
  await field.fill("725");
  await field.press("End");
  await field.press("ArrowLeft");
  await field.pressSequentially(",1", { delay: 60 });
  await expect(field).toHaveValue("72,15");
});

test("F-242 the other goals follow daily calories typed with a comma", async ({ page }) => {
  const place = await reach(page, FORMS["the goals"]);
  await input(place, "Daily calories").fill("2,500");
  await input(place, "Daily calories").blur();
  await expect
    .poll(async () => {
      const now = await goalsOf(place);
      return Number(now["Protein (g)"]) * 4 + Number(now["Carbs (g)"]) * 4 + Number(now["Fat (g)"]) * 9;
    }, { timeout: 1000 })
    .toBe(2500);
});

test("F-242 a label takes a comma before three digits for a thousand", async ({ page }) => {
  await answerLabel(page);
  const sheet = await reach(page, OVERLAYS.foodsave);
  await sheet.getByRole("button", { name: "Label", exact: true }).click();
  await upload(page, sheet, "tap");
  await expectRead(page, input(sheet, "Calories"), "1,100", "1100");
});

test("F-036 the messages can be read in every theme and fit at 200% text", async ({ page }) => {
  for (const [name, wrong] of [
    ["the goals", [["Daily calories", "99999"], ["Protein (g)", "2001"], ["Goal weight (lb)", "abc"]]],
    ["a described food", [["Name", "n".repeat(201)], ["Calories", "20001"], ["Protein (g)", "-1"], ["Sodium (mg)", "abc"]]],
    ["a recipe", [["Servings", "0"], ["Cooked weight (g)", "abc"], [/^Amount of /, "abc"]]],
    ["a weigh-in", [[/^Weight in/, "abc"]]],
  ] as [string, [string | RegExp, string][]][]) {
    const place = await reach(page, FORMS[name]);
    await page.addStyleTag({ content: "*{transition:none!important}" });
    for (const [field, value] of wrong) await input(place, field).first().fill(value);
    await expect.soft(place.getByRole("alert"), name).toHaveCount(wrong.length, { timeout: 1000 });

    const area = await place.elementHandle();
    for (const theme of THEMES) {
      await page.evaluate(
        ([all, wanted]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(wanted as string);
        },
        [THEMES, theme] as const,
      );
      await shot(page, `all-${name.replaceAll(" ", "-")}-${theme}`, place.getByRole("alert").first());
      type Text = { text: string; color: number[]; layers: number[][] };
      const texts: Text[] = (await page.evaluate(collectTexts, area)).filter(({ text }: Text) => /must be/.test(text));
      expect.soft(texts.length, `${name}, ${theme}: messages`).toBeGreaterThanOrEqual(wrong.length);
      const faint = (tooFaint(texts) as Text[]).map((t) => `"${t.text}" ${contrastOf(t).toFixed(2)}`);
      expect.soft(faint, `${name}, ${theme}: texts`).toEqual([]);
    }

    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(300);
      const past = await place.getByRole("alert").evaluateAll((all) =>
        all.flatMap((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const box = range.getBoundingClientRect();
          const cell = el.parentElement!.getBoundingClientRect();
          return box.left < cell.left - 1 || box.right > cell.right + 1 || box.right > innerWidth ? [el.textContent] : [];
        }),
      );
      expect.soft(past, `${name}: messages past their edge at 200% text, ${width} px`).toEqual([]);
    }
    await shot(page, `all-${name.replaceAll(" ", "-")}-200-360`, place.getByRole("alert").first());
    await page.setViewportSize({ width: 390, height: 844 });
  }
});
