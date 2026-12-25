import { test, expect, type Locator, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

type Split = {
  /** Blocks of the left column, then of the right column, in reading order. */
  main: (page: Page) => Locator[];
  aside: (page: Page) => Locator[];
};

const card = (page: Page, name: string | RegExp) =>
  page.locator("main:not([aria-busy]) [data-slot=card]", { has: page.getByRole("heading", { name }) });

const MEAL_NAMES = ["Breakfast", "Lunch", "Dinner", "Snacks"];

/** The card with the calorie ring is the only one on Food without a heading. */
const ringCard = (page: Page) =>
  page.locator("main:not([aria-busy]) [data-slot=card]", { hasNot: page.getByRole("heading") });

/** The two cards above the ingredients of a recipe, and the buttons under them with their sentence. */
const recipeName = (page: Page) =>
  page.locator("main:not([aria-busy]) [data-slot=card]", { has: page.getByLabel("Name", { exact: true }) });
const recipeNumbers = (page: Page) => page.locator("main:not([aria-busy]) [data-slot=card]", { hasText: "Per serving" });
const recipeButtons = (page: Page) => page.getByText("This dish is logged like any food.").locator("..");

const cardWith = (page: Page, block: Locator) => page.locator("main:not([aria-busy]) [data-slot=card]", { has: block });

const SPLITS: Record<"trends" | "exercise" | "log" | "recipe" | "goals", Split> = {
  goals: {
    main: (page) => [cardWith(page, page.getByRole("switch", { name: "Strict mode" }))],
    aside: (page) => [
      ...["Appearance", "Sign out", "Export my data", "Delete my account"].map((name) => cardWith(page, page.getByRole("button", { name }))),
      page.getByRole("link", { name: "Privacy" }).locator(".."),
    ],
  },
  recipe: {
    main: (page) => [recipeName(page), recipeNumbers(page)],
    aside: (page) => [card(page, "Ingredients"), recipeButtons(page)],
  },
  log: {
    main: (page) => [page.getByRole("navigation", { name: "Food tools" }), ringCard(page)],
    aside: (page) => MEAL_NAMES.map((meal) => card(page, meal)),
  },
  trends: {
    main: (page) => [card(page, "Daily calories"), card(page, "Daily protein")],
    aside: (page) => [
      card(page, "Where the calories went"),
      page.locator("[data-slot=card]", { hasText: "typed in by hand" }),
    ],
  },
  exercise: {
    main: (page) => [card(page, /Estimated 1RM|Best reps/)],
    aside: (page) => [page.locator("[data-slot=card]", { has: page.getByRole("list") })],
  },
};

async function openScreen(page: Page, view: keyof typeof SCREENS, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(SCREENS[view], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  // Charts are still drawing before this.
  await page.waitForTimeout(600);
}

const boxOf = async (block: Locator) => {
  await expect(block).toHaveCount(1);
  const { x, y, width, height } = (await block.boundingBox())!;
  return { left: x, top: y, right: x + width, bottom: y + height };
};

const boxesOf = async (blocks: Locator[]) => {
  const boxes = [];
  for (const block of blocks) boxes.push(await boxOf(block));
  return boxes;
};

const contentWidth = (page: Page) =>
  page.locator("main:not([aria-busy])").evaluate((el) => {
    const { paddingLeft, paddingRight } = getComputedStyle(el);
    return el.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
  });

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const view of Object.keys(SPLITS) as (keyof typeof SPLITS)[]) {
  for (const width of [1440, 1024]) {
    test(`F-046 ${view} has two columns at ${width} px and is as wide as Progress`, async ({ page }) => {
      await openScreen(page, "progress", width);
      const wide = await contentWidth(page);

      await openScreen(page, view, width);
      await shot(page, `${view}-${width}`);
      expect.soft(await contentWidth(page), "width of the content").toBe(wide);
      expect.soft(await sideways(page), "scrolls sideways").toBeLessThanOrEqual(0);

      const main = await boxesOf(SPLITS[view].main(page));
      const aside = await boxesOf(SPLITS[view].aside(page));
      const header = await boxOf(page.locator("main:not([aria-busy]) > header"));
      expect.soft(aside[0].top - main[0].top, "the columns start at the same height").toBeCloseTo(0, 0);
      expect.soft(main[0].top - header.bottom, "room under the title bar").toBeCloseTo(8, 0);
      expect.soft(header.right, "the title bar spans both columns").toBeCloseTo(aside[0].right, 0);
      expect.soft(aside[0].left - main[0].right, "room between the columns").toBeCloseTo(12, 0);
      for (const column of [main, aside]) {
        for (const [i, box] of column.slice(1).entries()) {
          expect.soft(box.left, "blocks of a column line up").toBeCloseTo(column[i].left, 0);
          expect.soft(box.top - column[i].bottom, "room between the blocks of a column").toBeCloseTo(12, 0);
        }
      }
    });
  }

  test(`F-046 ${view} stays one column at 390 and 768 px, in the same order`, async ({ page }) => {
    for (const width of [390, 768]) {
      await openScreen(page, view, width);
      await shot(page, `${view}-${width}`);
      expect.soft(await sideways(page), `${width} px: scrolls sideways`).toBeLessThanOrEqual(0);
      const header = await boxOf(page.locator("main:not([aria-busy]) > header"));
      const boxes = await boxesOf([...SPLITS[view].main(page), ...SPLITS[view].aside(page)]);
      expect.soft(boxes[0].top - header.bottom, `${width} px: room under the title bar`).toBeCloseTo(8, 0);
      for (const [i, box] of boxes.slice(1).entries()) {
        expect.soft(box.left, `${width} px: blocks line up`).toBeCloseTo(boxes[i].left, 0);
        expect.soft(box.top - boxes[i].bottom, `${width} px: room between blocks`).toBeCloseTo(12, 0);
      }
    }
  });
}

for (const width of [1440, 1024]) {
  test(`F-046 the day on Food sits in the narrow column at ${width} px and the meals get the room`, async ({ page }) => {
    await openScreen(page, "log", width);
    const day = await boxOf(ringCard(page));
    const ring = await boxOf(ringCard(page).locator("svg"));
    const meal = await boxOf(card(page, "Breakfast"));
    const previous = await boxOf(page.getByRole("button", { name: "Previous day" }));
    const next = await boxOf(page.getByRole("button", { name: "Next day" }));
    expect.soft(day.right - day.left, "width of the card with the ring").toBeCloseTo(352, 0);
    expect.soft((ring.right - ring.left) / (day.right - day.left), "share of its card the ring fills").toBeGreaterThan(0.4);
    expect.soft(meal.right - meal.left, "width of a meal").toBeGreaterThan(day.right - day.left);
    expect.soft(previous.left, "the arrows start with the day's column").toBeCloseTo(day.left, 0);
    expect.soft(next.right, "the arrows end with the day's column").toBeCloseTo(day.right, 0);
  });
}

for (const view of Object.keys(SPLITS) as (keyof typeof SPLITS)[]) {
  test(`F-046 larger text leaves the wide column of ${view} its room at 1024 px`, async ({ page }) => {
    await openScreen(page, view, 1024);
    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await page.waitForTimeout(600);
    await shot(page, `${view}-1024-large`);
    expect.soft(await sideways(page), "scrolls sideways").toBeLessThanOrEqual(0);
    const left = await boxOf(SPLITS[view].main(page)[0]);
    const right = await boxOf(SPLITS[view].aside(page)[0]);
    expect.soft(right.left - left.right, "the columns stand side by side").toBeGreaterThanOrEqual(11.5);
    const widths = [left.right - left.left, right.right - right.left].sort((a, b) => a - b);
    const [narrow, wide] = view === "log" || view === "recipe" ? [left, right] : [right, left];
    expect.soft(wide.right - wide.left, "the wide column is the wider one").toBeCloseTo(widths[1], 0);
    const share = (narrow.right - narrow.left) / (right.right - left.left);
    expect.soft(share, "share of the page the narrow column keeps").toBeGreaterThan(0.4);
  });
}

for (const width of [1440, 1024]) {
  test(`F-046 the numbers of a recipe fit the narrow column at ${width} px`, async ({ page }) => {
    await openScreen(page, "recipe", width);
    const numbers = recipeNumbers(page);
    const names = ["Calories", "Protein", "Carbs", "Fat"].map((name) => numbers.getByText(name, { exact: true }));
    const narrow = await boxOf(numbers);
    const ingredients = await boxOf(card(page, "Ingredients"));
    expect.soft(narrow.right - narrow.left, "width of the card with the numbers").toBeCloseTo(352, 0);
    expect.soft(ingredients.right - ingredients.left, "width of the ingredients").toBeGreaterThan(352);
    const tops = (await boxesOf(names)).map((box) => Math.round(box.top));
    expect.soft(new Set(tops).size, "rows the four numbers take").toBe(1);

    // Far less than went in, so the note about the yield shows. Nothing is saved.
    await page.getByLabel("Cooked weight (g)").fill("1");
    const note = await boxOf(page.locator("main [data-slot=alert]"));
    const above = await boxOf(numbers);
    expect.soft(note.left, "the note stands under the numbers").toBeCloseTo(above.left, 0);
    expect.soft(note.right, "and is as wide").toBeCloseTo(above.right, 0);
    expect.soft(note.top - above.bottom, "room above the note").toBeCloseTo(12, 0);
    expect.soft((await boxOf(card(page, "Ingredients"))).top, "the ingredients stay where they are").toBeCloseTo(ingredients.top, 0);
    await shot(page, `recipe-${width}-note`);

    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await page.waitForTimeout(600);
    await shot(page, `recipe-${width}-text200`);
    expect.soft(await sideways(page), "200% text: scrolls sideways").toBeLessThanOrEqual(0);
    for (const block of [recipeName(page), numbers, page.locator("main [data-slot=alert]"), card(page, "Ingredients")]) {
      const cut = await block.evaluate((el) =>
        [el, ...el.querySelectorAll("*")]
          // An outline icon and a field scroll inside themselves by design.
          .filter((node) => !node.closest("svg, input") && node.clientWidth > 1 && node.scrollWidth > node.clientWidth + 1)
          .map((node) => node.textContent),
      );
      expect.soft(cut, "200% text: wider than its room").toEqual([]);
    }
  });
}

for (const width of [1024, 390]) {
  test(`F-046 the account buttons of goals keep their whole text at ${width} px and 200% text`, async ({ page }) => {
    await openScreen(page, "goals", width);
    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await page.waitForTimeout(600);
    const names = ["Appearance", "Sign out", "Export my data", "Delete my account"];
    for (const name of names) {
      const button = page.getByRole("button", { name });
      await button.scrollIntoViewIfNeeded();
      const over = await button.evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el);
        const [inner, outer] = [text.getBoundingClientRect(), el.getBoundingClientRect()];
        return Math.max(inner.right - outer.right, inner.bottom - outer.bottom, outer.top - inner.top);
      });
      expect.soft(over, `${name}: px its text runs out of the button`).toBeLessThanOrEqual(0);
    }
    await shot(page, `goals-${width}-account`);
  });
}

const calendars = (page: Page) => page.locator("main:not([aria-busy]) [data-slot=calendar]");

/** The days each calendar shows, as YYYY-MM-DD. */
const daysOf = (page: Page) =>
  calendars(page).evaluateAll((all) =>
    all.map((calendar) =>
      [...calendar.querySelectorAll("td[data-day]:has(button)")].map((cell) => cell.getAttribute("data-day")!),
    ),
  );

for (const width of [1440, 1024]) {
  test(`F-046 the month screen has the month before beside this one at ${width} px`, async ({ page }) => {
    await openScreen(page, "logmonth", width);
    await shot(page, `logmonth-${width}`);
    await expect(calendars(page).getByRole("status")).toHaveText(["November 2026", "December 2026"]);

    const [before, current] = [await boxOf(calendars(page).nth(0)), await boxOf(calendars(page).nth(1))];
    const whole = await boxOf(page.locator("main:not([aria-busy]) [data-slot=card]"));
    expect.soft(current.top - before.top, "the months start at the same height").toBeCloseTo(0, 0);
    expect.soft(current.bottom - before.bottom, "the months end at the same height").toBeCloseTo(0, 0);
    expect.soft(current.left - before.right, "room between the months").toBeGreaterThanOrEqual(32);
    expect.soft(before.left - whole.left, "the months stand in the middle of the card").toBeCloseTo(whole.right - current.right, 0);
    const filled = (before.right - before.left + current.right - current.left) / (whole.right - whole.left);
    expect.soft(filled, "share of the card the months fill").toBeGreaterThan(0.8);
    expect.soft(await sideways(page), "scrolls sideways").toBeLessThanOrEqual(0);

    const [left, right] = await daysOf(page);
    expect.soft(left.filter((day) => right.includes(day)), "days shown twice").toEqual([]);
    expect.soft([left.length, right.length], "days of November and December").toEqual([30, 31]);
    for (const [i, month] of ["November", "December"].entries()) {
      const rings = calendars(page).nth(i).locator("td[data-day] svg");
      expect.soft(await rings.count(), `days of ${month} with their rings`).toBeGreaterThan(10);
    }

    for (const text of [150, 200]) {
      await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), text);
      await page.waitForTimeout(600);
      await shot(page, `logmonth-${width}-text${text}`);
      const [one, two] = [await boxOf(calendars(page).nth(0)), await boxOf(calendars(page).nth(1))];
      const around = await boxOf(page.locator("main:not([aria-busy]) [data-slot=card]"));
      expect.soft(one.left, `${text}% text: inside the card`).toBeGreaterThan(around.left);
      expect.soft(two.left, `${text}% text: the months do not touch`).toBeGreaterThan(one.right);
      expect.soft(two.right, `${text}% text: inside the card`).toBeLessThan(around.right);
      expect.soft(await sideways(page), `${text}% text: scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });
}

test("F-046 one pair of arrows turns both months at 1440 px and keeps the focus", async ({ page }) => {
  await openScreen(page, "logmonth", 1440);
  const months = calendars(page).getByRole("status");
  const previous = page.getByRole("button", { name: "Go to the Previous Month" });
  const next = page.getByRole("button", { name: "Go to the Next Month" });
  await expect(calendars(page).nth(0).getByRole("button", { name: /^Go to the/ })).toHaveCount(1);
  await expect(calendars(page).nth(1).getByRole("button", { name: /^Go to the/ })).toHaveCount(1);
  await previous.press("Enter");
  await expect(months).toHaveText(["October 2026", "November 2026"]);
  await expect(previous).toBeFocused();
  await next.press("Enter");
  await expect(months).toHaveText(["November 2026", "December 2026"]);
  await expect(next).toBeFocused();

  await calendars(page).nth(0).getByRole("button", { name: /November 10th/ }).click();
  await expect(page).toHaveURL(/\/log\?date=2026-11-10$/);
});

test("F-046 the month screen says at 1440 px that the month before could not be loaded", async ({ page, context }) => {
  await openScreen(page, "logmonth", 1440);
  await context.setOffline(true);
  // Six months come with the page, so the seventh stands beside the sixth.
  for (let back = 0; back < 5; back++) await page.getByRole("button", { name: "Go to the Previous Month" }).click();
  await expect(calendars(page).getByRole("status")).toHaveText(["June 2026", "July 2026"]);
  const message = page.getByText("Couldn't load the month before");
  await expect(message).toBeVisible();
  await shot(page, "logmonth-failed");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(message).toHaveCount(0);
});

test("F-046 the month screen stays one month at 390 and 768 px", async ({ page }) => {
  for (const width of [390, 768]) {
    await openScreen(page, "logmonth", width);
    await shot(page, `logmonth-${width}`);
    await expect(calendars(page).getByRole("status")).toHaveText(["December 2026"]);
    await expect(calendars(page).getByRole("button", { name: /^Go to the/ })).toHaveCount(2);
    expect.soft((await daysOf(page))[0].length, `${width} px: days, with those of the months around it`).toBe(42);
  }
});

/** The exercises of a workout, in page order. A form that is open inside one is a card too. */
const exerciseCards = (page: Page) => page.locator("main:not([aria-busy]) > [data-slot=card]", { has: page.locator("h2") });

const addExercise = (page: Page) => page.getByRole("button", { name: "Add exercise" });
const doneButton = (page: Page) => page.getByRole("button", { name: "Done", exact: true });

async function exerciseBoxes(page: Page) {
  const all = await exerciseCards(page).all();
  expect(all.length, "exercises in the workout").toBeGreaterThanOrEqual(3);
  return boxesOf(all);
}

for (const width of [1440, 1024]) {
  test(`F-046 a workout shows its exercises two in a row at ${width} px and is as wide as Progress`, async ({ page }) => {
    await openScreen(page, "progress", width);
    const wide = await contentWidth(page);
    await openScreen(page, "workout", width);
    await shot(page, `workout-${width}`);
    expect.soft(await contentWidth(page), "width of the content").toBe(wide);

    for (const text of [100, 200]) {
      await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), text);
      await page.waitForTimeout(600);
      if (text > 100) await shot(page, `workout-${width}-text${text}`);
      expect.soft(await sideways(page), `${text}% text: scrolls sideways`).toBeLessThanOrEqual(0);
      const boxes = await exerciseBoxes(page);
      for (const [i, box] of boxes.entries()) {
        if (i % 2 === 0) {
          expect.soft(box.left, `${text}% text: exercise ${i + 1} starts a row`).toBeCloseTo(boxes[0].left, 0);
          continue;
        }
        const partner = boxes[i - 1];
        expect.soft(box.top, `${text}% text: exercise ${i + 1} stands beside the one before`).toBeCloseTo(partner.top, 0);
        expect.soft(box.right - box.left, "both are as wide").toBeCloseTo(partner.right - partner.left, 0);
        expect.soft(box.left - partner.right, "room between the columns").toBeGreaterThanOrEqual(11.5);
        const next = boxes[i + 1];
        if (next) expect.soft(next.top - Math.max(box.bottom, partner.bottom), "room between the rows").toBeGreaterThanOrEqual(11.5);
      }
    }
  });

  test(`F-046 the buttons under a workout share a row at ${width} px`, async ({ page }) => {
    await openScreen(page, "workout", width);
    const boxes = await exerciseBoxes(page);
    const [add, done] = [await boxOf(addExercise(page)), await boxOf(doneButton(page))];
    const remove = await boxOf(page.getByRole("button", { name: "Delete session" }));
    expect.soft(add.top - Math.max(...boxes.map((box) => box.bottom)), "room above the buttons").toBeCloseTo(12, 0);
    expect.soft(done.top - add.top, "Done stands beside Add exercise").toBeCloseTo(0, 0);
    expect.soft(add.left, "Add exercise lines up with the left column").toBeCloseTo(boxes[0].left, 0);
    expect.soft(add.right, "and is as wide").toBeCloseTo(boxes[0].right, 0);
    expect.soft(done.left, "Done lines up with the right column").toBeCloseTo(boxes[1].left, 0);
    expect.soft(remove.right, "the row ends with the right column").toBeCloseTo(boxes[1].right, 0);
  });
}

test("F-046 opening a set form at 1440 px leaves every exercise in its column", async ({ page }) => {
  await openScreen(page, "workout", 1440);
  const before = await exerciseBoxes(page);
  expect(before[1].left, "two columns").toBeGreaterThan(before[0].right);
  await exerciseCards(page).nth(0).getByRole("button", { name: "Add set" }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  await page.waitForTimeout(600);
  await shot(page, "workout-form");
  const after = await exerciseBoxes(page);
  expect.soft(after.map((box) => box.left), "columns").toEqual(before.map((box) => box.left));
  expect.soft(after[1].bottom - after[1].top, "height of the exercise beside it").toBeCloseTo(before[1].bottom - before[1].top, 0);
  expect.soft(after[2].top - Math.max(after[0].bottom, after[1].bottom), "room under the open form").toBeCloseTo(12, 0);
});

test("F-046 a workout stays one column at 390 and 768 px, in the same order", async ({ page }) => {
  for (const width of [390, 768]) {
    await openScreen(page, "workout", width);
    await shot(page, `workout-${width}`);
    expect.soft(await sideways(page), `${width} px: scrolls sideways`).toBeLessThanOrEqual(0);
    const header = await boxOf(page.locator("main:not([aria-busy]) > header"));
    const boxes = [...(await exerciseBoxes(page)), await boxOf(addExercise(page))];
    expect.soft(boxes[0].top - header.bottom, `${width} px: room under the title bar`).toBeCloseTo(8, 0);
    for (const [i, box] of boxes.slice(1).entries()) {
      expect.soft(box.left, `${width} px: blocks line up`).toBeCloseTo(boxes[i].left, 0);
      expect.soft(box.top - boxes[i].bottom, `${width} px: room between blocks`).toBeCloseTo(12, 0);
    }
    const done = await boxOf(doneButton(page));
    expect.soft(done.top, `${width} px: Done comes last`).toBeGreaterThan(boxes.at(-1)!.bottom);
  }
});

/** Where the text of each set starts in its card, and the widths of the columns. */
const setTables = (page: Page) =>
  exerciseCards(page).evaluateAll((all) =>
    all.flatMap((el) => {
      const table = el.querySelector("table");
      if (!table) return [];
      const card = el.getBoundingClientRect();
      const starts = (cell: Element) => {
        const text = document.createRange();
        text.selectNodeContents(cell);
        return text.getBoundingClientRect().left - card.left;
      };
      return {
        columns: [...table.rows[0].cells].map((cell) => Math.round(cell.getBoundingClientRect().width)),
        sets: [...table.tBodies[0].rows].map((row) => ({
          load: starts(row.cells[1]),
          reps: starts(row.cells[2]),
          rir: starts(row.cells[3]),
          room: card.right - row.querySelector("button")!.getBoundingClientRect().right,
        })),
      };
    }),
  );

for (const [width, height] of [[1440, 900], [1024, 900], [844, 390], [768, 900]]) {
  test(`F-047 load, reps and RIR of a set stand together at ${width} px`, async ({ page }) => {
    await openScreen(page, "workout", width);
    await page.setViewportSize({ width, height });
    for (const text of [100, 200]) {
      await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), text);
      await page.waitForTimeout(600);
      await shot(page, `workout-${width}-text${text}`);
      const tables = await setTables(page);
      expect(tables.length, "exercises with sets").toBeGreaterThanOrEqual(2);
      for (const { load, reps, rir, room } of tables.flatMap(({ sets }) => sets)) {
        // On a phone load and reps start about 110 to 126 px apart.
        expect.soft(reps - load, `${text}% text: px from load to reps`).toBeLessThanOrEqual((160 * text) / 100);
        expect.soft(rir - reps, `${text}% text: px from reps to RIR`).toBeLessThanOrEqual((80 * text) / 100);
        expect.soft(room, `${text}% text: px after Edit`).toBeLessThanOrEqual(16 * (text / 100));
      }
      const columns = tables.map((table) => table.columns);
      if (text === 100) expect.soft(columns, "columns line up between exercises").toEqual(columns.map(() => columns[0]));
      expect.soft(await sideways(page), `${text}% text: scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });
}

test("F-047 the columns of a set keep their widths on a phone", async ({ page }) => {
  await openScreen(page, "workout", 390);
  await shot(page, "workout-390");
  const tables = await setTables(page);
  expect(tables.length, "exercises with sets").toBeGreaterThanOrEqual(2);
  for (const { columns } of tables) {
    // Load takes what is left, which depends on whether the browser gives the scrollbar room.
    const [index, load, ...rest] = columns;
    expect.soft([index, ...rest], "widths of the other columns").toEqual([48, 64, 56, 64]);
    expect.soft(load, "width of Load").toBeGreaterThan(100);
  }
});

const LISTS = { foods: 7, recipes: 4 } as const;
const LIST_NAMES = Object.keys(LISTS) as (keyof typeof LISTS)[];

/** The rows of My foods or Recipes, in page order. */
const listRows = (page: Page) => page.locator("main:not([aria-busy]) [data-slot=card] li");

/** Each row in the left half starts a pair, and the next one stands beside it. */
async function expectPairs(page: Page, rows: number, when: string) {
  await expect(listRows(page)).toHaveCount(rows);
  const boxes = await boxesOf(await listRows(page).all());
  const whole = await boxOf(page.locator("main:not([aria-busy]) [data-slot=card]"));
  const middle = (whole.left + whole.right) / 2;
  for (const [i, box] of boxes.entries()) {
    const from = Math.abs(box.left - (i % 2 ? middle : whole.left));
    expect.soft(from, `${when}: row ${i + 1}: px from the start of its half`).toBeLessThanOrEqual(1.5);
    expect.soft(box.right, `${when}: row ${i + 1} ends in its half`).toBeLessThanOrEqual((i % 2 ? whole.right : middle) + 1);
    if (i % 2) expect.soft(box.top, `${when}: row ${i + 1} stands beside the one before`).toBeCloseTo(boxes[i - 1].top, 0);
    else if (i > 0) expect.soft(box.top, `${when}: row ${i + 1} is under the pair before`).toBeGreaterThanOrEqual(boxes[i - 1].bottom - 1);
  }
}

/** What is wider than its own box, apart from icons and fields, which scroll inside themselves. */
const cutIn = (block: Locator) =>
  block.evaluate((el) =>
    [...el.querySelectorAll("*")]
      .filter((node) => !node.closest("svg, input") && node.clientWidth > 1 && node.scrollWidth > node.clientWidth + 1)
      .map((node) => node.textContent),
  );

for (const view of LIST_NAMES) {
  for (const width of [1440, 1024]) {
    test(`F-046 ${view} shows its rows two in a row at ${width} px and is as wide as Progress`, async ({ page }) => {
      await openScreen(page, "progress", width);
      const wide = await contentWidth(page);
      await openScreen(page, view, width);
      await shot(page, `${view}-${width}`);
      expect.soft(await contentWidth(page), "width of the content").toBe(wide);

      for (const text of [100, 200]) {
        await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), text);
        await page.waitForTimeout(600);
        if (text > 100) await shot(page, `${view}-${width}-text${text}`);
        expect.soft(await sideways(page), `${text}% text: scrolls sideways`).toBeLessThanOrEqual(0);
        await expectPairs(page, LISTS[view], `${text}% text`);
        expect.soft(await cutIn(page.locator("main [data-slot=card]")), `${text}% text: wider than its room`).toEqual([]);
      }
    });
  }

  test(`F-046 ${view} stays one column at 390 and 768 px, in the same order`, async ({ page }) => {
    for (const width of [390, 768]) {
      await openScreen(page, view, width);
      await shot(page, `${view}-${width}`);
      expect.soft(await sideways(page), `${width} px: scrolls sideways`).toBeLessThanOrEqual(0);
      await expect(listRows(page)).toHaveCount(LISTS[view]);
      const boxes = await boxesOf(await listRows(page).all());
      for (const [i, box] of boxes.slice(1).entries()) {
        expect.soft(box.left, `${width} px: rows line up`).toBeCloseTo(boxes[i].left, 0);
        expect.soft(box.top, `${width} px: rows follow each other`).toBeCloseTo(boxes[i].bottom, 0);
      }
    }
  });
}

test("F-046 every pair of foods but the last has a line under it at 1440 px", async ({ page }) => {
  await openScreen(page, "foods", 1440);
  const search = page.getByPlaceholder("Search 7 saved");
  // An odd number of rows, a full pair, and one row alone.
  for (const [query, rows] of [["", 7], ["yogurt", 2], ["Harbour", 1]] as const) {
    await search.fill(query);
    await expectPairs(page, rows, `"${query}"`);
    const lines = await listRows(page).evaluateAll((all) => all.map((row) => parseFloat(getComputedStyle(row).borderBottomWidth) > 0));
    const lastPair = Math.floor((rows - 1) / 2);
    expect.soft(lines, `"${query}": rows with a line under them`).toEqual(lines.map((_, i) => Math.floor(i / 2) < lastPair));
    await shot(page, `foods-found-${rows}`);
  }
  await search.fill("zzzz");
  await expect(page.getByText("No match for")).toBeVisible();
  await shot(page, "foods-found-none");
});

test("F-046 Tab goes through the foods pair by pair at 1440 px", async ({ page }) => {
  await openScreen(page, "foods", 1440);
  const buttons = listRows(page).getByRole("button");
  await buttons.nth(0).focus();
  await page.keyboard.press("Tab");
  await expect(buttons.nth(1)).toBeFocused();
  await shot(page, "foods-focus");
  const [first, second] = [await boxOf(buttons.nth(0)), await boxOf(buttons.nth(1))];
  expect.soft(second.left, "the second stands beside the first").toBeGreaterThanOrEqual(first.right - 1);
  expect.soft(second.bottom - second.top, "both can be tapped over the height of the row").toBeCloseTo(first.bottom - first.top, 0);
});

/** An open menu hides its own button from screen readers, and so from a plain search by role. */
const appearance = (page: Page) => page.getByRole("button", { name: "Appearance", includeHidden: true });

/** Larger text moves the button, so the text grows before the menu opens. */
async function openThemes(page: Page, width: number, text: number) {
  await openScreen(page, "goals", width);
  await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), text);
  await page.waitForTimeout(600);
  await appearance(page).click();
  const menu = OVERLAYS.thememenu.area(page);
  await expect(menu).toBeVisible();
  // The menu grows as it opens.
  await page.waitForTimeout(600);
  await shot(page, `menu-${width}-text${text}`);
  return menu;
}

/** Where the words of each theme end, and how many lines they take. */
const themeLabels = (menu: Locator) =>
  menu.locator("[role=menuitem], [role=menuitemradio]").evaluateAll((items) =>
    items.map((item) => {
      const words = document.createRange();
      words.selectNodeContents(item.lastChild!);
      return { name: item.textContent, right: words.getBoundingClientRect().right, lines: words.getClientRects().length };
    }),
  );

for (const width of [1440, 1024, 768]) {
  for (const text of [100, 200]) {
    test(`F-048 the Appearance menu is as wide as its themes at ${width} px and ${text}% text`, async ({ page }) => {
      const menu = await openThemes(page, width, text);
      const box = await boxOf(menu);
      const labels = await themeLabels(menu);
      expect(labels.map(({ name }) => name)).toEqual(["Light", "Dark", "Strawberry matcha", "System"]);

      const room = box.right - Math.max(...labels.map(({ right }) => right));
      expect.soft(room, "room after the longest theme").toBeGreaterThanOrEqual(8);
      expect.soft(room, "room after the longest theme").toBeLessThanOrEqual(48);
      expect.soft(labels.filter(({ lines }) => lines > 1), "themes on more than one line").toEqual([]);
      expect.soft(await cutIn(menu), "wider than its room").toEqual([]);
      // The menu is placed on whole pixels, the row on half ones.
      const beside = Math.abs(box.left - (await boxOf(appearance(page))).left);
      expect.soft(beside, "px between the left sides of the menu and its row").toBeLessThanOrEqual(1);
      expect.soft(box.right, "inside the screen").toBeLessThanOrEqual(width);
      expect.soft(await sideways(page), "scrolls sideways").toBeLessThanOrEqual(0);
    });
  }
}

test("F-048 the Appearance menu stays as wide as its row on a phone", async ({ page }) => {
  const menu = await boxOf(await openThemes(page, 390, 100));
  const row = await boxOf(appearance(page));
  expect.soft(menu.left, "left side").toBeCloseTo(row.left, 0);
  expect.soft(menu.right, "right side").toBeCloseTo(row.right, 0);
});

const PICKERS = ["addsheet", "foodsave", "addingredient", "exercisepicker"] as const;
type Picker = (typeof PICKERS)[number];

async function openPicker(page: Page, name: Picker, width: number, height = 900) {
  const { on, press, area } = OVERLAYS[name];
  await openScreen(page, on as keyof typeof SCREENS, width);
  await page.setViewportSize({ width, height });
  for (const target of press) await target(page).click();
  const sheet = area(page);
  await sheet.waitFor();
  // The search takes the focus a moment after the sheet has grown to its size.
  await page.waitForTimeout(700);
  return sheet;
}

/** A message such as "No match" has 40 px of its own above and below, and the sheet ends 16 px after it. */
const ROOM_AT_END = 60;

/** Px between the last text or control in the sheet and its bottom edge. */
const emptyUnder = (sheet: Locator) =>
  sheet.evaluate((el) => {
    const bottoms = [...el.querySelectorAll("*")].flatMap((node) => {
      const says = [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent!.trim());
      const box = node.getBoundingClientRect();
      return (says || node.matches("button, input")) && box.height > 1 ? [box.bottom] : [];
    });
    return el.getBoundingClientRect().bottom - Math.max(...bottoms);
  });

const searchIn = (sheet: Locator) => sheet.getByPlaceholder(/^Search (for a food|exercises)$/);

for (const name of PICKERS) {
  for (const width of [1440, 1024, 768]) {
    test(`F-049 ${name} is as tall as what is in it at ${width} px`, async ({ page }) => {
      const sheet = await openPicker(page, name, width);
      await shot(page, `${name}-${width}`);
      expect.soft(await emptyUnder(sheet), "on opening: px empty at the end").toBeLessThanOrEqual(ROOM_AT_END);
      const { top } = await boxOf(sheet);

      for (const query of ["bench", "zzzz"]) {
        await searchIn(sheet).fill(query);
        await page.waitForTimeout(300);
        await shot(page, `${name}-${width}-${query}`);
        const box = await boxOf(sheet);
        expect.soft(await emptyUnder(sheet), `"${query}": px empty at the end`).toBeLessThanOrEqual(ROOM_AT_END);
        expect.soft(box.top, `"${query}": the search stays where it was`).toBeCloseTo(top, 0);
        expect.soft(box.bottom, `"${query}": inside the screen`).toBeLessThanOrEqual(900);
      }
    });
  }

  test(`F-049 ${name} ends with its last line at 1440 px and 200% text`, async ({ page }) => {
    const sheet = await openPicker(page, name, 1440, 1600);
    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await page.waitForTimeout(600);
    await shot(page, `${name}-1440-text200`);
    expect.soft(await emptyUnder(sheet), "px empty at the end").toBeLessThanOrEqual(2 * ROOM_AT_END);
    expect.soft((await boxOf(sheet)).bottom, "inside the screen").toBeLessThanOrEqual(1600);
  });
}

test("F-049 a long list scrolls inside its dialog at 1440 px and the search stays in sight", async ({ page }) => {
  const sheet = await openPicker(page, "exercisepicker", 1440);
  await searchIn(sheet).fill("e");
  await page.waitForTimeout(300);
  const last = sheet.getByRole("listitem").last();
  await last.scrollIntoViewIfNeeded();
  await shot(page, "exercisepicker-long");
  const [box, search, end] = [await boxOf(sheet), await boxOf(searchIn(sheet)), await boxOf(last)];
  expect.soft(box.bottom - box.top, "height").toBeLessThanOrEqual(900 * 0.85 + 1);
  expect.soft(box.bottom - box.top, "height").toBeGreaterThan(900 * 0.8);
  expect.soft(search.top, "the search is in the dialog").toBeGreaterThan(box.top);
  expect.soft(end.bottom, "the last exercise can be reached").toBeLessThanOrEqual(box.bottom + 1);
});

test("F-049 the form for a new exercise is as tall as its fields at 1440 px", async ({ page }) => {
  const sheet = await openPicker(page, "exercisepicker", 1440);
  await sheet.getByRole("button", { name: "Create an exercise" }).click();
  await page.waitForTimeout(300);
  await shot(page, "exercisepicker-create");
  const equipment = await boxOf(sheet.getByRole("combobox").last());
  const create = await boxOf(sheet.getByRole("button", { name: "Create and add" }));
  expect.soft(create.top - equipment.bottom, "px between the last field and the button").toBeLessThanOrEqual(48);
  expect.soft(await emptyUnder(sheet), "px empty at the end").toBeLessThanOrEqual(48);
});

test("F-049 a click beside or under a dialog closes it at 1440 px", async ({ page }) => {
  for (const place of ["beside", "under"]) {
    const sheet = await openPicker(page, "foodsave", 1440);
    const box = await boxOf(sheet);
    const [x, y] = place === "beside" ? [box.right + 40, box.top + 40] : [720, (box.bottom + 900) / 2];
    await page.mouse.click(x, y);
    await expect(sheet, place).toBeHidden();
  }
});

/** Where to press so that the last food of the dialog's list is chosen. */
async function lastFood(sheet: Locator) {
  const row = sheet.getByRole("listitem").last().getByRole("button").first();
  await row.scrollIntoViewIfNeeded();
  const box = await boxOf(row);
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

for (const [name, query] of [["addsheet", ""], ["addingredient", "e"]] as const) {
  for (const width of [1440, 768]) {
    // The amount takes the focus after 120 ms, so the second press comes before that or after it.
    for (const pause of [60, 300]) {
      test(`F-236 a double click on the last food of ${name} opens its amount at ${width} px, ${pause} ms apart`, async ({ page }) => {
        const sheet = await openPicker(page, name, width);
        if (query) {
          await searchIn(sheet).fill(query);
          await page.waitForTimeout(600);
        }
        const { x, y } = await lastFood(sheet);
        await page.mouse.click(x, y);
        await page.waitForTimeout(pause);
        await page.mouse.click(x, y);
        await page.waitForTimeout(600);
        await shot(page, `${name}-${width}-${pause}`);
        await expect(sheet, "the dialog is still open").toBeVisible();
        expect((await boxOf(sheet)).bottom, "the second press was under the dialog").toBeLessThan(y);
        await expect(sheet.getByRole("textbox"), "the amount can be typed at once").toBeFocused();
      });
    }
  }
}

test("F-236 a press where the dialog was closes it a moment later at 1440 px", async ({ page }) => {
  const sheet = await openPicker(page, "addsheet", 1440);
  const { x, y } = await lastFood(sheet);
  await page.mouse.click(x, y);
  await page.waitForTimeout(1000);
  await page.mouse.click(x, y);
  await expect(sheet).toBeHidden();
});

test("F-236 a press beside the dialog closes it right after a press in it at 1440 px", async ({ page }) => {
  const sheet = await openPicker(page, "addsheet", 1440);
  const { x, y } = await lastFood(sheet);
  const { right } = await boxOf(sheet);
  await page.mouse.click(x, y);
  await page.mouse.click(right + 40, y);
  await expect(sheet).toBeHidden();
});

test("F-049 a dialog fades out as it closes at 1440 px", async ({ page }) => {
  await openPicker(page, "foodsave", 1440);
  await page.evaluate(() => {
    document.addEventListener("animationend", (event) => {
      const target = event.target as HTMLElement;
      if (target.matches("[data-slot=drawer-content][data-state=closed]")) document.body.dataset.faded = "yes";
    });
  });
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveAttribute("data-faded", "yes");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("F-049 the sheets keep their height on a phone", async ({ page }) => {
  for (const name of PICKERS) {
    const sheet = await openPicker(page, name, 390, 844);
    await shot(page, `${name}-390`);
    const box = await boxOf(sheet);
    expect.soft(box.bottom - box.top, `${name}: height`).toBeCloseTo(844, 0);
  }
});

for (const width of [1440, 1024, 768, 390]) {
  test(`F-238 the blocks of goals stay where its loading screen has them at ${width} px`, async ({ page, context, browser }) => {
    // Without scripts the page stays on the loading screen the server sends first.
    const still = await browser.newContext({
      javaScriptEnabled: false,
      storageState: await context.storageState(),
      viewport: { width, height: 900 },
    });
    const waiting = await still.newPage();
    await waiting.goto(new URL(SCREENS.goals, test.info().project.use.baseURL).href);
    const blocks = waiting.locator("main[aria-busy] > [data-slot=skeleton]");
    await blocks.first().waitFor();
    await shot(waiting, `goals-${width}-loading`);
    await expect(blocks).toHaveCount(2);
    const before = await boxesOf(await blocks.all());

    await openScreen(page, "goals", width);
    await shot(page, `goals-${width}-loaded`);
    const main = page.locator("main:not([aria-busy])");
    const after = await boxesOf([main.locator("> [data-slot=card]"), main.locator("> div:not([data-slot])")]);
    for (const [i, name] of ["goals", "account"].entries()) {
      expect.soft(before[i].left - after[i].left, `${name}: left side`).toBeCloseTo(0, 0);
      expect.soft(before[i].right - after[i].right, `${name}: right side`).toBeCloseTo(0, 0);
      // Text can wrap a little differently on another computer, and one line of it is 20 px.
      expect.soft(Math.abs(before[i].top - after[i].top), `${name}: px the top moves`).toBeLessThanOrEqual(i ? 20 : 0.5);
      expect.soft(Math.abs(before[i].bottom - after[i].bottom), `${name}: px the bottom moves`).toBeLessThanOrEqual(20);
    }

    const title = await boxOf(waiting.locator("main[aria-busy] > header"));
    const loadedTitle = await boxOf(main.locator("> header"));
    expect.soft(title.top - loadedTitle.top, "top of the title").toBeCloseTo(0, 0);
    expect.soft(title.bottom - loadedTitle.bottom, "bottom of the title").toBeCloseTo(0, 0);
    await still.close();
  });
}

for (const width of [1440, 390]) {
  test(`F-239 the note about typed entries on trends names no place at ${width} px`, async ({ page }) => {
    await openScreen(page, "trends", width);
    const note = SPLITS.trends.aside(page)[1];
    await note.scrollIntoViewIfNeeded();
    await shot(page, `trends-${width}`);
    // The charts stand above the note on a phone and beside it on a desktop.
    await expect(note).toContainText("lean on the numbers");
    await expect(note).not.toContainText(/\b(above|below|under|beside|left|right)\b/i);
  });
}

test.describe("loading screens", () => {
  // Without scripts the page stays on the loading screen the server sends first.
  test.use({ javaScriptEnabled: false });

  const loading = { trends: ["main", "main", "aside"], exercise: ["main", "aside"], goals: ["main", "aside"] };
  for (const [view, columns] of Object.entries(loading)) {
    test(`F-046 the loading screen of ${view} has the same two columns`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(SCREENS[view as keyof typeof SCREENS]);
      const blocks = page.locator("main[aria-busy] > [data-slot=skeleton]");
      await blocks.first().waitFor();
      await shot(page, `${view}-loading`);
      const boxes = await blocks.evaluateAll((all) =>
        all.map((el) => {
          const { left, right, top } = el.getBoundingClientRect();
          return { left, right, top };
        }),
      );
      expect(boxes.length).toBe(columns.length);
      const aside = boxes[columns.indexOf("aside")];
      expect.soft(aside.top - boxes[0].top, "the columns start at the same height").toBeCloseTo(0, 0);
      expect.soft(aside.right - aside.left, "width of the side column").toBeCloseTo(352, 0);
      for (const [i, column] of columns.entries()) {
        if (column === "main") expect.soft(aside.left - boxes[i].right, `block ${i + 1}: room beside it`).toBeCloseTo(12, 0);
      }
    });
  }

  for (const view of LIST_NAMES) {
    test(`F-046 the loading screen of ${view} is as wide as the page`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(SCREENS[view]);
      const blocks = page.locator("main[aria-busy] > [data-slot=skeleton]");
      await blocks.first().waitFor();
      await shot(page, `${view}-loading`);
      const block = await boxOf(blocks.first());
      expect.soft(block.right - block.left, "width of the first block").toBeCloseTo(1104, 0);
    });
  }

  test("F-046 the loading screen of a workout has two blocks in a row",async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(SCREENS.workout);
    const blocks = page.locator("main[aria-busy] > [data-slot=skeleton]");
    await blocks.first().waitFor();
    await shot(page, "workout-loading");
    await expect(blocks).toHaveCount(2);
    const [first, second] = [await boxOf(blocks.nth(0)), await boxOf(blocks.nth(1))];
    expect.soft(second.top - first.top, "the blocks start at the same height").toBeCloseTo(0, 0);
    expect.soft(second.left - first.right, "room between the columns").toBeCloseTo(12, 0);
    expect.soft(second.right - second.left, "both are as wide").toBeCloseTo(first.right - first.left, 0);
  });

  test("F-046 the loading screen of recipe has the same two columns", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(SCREENS.recipe);
    const blocks = page.locator("main[aria-busy] > [data-slot=skeleton]");
    await blocks.first().waitFor();
    await shot(page, "recipe-loading");
    await expect(blocks).toHaveCount(3);
    const [name, numbers, ingredients] = [await boxOf(blocks.nth(0)), await boxOf(blocks.nth(1)), await boxOf(blocks.nth(2))];
    expect.soft(ingredients.top - name.top, "the columns start at the same height").toBeCloseTo(0, 0);
    expect.soft(numbers.top - name.bottom, "room between the blocks of a column").toBeCloseTo(12, 0);
    for (const block of [name, numbers]) {
      expect.soft(block.right - block.left, "width of the narrow column").toBeCloseTo(352, 0);
      expect.soft(ingredients.left - block.right, "room between the columns").toBeCloseTo(12, 0);
    }
  });

  test("F-046 the loading screen of log has the same two columns", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(SCREENS.log);
    const blocks = page.locator("main[aria-busy] > [data-slot=skeleton]");
    await blocks.first().waitFor();
    await shot(page, "log-loading");
    await expect(blocks).toHaveCount(3);
    const [tools, day, meals] = [await boxOf(blocks.nth(0)), await boxOf(blocks.nth(1)), await boxOf(blocks.nth(2))];
    expect.soft(meals.top - tools.top, "the columns start at the same height").toBeCloseTo(0, 0);
    expect.soft(day.top - tools.bottom, "room between the blocks of a column").toBeCloseTo(12, 0);
    for (const block of [tools, day]) {
      expect.soft(block.right - block.left, "width of the day's column").toBeCloseTo(352, 0);
      expect.soft(meals.left - block.right, "room between the columns").toBeCloseTo(12, 0);
    }
  });
});
