import { test, expect, type Locator, type Page } from "./test";
import { freezeDate } from "../scripts/fix/measure/freeze.mjs";
import { MESSAGES, OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { SEED_NOW } from "../scripts/fix/seed-data.mjs";
import { coveredFocus, open } from "./press";
import { shot } from "./shots";

const OFFLINE = "You're offline. Changes won't save.";
const notice = (within: Page | Locator) => within.getByRole("status").filter({ hasText: OFFLINE });

/** Whole, on screen and with nothing drawn over it. */
async function expectShown(shown: Locator) {
  await expect(shown, "the notice").toBeInViewport({ ratio: 1, timeout: 3000 });
  const covered = () =>
    shown.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return !el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
  await expect.poll(covered, { message: "covered" }).toBe(false);
}

for (const view of Object.keys(SCREENS) as (keyof typeof SCREENS)[]) {
  test(`F-033 ${view} says that the app is offline until the connection is back`, async ({ page, context }) => {
    await open(page, SCREENS[view]);
    await expect(notice(page), "while online").toHaveCount(0);
    // A screen reader announces only what changes inside a region that was already there.
    await expect.soft(page.locator("[role=status]:empty").first(), "the empty region").toBeAttached({ timeout: 1000 });

    await context.setOffline(true);
    await shot(page, view);
    await expectShown(notice(page));
    const box = (await notice(page).boundingBox())!;
    const content = (await page.locator("main").boundingBox())!;
    expect(box.y + box.height, "clear of the page's content").toBeLessThanOrEqual(content.y);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expectShown(notice(page));
    await context.setOffline(false);
    await expect(notice(page), "back online").toHaveCount(0);
  });
}

const SHEETS = [
  "addsheet",
  "entrydrawer",
  "foodsave",
  "newrecipe",
  "addingredient",
  "deleterecipeconfirm",
  "whichday",
  "weighin",
  "exercisepicker",
] as const;

for (const view of SHEETS) {
  test(`F-033 ${view} says inside the sheet that the app is offline, and keeps what was typed`, async ({ page, context }) => {
    const { on, press, area } = OVERLAYS[view];
    await open(page, SCREENS[on as keyof typeof SCREENS]);
    for (const target of press) await target(page).click();
    const sheet: Locator = area(page);
    await expect(sheet).toBeVisible();
    const field = sheet.locator("input:not([type=file], [type=date]):visible").first();
    const typed = (await field.count()) > 0;
    if (typed) await field.fill("12");

    await context.setOffline(true);
    await shot(page, view);
    await expectShown(notice(sheet));
    if (typed) await expect(field, "what was typed").toHaveValue("12");

    await context.setOffline(false);
    await expect(notice(sheet), "back online").toHaveCount(0);
    if (typed) await expect(field, "what was typed").toHaveValue("12");
  });
}

test("F-033 the offline notice shows in full at 200% text on a narrow phone", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const view of ["addsheet", "deleterecipeconfirm"] as const) {
    const { on, press, area } = OVERLAYS[view];
    await open(page, SCREENS[on as keyof typeof SCREENS]);
    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await context.setOffline(true);
    await expectShown(notice(page));
    await shot(page, `${on}-200`);
    for (const target of press) await target(page).click();
    await expectShown(notice(area(page)));
    await shot(page, `${view}-200`);
    await context.setOffline(false);
  }
});

test("F-033 a pop-up message does not hide the offline notice", async ({ page, context }) => {
  const { on, press, area, undo } = MESSAGES.toast;
  await open(page, SCREENS[on as keyof typeof SCREENS]);
  for (const target of press) await target(page).click();
  try {
    await context.setOffline(true);
    await expectShown(notice(page));
    const above = (await notice(page).boundingBox())!;
    const bottom = above.y + above.height;
    await expect.poll(async () => (await area(page).boundingBox())!.y, { message: "top of the message" }).toBeGreaterThanOrEqual(bottom);
    await shot(page, "toast");
  } finally {
    // The delete is sent when the page closes, and the weigh-in must survive.
    await undo(page).click();
    await expect(area(page)).toBeHidden();
  }
});

/** The controls of the page that a bar covers when the focus goes back through them from the end. */
async function coveredGoingBack(page: Page, picture?: { of: string; name: string }) {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.locator("main").locator("a[href], button:enabled, input:enabled").filter({ visible: true }).last().focus();
  const covered = [];
  let steps = 0;
  for (; steps < 80; steps++) {
    await page.keyboard.press("Shift+Tab");
    // The browser scrolls to the control in its next frame.
    await page.waitForTimeout(40);
    if ((await page.locator("main :focus").count()) === 0) break;
    const hidden = await coveredFocus(page);
    if (hidden.name === picture?.of) await shot(page, picture.name);
    if (hidden.above > 0) covered.push(hidden);
  }
  expect(steps, "controls passed").toBeGreaterThan(5);
  return covered;
}

for (const view of ["log", "foods", "goals", "progress", "workout"] as const) {
  for (const [width, height] of [[390, 700], [1440, 600]]) {
    test(`F-233 going back by keyboard on ${view} at ${width} px, the offline bar covers no control`, async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      await open(page, SCREENS[view]);
      await context.setOffline(true);
      await expectShown(notice(page));
      const of = { goals: "How the macro split works", workout: "All sessions" }[view as string];
      expect(await coveredGoingBack(page, of ? { of, name: `${view}-${width}` } : undefined)).toEqual([]);
    });
  }
}

test("F-233 at 200% text the offline bar is higher and still covers no control", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, SCREENS.goals);
  await context.setOffline(true);
  await expectShown(notice(page));
  const before = (await notice(page).boundingBox())!.height;
  // While the bar shows, so that its height changes under way.
  await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
  await expect.poll(async () => (await notice(page).boundingBox())!.height).toBeGreaterThan(before * 1.5);
  expect(await coveredGoingBack(page, { of: "How the macro split works", name: "goals-200" })).toEqual([]);
});

test("F-233 a control at the top edge moves clear of the bar when the connection drops", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page, SCREENS.workout);
  const edit = page.getByRole("button", { name: /^Edit set 2/ }).first();
  await edit.focus();
  await edit.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 5));
  await expect.poll(async () => Math.round((await edit.boundingBox())!.y)).toBe(5);

  await context.setOffline(true);
  await expectShown(notice(page));
  await shot(page, "workout-focus");
  await expect(edit).toBeFocused();
  await expect.poll(async () => (await coveredFocus(page)).above, { message: "covered px", timeout: 3000 }).toBe(0);

  await context.setOffline(false);
  await expect(notice(page)).toHaveCount(0);
  const room = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
  await expect.poll(room, { message: "room kept for the bar while online" }).toBe(0);
});

const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name }).filter({ visible: true });

for (const [view, width] of [["log", 390], ["goals", 390], ["progress", 390], ["workout", 390], ["workout", 1440]] as const) {
  test(`F-234 offline, the tabs leave ${view} open at ${width} px and say why, and work again with the connection`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, SCREENS[view]);
    // Without its worker the app gives way to the browser's own error page instead.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    const screen = page.locator("main[data-kept]");
    await page.locator("main").evaluate((el) => void (el.dataset.kept = "yes"));
    const field = page.getByLabel("Daily calories");
    if (view === "goals") await field.fill("2150");

    await context.setOffline(true);
    for (const name of ["Progress", "Train", "Food", "Profile"]) {
      await tab(page, name).press("Enter");
      // A page that crashes tries again after a second, and only then gives way.
      await page.waitForTimeout(2000);
      if (name === "Progress") await shot(page, `${view}-tabs-${width}`);
      await expect(screen, `the screen after pressing ${name}`).toBeVisible({ timeout: 1000 });
      expect(new URL(page.url()).pathname, "the address").toBe(SCREENS[view]);
      await expect(page.getByText(`${name} can't load while you're offline.`), "the message").toBeInViewport({ ratio: 1, timeout: 1000 });
      await expect(tab(page, name), "the focus").toBeFocused();
    }
    await expectShown(notice(page));
    if (view === "goals") await expect(field, "what was typed").toHaveValue("2150");

    await context.setOffline(false);
    const other = view === "progress" ? "Food" : "Progress";
    await tab(page, other).click();
    await expect(page).toHaveURL(view === "progress" ? /\/log$/ : /\/progress$/);
    await expect(page.locator("main:not([aria-busy], [data-kept])"), "the other page").toBeVisible();
    await page.goBack();
    await expect(page, "Back").toHaveURL(new RegExp(`${SCREENS[view]}$`));
  });
}

const setText = (page: Page, size: string) =>
  page.evaluate((to) => void (document.documentElement.style.fontSize = to), size);
const toast = (page: Page) => page.locator("[data-sonner-toast]");
const topOf = async (shown: Locator) => Math.round((await shown.boundingBox())!.y);
const bottomOf = async (shown: Locator) => {
  const { y, height } = (await shown.boundingBox())!;
  return Math.round(y + height);
};

/** Waits until the message has slid in, and checks that it starts below the bar. */
async function expectUnderBar(page: Page) {
  const room = async () => (await topOf(toast(page))) - (await bottomOf(notice(page)));
  await expect.poll(room, { message: "px between the bar and the message", timeout: 3000 }).toBeGreaterThanOrEqual(8);
  await expectShown(notice(page));
  await expect(toast(page), "the message").toBeInViewport({ ratio: 1 });
}

for (const view of ["log", "goals", "workout"] as const) {
  test(`F-250 at 200% text on a narrow phone, a message on ${view} starts under the offline bar`, async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, SCREENS[view]);
    await setText(page, "200%");
    await context.setOffline(true);
    await expectShown(notice(page));
    await tab(page, "Progress").press("Enter");
    // Waits for the message to come to rest, and the pointer on it stops it from closing.
    await toast(page).hover();
    await shot(page, `${view}-message-200`);
    await expectUnderBar(page);
  });
}

test("F-250 a message that is shown moves down when the text under it grows", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, SCREENS.log);
  await context.setOffline(true);
  await expectShown(notice(page));
  await tab(page, "Progress").press("Enter");
  // The pointer stays on the message, which stops it from closing.
  await toast(page).hover();
  await setText(page, "200%");
  await expectUnderBar(page);
});

test("F-250 a message that is shown moves under the bar when the connection drops, and back up with it", async ({ page, context }) => {
  const { on, press, area, undo } = MESSAGES.toast;
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, SCREENS[on as keyof typeof SCREENS]);
  await setText(page, "200%");
  for (const target of press) await target(page).click();
  try {
    await page.waitForTimeout(600);
    const online = await topOf(area(page));
    await context.setOffline(true);
    await expectShown(notice(page));
    await shot(page, "dropped-200");
    await expectUnderBar(page);
    await context.setOffline(false);
    await expect(notice(page), "back online").toHaveCount(0);
    await expect.poll(() => topOf(area(page)), { message: "top of the message, online" }).toBe(online);
  } finally {
    // The delete is sent when the page closes, and the weigh-in must survive.
    await undo(page).click();
    await expect(area(page)).toBeHidden();
  }
});

for (const [width, height, size, top] of [
  [390, 844, "100%", 64],
  [390, 844, "200%", 128],
  [844, 390, "100%", 64],
  [844, 390, "200%", 128],
] as const) {
  test(`F-250 at ${width} by ${height} px and ${size} text, a message offline stays ${top} px from the top`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await open(page, SCREENS.log);
    await setText(page, size);
    await context.setOffline(true);
    await expectShown(notice(page));
    await tab(page, "Progress").press("Enter");
    await expect.poll(() => topOf(toast(page)), { message: "top of the message" }).toBe(top);
    await expectUnderBar(page);
    await shot(page, `log-${width}-${size.replace("%", "")}`);
  });
}

const link = (name: string | RegExp) => (page: Page) => page.locator("main").getByRole("link", { name }).first();
const button = (name: string | RegExp) => (page: Page) => page.locator("main").getByRole("button", { name }).first();
const day = (key: string) => (page: Page) => page.locator(`main td[data-day="${key}"] button`);

const WAYS_OUT: [view: keyof typeof SCREENS, what: string, control: (page: Page) => Locator, to: RegExp][] = [
  ["log", "the month", (page) => page.locator("main a[href='/log/month']"), /\/log\/month$/],
  ["log", "Foods", (page) => page.locator("main a[href='/foods']"), /\/foods$/],
  ["log", "Recipes", (page) => page.locator("main a[href='/recipes']"), /\/recipes$/],
  ["log", "Trends", (page) => page.locator("main a[href='/trends']"), /\/trends$/],
  ["logmonth", "a day", day("2026-12-10"), /\/log\?date=2026-12-10$/],
  ["logmonth", "Back", button("Back to the log"), /\/log$/],
  ["foods", "a recipe", button(/Miso chicken/), /\/recipes\/[\w-]+$/],
  ["foods", "Back", button("Back to the log"), /\/log$/],
  ["recipes", "a recipe", link(/Miso chicken/), /\/recipes\/[\w-]+$/],
  ["recipes", "Back", button("Back to the log"), /\/log$/],
  ["recipe", "Back", button("All recipes"), /\/recipes$/],
  ["trends", "Back", button("Back to the log"), /\/log$/],
  ["goals", "Privacy", link("Privacy"), /\/privacy$/],
  ["goals", "Terms", link("Terms"), /\/terms$/],
  ["progress", "a pinned lift", (page) => page.locator("main a[href^='/exercise/']").first(), /\/exercise\/\w+$/],
  ["train", "a trained day", day("2026-12-21"), /\/train\/[\w-]+$/],
  ["workout", "All sessions", button("All sessions"), /\/train\?browse=1$/],
  ["workout", "an exercise", (page) => page.locator("main h2 a[href^='/exercise/']").first(), /\/exercise\/\w+$/],
  ["exercise", "Back", button("Back to training"), /\/train$/],
  ["privacy", "Terms", link("Terms of Use"), /\/terms$/],
  ["terms", "Privacy", link("Privacy Policy"), /\/privacy$/],
  ["terms", "Back", button("Back"), /\/goals$/],
  ["notfound", "Go to Food", link("Go to Food"), /\/log$/],
];

for (const [view, what, control, to] of WAYS_OUT) {
  test(`F-240 offline, ${what} on ${view} leaves the screen open and says why, and works again with the connection`, async ({ page, context }) => {
    await open(page, SCREENS[view]);
    // Without its worker the app gives way to the browser's own error page instead.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.locator("main").evaluate((el) => void (el.dataset.kept = "yes"));

    await context.setOffline(true);
    await control(page).press("Enter");
    // A page that crashes tries again after a second, and only then gives way.
    await page.waitForTimeout(2000);
    await shot(page, `${view}-${what.toLowerCase().replaceAll(" ", "-")}`);
    await expect(page.locator("main[data-kept]"), "the screen").toBeVisible({ timeout: 1000 });
    expect(new URL(page.url()).pathname, "the address").toBe(SCREENS[view]);
    await expect(page.getByText("That page can't load while you're offline."), "the message").toBeInViewport({ ratio: 1, timeout: 1000 });
    await expect(control(page), "the focus").toBeFocused();

    await context.setOffline(false);
    await control(page).press("Enter");
    await expect(page, "with the connection").toHaveURL(to);
    await expect(page.locator("main:not([aria-busy], [data-kept])"), "the other page").toBeVisible();
  });
}

test("F-240 offline, Back still returns to the screen before it", async ({ page, context }) => {
  await open(page, "/log");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.locator("main a[href='/foods']").click();
  await expect(page.getByRole("heading", { name: "My foods" })).toBeVisible();
  await page.waitForLoadState("networkidle");

  await context.setOffline(true);
  await button("Back to the log")(page).press("Enter");
  await page.waitForTimeout(2000);
  await expect(page).toHaveURL(/\/log$/);
  await expect(page.locator("main a[href='/foods']")).toBeVisible();
});

/** Moves the page's clock on by a day. A reload starts at the first day again, as the server still is on that one. */
const nextDay = (page: Page) => page.evaluate(freezeDate, Date.parse(SEED_NOW) + 24 * 3_600_000);

const look = (page: Page, state: "hidden" | "visible") =>
  page.evaluate((to) => {
    Object.defineProperty(document, "visibilityState", { value: to, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

async function openMarked(page: Page, path: string) {
  await open(page, path);
  // Without its worker the app gives way to the browser's own error page instead.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.locator("main").evaluate((el) => void (el.dataset.kept = "yes"));
  return { kept: page.locator("main[data-kept]"), fresh: page.locator("main:not([aria-busy], [data-kept])") };
}

for (const view of ["log", "goals", "progress", "workout"] as const) {
  test(`F-243 offline, coming back to ${view} on a new day leaves it open, and it starts the day with the connection`, async ({ page, context }) => {
    const { kept, fresh } = await openMarked(page, SCREENS[view]);
    const field = page.getByLabel("Daily calories");
    if (view === "goals") await field.fill("2150");

    await context.setOffline(true);
    await look(page, "hidden");
    await nextDay(page);
    await look(page, "visible");
    await page.waitForTimeout(2000);
    await shot(page, `${view}-new-day`);
    await expect(kept, "the screen").toBeVisible({ timeout: 1000 });
    await expectShown(notice(page));
    if (view === "goals") await expect(field, "what was typed").toHaveValue("2150");

    await context.setOffline(false);
    await expect(fresh, "loaded again with the connection").toBeVisible();
    await expect(page, "the address").toHaveURL(new RegExp(`${SCREENS[view]}$`));
  });
}

test("F-243 a connection that returns behind another app starts the new day once the app is looked at", async ({ page, context }) => {
  const { kept, fresh } = await openMarked(page, "/log");
  await context.setOffline(true);
  await look(page, "hidden");
  await nextDay(page);
  await context.setOffline(false);
  await expect(notice(page), "back online").toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(kept, "while nobody looks").toBeAttached({ timeout: 1000 });
  await look(page, "visible");
  await expect(fresh, "once it is looked at").toBeVisible();
});

test("F-243 with a connection, a new day still starts at once, and the same day never does", async ({ page, context }) => {
  const { kept, fresh } = await openMarked(page, "/log");
  await look(page, "hidden");
  await context.setOffline(true);
  await look(page, "visible");
  await context.setOffline(false);
  await expect(notice(page), "back online").toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(kept, "on the same day").toBeVisible({ timeout: 1000 });

  await look(page, "hidden");
  await nextDay(page);
  await look(page, "visible");
  await expect(fresh, "on a new day").toBeVisible();
});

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
