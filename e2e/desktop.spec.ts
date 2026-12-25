import { test, expect, type Locator, type Page } from "./test";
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

const SPLITS: Record<"trends" | "exercise" | "log", Split> = {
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

test.describe("loading screens", () => {
  // Without scripts the page stays on the loading screen the server sends first.
  test.use({ javaScriptEnabled: false });

  for (const [view, columns] of Object.entries({ trends: ["main", "main", "aside"], exercise: ["main", "aside"] })) {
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
