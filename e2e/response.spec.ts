import { test, expect, type Locator, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

// The limit for a good Interaction to Next Paint: https://web.dev/articles/inp
const INP_GOOD_MS = 200;

test.use({ isMobile: true, hasTouch: true, serviceWorkers: "block" });

type Find = (page: Page) => Locator;
/** One tap, or one word typed, and what has to be on screen afterwards. `leave` closes what it opened. */
type Step = { what: string; on: Find; type?: string; shows: Find; leave?: boolean };

const button = (name: string | RegExp): Find => (page) => page.getByRole("button", { name }).first();
const link = (name: string | RegExp): Find => (page) => page.locator("main").getByRole("link", { name }).first();
const inSheet = (name: string | RegExp): Find => (page) => page.getByRole("dialog").getByRole("button", { name }).first();
const radio = (name: string, checked?: boolean): Find => (page) => page.getByRole("radio", { name, exact: true, checked });
const text = (words: string | RegExp): Find => (page) => page.getByText(words).filter({ visible: true }).first();
const title = (words: string | RegExp): Find => (page) => page.locator("main h1").filter({ hasText: words }).first();
const month = (words: string): Find => (page) => page.getByRole("status").filter({ hasText: words }).filter({ visible: true }).first();
const field = (label: string | RegExp): Find => (page) => page.getByRole("textbox", { name: label }).filter({ visible: true }).first();
const search: Find = (page) => page.getByRole("dialog").getByPlaceholder(/^Search (for a food|exercises)$/);
const failed = text("No connection. Try again.");

const opens = (view: keyof typeof OVERLAYS, leave = false): Step[] =>
  OVERLAYS[view].press.map((on: Find, index: number, all: Find[]) => ({
    what: `open ${view}, tap ${index + 1}`,
    on,
    shows: index === all.length - 1 ? OVERLAYS[view].area : (page: Page) => page.getByRole("dialog"),
    leave,
  }));

const MONTHS: Step[] = [
  { what: "a month back", on: button("Go to the Previous Month"), shows: month("November 2026") },
  { what: "a month on", on: button("Go to the Next Month"), shows: month("December 2026") },
];

const TAPS: Record<string, { on: keyof typeof SCREENS; steps: Step[] }> = {
  logmonth: {
    on: "logmonth",
    steps: [...MONTHS, { what: "a day", on: button(/^Monday, December 21/), shows: button("Add food to Breakfast") }],
  },
  foods: {
    on: "foods",
    steps: [
      { what: "a food", on: button(/^Corner cafe/), shows: (page) => page.getByRole("dialog"), leave: true },
      { what: "the search", on: (page) => page.locator("main input"), type: "miso", shows: button(/^Miso chicken/) },
    ],
  },
  recipes: { on: "recipes", steps: [{ what: "a recipe", on: link(/^Miso chicken/), shows: button("Add ingredient") }] },
  recipe: {
    on: "recipe",
    steps: [
      { what: "the name", on: (page) => page.locator("#recipe_name"), type: " two", shows: button("Save changes") },
      // Back saves what was typed first, so without an answer it stays here and says so.
      { what: "back", on: button("All recipes"), shows: failed },
    ],
  },
  goals: {
    on: "goals",
    steps: [
      { what: "Gain", on: radio("Gain"), shows: radio("Gain", true) },
      { what: "kg", on: radio("kg"), shows: radio("kg", true) },
      { what: "the rate", on: (page) => page.locator("[data-slot=slider]"), shows: (page) => page.getByRole("slider") },
      { what: "the calories", on: (page) => page.locator("#calorie_goal"), type: "2100", shows: button("Save") },
      // Last of the form, because it takes the targets away.
      { what: "strict mode", on: (page) => page.locator("#strict_mode"), shows: (page) => page.locator("#strict_mode[aria-checked=false]") },
      { what: "Privacy", on: link("Privacy"), shows: title("Privacy") },
    ],
  },
  progress: {
    on: "progress",
    steps: [
      { what: "All", on: radio("All"), shows: radio("All", true) },
      { what: "1M", on: radio("1M"), shows: radio("1M", true) },
      ...MONTHS,
      { what: "a lift", on: link("Barbell bench press"), shows: button("Unpin from Progress") },
    ],
  },
  trends: {
    on: "trends",
    steps: [
      { what: "a chart", on: (page) => page.locator("main .recharts-surface").first(), shows: (page) => page.locator(".recharts-tooltip-wrapper").first() },
      { what: "back", on: button("Back to the log"), shows: button("Add food to Breakfast") },
    ],
  },
  train: { on: "train", steps: [...MONTHS, { what: "Start", on: button("Start today's workout"), shows: failed }] },
  workout: {
    on: "workout",
    steps: [
      { what: "Add set", on: button("Add set"), shows: OVERLAYS.setform.area },
      { what: "the load", on: field(/^Load/), type: "95", shows: OVERLAYS.setform.area },
      { what: "warm-up", on: button("Log this as a warm-up set"), shows: (page) => page.locator("main form [aria-pressed=true]") },
      { what: "Cancel", on: button("Cancel"), shows: button("Add set") },
      { what: "a set", on: button("Edit set 1"), shows: OVERLAYS.setform.area },
      { what: "a lift", on: link("Pull-up"), shows: button("Back to training") },
    ],
  },
  exercise: {
    on: "exercise",
    steps: [
      { what: "the chart", on: (page) => page.locator("main .recharts-surface").first(), shows: (page) => page.locator("main .recharts-surface").first() },
      { what: "Unpin", on: button("Unpin from Progress"), shows: failed },
      { what: "back", on: button("Back to training"), shows: button("Past day") },
    ],
  },
  privacy: { on: "privacy", steps: [{ what: "Terms", on: link("Terms of Use"), shows: title("Terms") }] },
  terms: {
    on: "terms",
    steps: [
      { what: "Privacy", on: link("Privacy Policy"), shows: title("Privacy") },
      { what: "back", on: button("Back"), shows: title("Terms") },
    ],
  },
  notfound: { on: "notfound", steps: [{ what: "Go to Food", on: link("Go to Food"), shows: button("Add food to Breakfast") }] },
  addsheetmenu: {
    on: "log",
    steps: [
      ...opens("addsheetmenu"),
      { what: "Lunch", on: (page) => page.getByRole("menuitemradio", { name: "Lunch" }), shows: inSheet("Add to Lunch") },
    ],
  },
  entrydrawer: {
    on: "log",
    steps: [...opens("entrydrawer"), { what: "Edit amount", on: inSheet("Edit amount"), shows: inSheet("Save") }],
  },
  foodsave: {
    on: "foods",
    steps: [
      ...opens("foodsave"),
      { what: "the search", on: search, type: "chicken", shows: inSheet(/chicken/i) },
      { what: "Label", on: inSheet("Label"), shows: text("Photograph the nutrition panel") },
    ],
  },
  newrecipe: {
    on: "recipes",
    steps: [
      ...opens("newrecipe"),
      { what: "the name", on: (page) => page.locator("#new_recipe_name"), type: "Stew", shows: inSheet("Create") },
      { what: "Create", on: inSheet("Create"), shows: failed },
    ],
  },
  addingredient: {
    on: "recipe",
    steps: [
      ...opens("addingredient"),
      { what: "the search", on: search, type: "butter", shows: inSheet(/^Butter/) },
      { what: "a food", on: inSheet(/^Butter/), shows: inSheet("Back") },
    ],
  },
  deleterecipeconfirm: {
    on: "recipe",
    steps: [
      ...opens("deleterecipeconfirm"),
      { what: "Cancel", on: (page) => page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }), shows: button("Delete recipe") },
    ],
  },
  goalshint: { on: "goals", steps: opens("goalshint", true) },
  thememenu: {
    on: "goals",
    steps: ["Dark", "Strawberry matcha"].flatMap((theme) => [
      ...opens("thememenu"),
      { what: theme, on: (page: Page) => page.getByRole("menuitemradio", { name: theme }), shows: button("Appearance") },
    ]),
  },
  whichday: {
    on: "train",
    steps: [
      ...opens("whichday"),
      { what: "a month back", on: inSheet("Go to the Previous Month"), shows: month("November 2026") },
      { what: "a day", on: inSheet(/^Tuesday, November 10/), shows: inSheet(/^Log Tue, Nov 10/) },
    ],
  },
  weighin: {
    on: "progress",
    steps: [
      ...opens("weighin"),
      { what: "the weight", on: (page) => page.locator("#weigh_in"), type: "161", shows: inSheet("Save") },
      { what: "Save", on: inSheet("Save"), shows: failed },
    ],
  },
  exercisepicker: {
    on: "workout",
    steps: [
      ...opens("exercisepicker"),
      { what: "the search", on: search, type: "curl", shows: inSheet(/^Dumbbell curl/) },
      { what: "Create an exercise", on: inSheet("Create an exercise"), shows: inSheet("Back") },
    ],
  },
};

/** Keeps the longest time from a tap or a key to the next picture. The browser reports only 16 ms and up. */
const watch = (page: Page) =>
  page.addInitScript(() => {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { interactionId: number })[]) {
        // Without an id it is a pointer that only moved, which nobody waits for.
        if (!entry.interactionId) continue;
        // Not in a variable, because a link can load a new document.
        sessionStorage.slowest = Math.max(Number(sessionStorage.slowest ?? 0), entry.duration);
      }
    }).observe({ type: "event", durationThreshold: 16 } as PerformanceObserverInit);
  });

async function timeOf(page: Page, act: () => Promise<void>) {
  await page.evaluate(() => sessionStorage.removeItem("slowest"));
  await act();
  // Longer than any wait worth reporting, and than the pause after which a press is no longer half of a double click.
  await page.waitForTimeout(700);
  return page.evaluate(() => Number(sessionStorage.slowest ?? 0));
}

for (const [view, { on, steps }] of Object.entries(TAPS)) {
  test(`F-176 every tap on ${view} is answered within 200 ms`, async ({ page }) => {
    // The taps that save show their answer without storing anything.
    await page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort()));
    await watch(page);
    await open(page, SCREENS[on]);
    const times: string[] = [];
    for (const { what, on: target, type, shows, leave } of steps) {
      const control = target(page);
      const time = await timeOf(page, async () => {
        await control.tap();
        if (type) await control.pressSequentially(type, { delay: 50 });
      });
      await expect(shows(page), what).toBeVisible();
      times.push(`${what} ${time}`);
      expect.soft(time, `${what}: ms`).toBeLessThanOrEqual(INP_GOOD_MS);
      if (!leave) continue;
      await page.keyboard.press("Escape");
      await page.waitForTimeout(700);
    }
    console.log(`${view}: ${times.join(", ")}`);
    if (["progress", "thememenu", "addsheetmenu"].includes(view)) await shot(page, view);
  });
}

test("F-176 the strawberry background shows after the theme is chosen, and at once when a page loads", async ({ page }) => {
  await open(page, SCREENS.goals);
  const field = page.locator(".orb-field");
  await button("Appearance")(page).tap();
  await page.waitForTimeout(700);
  await page.getByRole("menuitemradio", { name: "Strawberry matcha" }).tap();
  await page.waitForTimeout(1000);
  await expect(field).toBeVisible();
  await expect(field).toHaveCSS("opacity", "1");

  await page.reload();
  await expect(field).toBeVisible();
  await expect(field, "no late arrival").toHaveCSS("animation-name", "none");
});

test("F-176 a tap that is answered late is counted as late", async ({ page }) => {
  await watch(page);
  await page.goto("/login");
  await page.setContent("<button>Slow</button>");
  await page.getByRole("button").evaluate((slow) =>
    slow.addEventListener("click", () => {
      const end = performance.now() + 300;
      while (performance.now() < end);
    }),
  );
  expect(await timeOf(page, () => page.getByRole("button").tap())).toBeGreaterThan(INP_GOOD_MS);
});
