import { readdirSync, readFileSync } from "node:fs";
import { test, expect, type BrowserContext } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { collectBoxes, offGrid } from "../scripts/fix/measure/scale.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const VIEWS = [...Object.keys(SCREENS), ...Object.keys(OVERLAYS)];
const PICTURED = ["log", "foods", "recipe", "goals", "progress", "trends", "train", "workout", "exercise", "addsheet", "entrydrawer", "thememenu"];

type Wrong = { el: string; name: string; px: number };

test.beforeEach(async ({ context }) => {
  for (const helper of Object.values(shown)) {
    await context.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

async function checkView(context: BrowserContext, view: string) {
  const page = await context.newPage();
  const overlay = OVERLAYS[view as keyof typeof OVERLAYS];
  await page.goto(SCREENS[(overlay?.on ?? view) as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  for (const target of overlay?.press ?? []) await target(page).click();
  const opened = overlay ? overlay.area(page) : page.locator("html");
  await opened.waitFor();
  // Charts and sheets are still moving before this.
  await page.waitForTimeout(1800);
  if (PICTURED.includes(view)) await shot(page, view);

  const boxes = await page.evaluate(collectBoxes, await opened.elementHandle());
  expect.soft(boxes.length, `${view}: boxes`).toBeGreaterThan(0);
  const wrong = (offGrid(boxes) as Wrong[]).map(({ el, name, px }) => `${px}px ${el} ${name}`);
  expect.soft([...new Set(wrong)], `${view}: off the 4 px grid`).toEqual([]);
  await page.close();
}

// Several pages at once, because each one waits for its charts.
for (let from = 0; from < VIEWS.length; from += 7) {
  const views = VIEWS.slice(from, from + 7);
  const names = views.join(", ");
  test(`F-007 every padding, margin and gap is on the 4 px grid: ${names}`, async ({ context }) => {
    await Promise.all(views.map((view) => checkView(context, view)));
  });
}

const CARD_SCREENS = ["log", "recipe", "goals", "progress", "trends", "train", "workout", "exercise"] as const;

async function checkCardGaps(context: BrowserContext, view: (typeof CARD_SCREENS)[number]) {
  const page = await context.newPage();
  await page.goto(SCREENS[view], { waitUntil: "networkidle" });
  const main = page.locator("main:not([aria-busy])");
  await main.waitFor();
  await page.waitForTimeout(600);
  await shot(page, view);

  const gaps = await main.evaluate(gapsBetweenCards);
  expect.soft(gaps.length, `${view}: gaps between cards`).toBeGreaterThan(0);
  expect.soft(gaps.filter((gap) => gap !== 12), `${view}: gaps other than 12 px`).toEqual([]);

  if (view === "progress" || view === "train") {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForTimeout(600);
    await shot(page, `${view}-wide`);
    const stacked = await main.evaluate(gapsBetweenCards);
    expect.soft(stacked.filter((gap) => gap !== 12), `${view} at 1280 px: gaps other than 12 px`).toEqual([]);
    expect.soft(await main.evaluate(gapsBetweenColumns), `${view} at 1280 px: gap between the columns`).toEqual([12]);
  }
  await page.close();
}

/** From each card up to the nearest one above it, unless a button or a list stands between them. */
function gapsBetweenCards(main: Element) {
  const boxes = (els: Iterable<Element>) =>
    [...els].map((el) => el.getBoundingClientRect()).filter((box) => box.height > 1);
  const cards = boxes(
    [...main.querySelectorAll("[data-slot=card]")].filter((card) => !card.parentElement?.closest("[data-slot=card]")),
  );
  const all = boxes(main.querySelectorAll("*"));
  const inLine = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right;
  return cards.flatMap((card) => {
    const above = cards.filter((other) => other.bottom <= card.top && inLine(other, card));
    if (above.length === 0) return [];
    const edge = Math.max(...above.map((other) => other.bottom));
    const parted = all.some((box) => box.top >= edge && box.bottom <= card.top && inLine(box, card));
    return parted ? [] : [Math.round(card.top - edge)];
  });
}

function gapsBetweenColumns(main: Element) {
  const blocks = [...main.children].map((el) => el.getBoundingClientRect()).filter((box) => box.height > 1);
  const gaps = blocks.flatMap((left) =>
    blocks
      .filter((right) => right.left >= left.right && right.top < left.bottom && left.top < right.bottom)
      .map((right) => Math.round(right.left - left.right)),
  );
  return [...new Set(gaps)];
}

test("F-008 cards sit 12 px apart, and so do the two columns of a wide screen", async ({ context }) => {
  await Promise.all(CARD_SCREENS.map((view) => checkCardGaps(context, view)));
});

async function checkMargins(context: BrowserContext, view: string) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(SCREENS[view as keyof typeof SCREENS], { waitUntil: "networkidle" });
  const main = page.locator("main:not([aria-busy])");
  await main.waitFor();
  await page.waitForTimeout(600);
  await shot(page, view);

  for (const [width, margin] of [[390, 16], [360, 16], [768, 24]]) {
    await page.setViewportSize({ width, height: 844 });
    const seen = await main.evaluate((el) => {
      const sides = (node: Element) => {
        const { paddingLeft, paddingRight } = getComputedStyle(node);
        return [parseFloat(paddingLeft), parseFloat(paddingRight)];
      };
      const area = (card: Element) => {
        const box = card.getBoundingClientRect();
        const [left, right] = sides(card);
        return { left: box.left + left, right: box.right - right };
      };
      return {
        margins: sides(el),
        // A block with sides of its own starts further in than the cards.
        inset: [...el.querySelectorAll(":scope > header, :scope > div:not([data-slot])")].flatMap(sides),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cutCalendars: [...el.querySelectorAll("[data-slot=calendar]")].filter((calendar) => {
          const room = area(calendar.closest("[data-slot=card]")!);
          const box = calendar.getBoundingClientRect();
          return box.left < room.left - 0.5 || box.right > room.right + 0.5;
        }).length,
      };
    });
    const at = `${view} at ${width} px`;
    expect.soft(seen.margins, `${at}: page margins`).toEqual([margin, margin]);
    expect.soft(seen.inset.filter((px) => px !== 0), `${at}: blocks set further in`).toEqual([]);
    expect.soft(seen.sideways, `${at}: scrolls sideways`).toBeLessThanOrEqual(0);
    expect.soft(seen.cutCalendars, `${at}: calendars wider than their card`).toBe(0);
  }
  await page.close();
}

test.describe(() => {
  // A desktop scrollbar would take 15 px that a phone gives to the page.
  test.use({ isMobile: true, hasTouch: true });

  for (let from = 0; from < Object.keys(SCREENS).length; from += 7) {
    const views = Object.keys(SCREENS).slice(from, from + 7);
    const names = views.join(", ");
    test(`F-009 page margins are 16 px on phones and 24 px from 768 px: ${names}`, async ({ context }) => {
      await Promise.all(views.map((view) => checkMargins(context, view)));
    });
  }
});

/** The page is no wider than the narrowest phone, and nothing to press reaches past its edge. */
async function checkNarrow(context: BrowserContext, view: string) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 320, height: 640 });
  const overlay = OVERLAYS[view as keyof typeof OVERLAYS];
  await page.goto(SCREENS[(overlay?.on ?? view) as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  for (const target of overlay?.press ?? []) await target(page).click();
  if (overlay) await overlay.area(page).waitFor();
  // Sheets slide in.
  await page.waitForTimeout(600);
  if (view === "train" || view === "whichday") await shot(page, `${view}-320`);
  const seen = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    past: [...document.querySelectorAll("button, a, input, [role=switch]")]
      .filter((el) => (globalThis as unknown as typeof shown).isShown(el))
      .filter((el) => el.getBoundingClientRect().right > 320.5 || el.getBoundingClientRect().left < -0.5)
      .map((el) => el.getAttribute("aria-label") ?? el.textContent),
  }));
  expect.soft(seen.width, `${view}: width of the page`).toBeLessThanOrEqual(320);
  expect.soft(seen.past, `${view}: past the edge`).toEqual([]);
  await page.close();
}

test.describe(() => {
  test.use({ isMobile: true, hasTouch: true });

  for (let from = 0; from < VIEWS.length; from += 7) {
    const views = VIEWS.slice(from, from + 7);
    test(`F-068 no screen is wider than a 320 px phone: ${views.join(", ")}`, async ({ context }) => {
      await Promise.all(views.map((view) => checkNarrow(context, view)));
    });
  }
});

const CALENDAR_SCREENS =["logmonth", "progress", "train"] as const;

async function checkCalendarCard(context: BrowserContext, view: (typeof CALENDAR_SCREENS)[number]) {
  const page = await context.newPage();
  await page.goto(SCREENS[view], { waitUntil: "networkidle" });
  const card = page.locator("main:not([aria-busy]) [data-slot=card]", { has: page.locator("[data-slot=calendar]") });
  await card.waitFor();
  await shot(page, view, card);

  // Seven full touch targets leave a 360 px phone 9 px a side.
  for (const [width, side] of [[390, 16], [360, 9]]) {
    await page.setViewportSize({ width, height: 844 });
    const seen = await card.evaluate((el) => {
      const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const calendar = el.querySelector("[data-slot=calendar]")!.getBoundingClientRect();
      return {
        padding: [paddingTop, paddingRight, paddingBottom, paddingLeft].map(parseFloat),
        room: Math.min(calendar.left - box.left, box.right - calendar.right),
      };
    });
    expect.soft(seen.padding, `${view} at ${width} px: card padding`).toEqual([16, side, 16, side]);
    expect.soft(seen.room, `${view} at ${width} px: room beside the calendar`).toBeGreaterThanOrEqual(side);
  }
  await page.close();
}

test.describe(() => {
  test.use({ isMobile: true, hasTouch: true });

  test("F-010 calendar cards have the same 16 px padding as other cards", async ({ context }) => {
    await Promise.all(CALENDAR_SCREENS.map((view) => checkCalendarCard(context, view)));
  });
});

test("F-116 the two chart cards on Progress place what goes with their title alike", async ({ page }) => {
  await page.goto(SCREENS.progress, { waitUntil: "networkidle" });
  const cards = page.locator("main [data-slot=card]");
  const heads = [
    { card: cards.filter({ has: page.getByLabel("Chart window") }), beside: page.getByLabel("Chart window") },
    { card: cards.filter({ hasText: "Pinned lifts" }), beside: page.getByText("Best 1RM, 6 weeks", { exact: true }) },
  ];
  for (const width of [320, 390, 600, 700, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(300);
    await shot(page, `heads-${width}`, heads[1].card);
    const places = [];
    for (const { card, beside } of heads) {
      const area = await card.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return { left: box.left + parseFloat(getComputedStyle(el).paddingLeft), right: box.right - parseFloat(getComputedStyle(el).paddingRight) };
      });
      const title = await card.getByRole("heading").evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
      const box = await beside.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
      const below = box.top >= title.bottom;
      places.push({
        place: below ? "below the title" : "beside the title",
        gap: below ? Math.round(box.top - title.bottom) : null,
        // The card's border counts for 1 px.
        atEdge: Math.abs(below ? box.left - area.left : area.right - box.right) <= 1.5,
      });
    }
    expect.soft(places[1], `${width} px: pinned lifts, like the weight chart`).toEqual(places[0]);
    expect.soft(places[0].atEdge, `${width} px: at the edge of the card`).toBe(true);
  }
});

test("F-007 no class sets a spacing of 6, 10 or 14 px", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file));
  const found = files.flatMap((file) =>
    readFileSync(`src/${file}`, "utf8")
      .split("\n")
      .flatMap((line, index) =>
        [...line.matchAll(/(?<=[\s:"'`!])-?(?:[pm][trblxyse]?|gap(?:-[xy])?|space-[xy])-[123]\.5(?!\d)/g)].map(
          ([what]) => `${file.replaceAll("\\", "/")}:${index + 1} ${what}`,
        ),
      ),
  );
  expect(found).toEqual([]);
});
