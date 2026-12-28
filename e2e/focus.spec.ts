import { test, expect, type Locator, type Page } from "./test";
import { collectFocus, unseen } from "../scripts/fix/measure/marks.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
// Not Tab stops: the arrow keys move through a menu.
const MENUS = ["addsheetmenu", "thememenu"];
const LISTS = {
  addsheetmenu: OVERLAYS.addsheetmenu,
  thememenu: OVERLAYS.thememenu,
  musclegroup: {
    on: "workout",
    press: [
      ...OVERLAYS.exercisepicker.press,
      (page: Page) => page.getByRole("button", { name: "Create an exercise" }),
      (page: Page) => page.getByRole("combobox").first(),
    ],
    area: (page: Page) => page.getByRole("listbox"),
  },
};
const press = (name: string) => (page: Page) => page.getByRole("dialog").getByRole("button", { name, exact: true });
// The ingredient sheet lists no food until something is typed.
const searchFood = (page: Page) => ({
  click: () => page.getByRole("dialog").getByPlaceholder("Search for a food").fill("Plain Greek yogurt"),
});
const firstFood = (page: Page) => page.getByRole("dialog").locator("[data-slot=item]").filter({ visible: true }).first();
// The steps inside a sheet, each starting with a Back button.
const STEPS = {
  amountstep: { ...OVERLAYS.addsheet, press: [...OVERLAYS.addsheet.press, firstFood] },
  labelstep: { ...OVERLAYS.addsheet, press: [...OVERLAYS.addsheet.press, press("Label")] },
  describestep: { ...OVERLAYS.addsheet, press: [...OVERLAYS.addsheet.press, press("Describe")] },
  ingredientstep: { ...OVERLAYS.addingredient, press: [...OVERLAYS.addingredient.press, searchFood, firstFood] },
  newexercisestep: {
    ...OVERLAYS.exercisepicker,
    press: [...OVERLAYS.exercisepicker.press, press("Create an exercise")],
  },
};
const OPENED = { ...OVERLAYS, ...STEPS };
const TEXT_ONLY = ["goalshint"];
const VIEWS = [...Object.keys(SCREENS), ...Object.keys(OPENED)].filter(
  (view) => ![...MENUS, ...TEXT_ONLY].includes(view),
);
const PICTURED: Record<string, (page: Page) => ReturnType<Page["getByRole"]>> = {
  log: (page) => page.getByRole("button", { name: "Add food to Breakfast" }),
  foods: (page) => page.locator("li button").first(),
  recipes: (page) => page.locator("li a").first(),
  goals: (page) => page.getByLabel("Daily calories"),
  trends: (page) => page.locator("svg.recharts-surface").first(),
  deleterecipeconfirm: (page) => page.getByRole("alertdialog").getByRole("button", { name: "Delete" }),
  ...Object.fromEntries(Object.keys(STEPS).map((step) => [step, press("Back")])),
};

test.beforeEach(async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

for (const view of VIEWS) {
  test(`F-002 every Tab stop on ${view} shows its focus at 3:1`, async ({ page }) => {
    const overlay = OPENED[view as keyof typeof OPENED];
    await page.goto(SCREENS[(overlay?.on ?? view) as keyof typeof SCREENS], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    for (const target of overlay?.press ?? []) await target(page).click();
    const opened = overlay ? overlay.area(page) : page.locator("html");
    await opened.waitFor();
    // Charts and sheets animate in.
    await page.waitForTimeout(600);
    const area = await opened.elementHandle();
    if (view in STEPS) await expect(press("Back")(page)).toBeVisible();

    // The browser shows focus only after a key press.
    await page.keyboard.press("Tab");
    for (const theme of THEMES) {
      await page.evaluate(
        ([all, name]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(name as string);
        },
        [THEMES, theme] as const,
      );
      if (view in PICTURED) {
        await PICTURED[view](page).focus();
        await shot(page, `${view}-${theme}`, PICTURED[view](page));
      }
      const stops = await page.evaluate(collectFocus, area);
      expect.soft(stops.length, `${theme}: Tab stops`).toBeGreaterThan(0);
      const hidden: { el: string; name: string }[] = unseen(stops);
      expect.soft(hidden.map((stop) => `${stop.el} "${stop.name}"`), theme).toEqual([]);
    }
  });
}

test("F-002 a ring is measured against the colour it is drawn on", async ({ page }) => {
  await page.goto("about:blank");
  const drawnOn = (box: string) =>
    page.evaluate((style) => {
      document.body.innerHTML = `<div style="background:rgb(255,255,255);padding:20px">
        <div style="background:rgb(0,0,0);width:40px;${style}">
          <button style="display:block;width:100%;height:40px;border:0;margin:0;box-shadow:rgb(90,90,90) 0 0 0 3px"></button>
        </div></div>`;
      const { ringsOf } = globalThis as unknown as typeof paint;
      return ringsOf(document.querySelector("button")!).map((ring) => ring.layers[0]);
    }, box);

  // A filled calendar day: the fill stops where the button does.
  expect(await drawnOn("border:2px solid transparent;background-clip:padding-box")).toEqual([[255, 255, 255, 1]]);
  expect(await drawnOn("")).toEqual([[255, 255, 255, 1]]);
  // Here the fill reaches further than the button, on all sides or only on one.
  expect(await drawnOn("padding:8px")).toEqual([[0, 0, 0, 1]]);
  expect(await drawnOn("padding-top:8px")).toEqual([[0, 0, 0, 1]]);
  expect(await drawnOn("border:4px solid transparent")).toEqual([[0, 0, 0, 1]]);
});

test("F-002 a ring that a parent cuts off does not count as seen", async ({ page }) => {
  await page.goto("about:blank");
  const ringsIn = (box: string, button = "box-shadow:rgb(90,90,90) 0 0 0 3px") =>
    page.evaluate(
      ([outer, own]) => {
        document.body.innerHTML = `<div style="width:100px;height:60px;${outer}">
          <button style="display:block;width:100%;height:40px;border:0;margin:0;${own}"></button></div>`;
        const { ringsOf } = globalThis as unknown as typeof paint;
        return ringsOf(document.querySelector("button")!).length;
      },
      [box, button],
    );

  expect(await ringsIn("")).toBe(1);
  expect(await ringsIn("overflow:hidden")).toBe(0);
  expect(await ringsIn("overflow:hidden;padding:4px")).toBe(1);
  // One side is enough to break the ring.
  expect(await ringsIn("overflow:hidden;padding:4px 4px 4px 0")).toBe(0);
  expect(await ringsIn("overflow:hidden", "box-shadow:rgb(90,90,90) 0 0 0 3px inset")).toBe(1);
  expect(await ringsIn("overflow:hidden", "outline:2px solid rgb(90,90,90)")).toBe(0);
  expect(await ringsIn("overflow:hidden", "outline:2px solid rgb(90,90,90);outline-offset:-2px")).toBe(1);
  // Further down a scrolling box is out of sight only until it is scrolled to.
  const below = "box-shadow:rgb(90,90,90) 0 0 0 3px;margin-top:200px";
  expect(await ringsIn("overflow:auto;padding:4px", below)).toBe(1);
  expect(await ringsIn("overflow:hidden;padding:4px", below)).toBe(0);
});

test("F-003 a ring in a scrolling list counts when scrolling brings it into sight, whatever is around the list", async ({ page }) => {
  await page.goto("about:blank");
  const ringsIn = (outer: string, list: string, above = 200) =>
    page.evaluate(
      ([around, box, space]) => {
        document.body.innerHTML = `<div style="width:100px;height:60px;${around}">
          <div style="height:60px;box-sizing:border-box;${box}">
            <button style="display:block;width:100%;height:40px;border:0;margin:${space}px 0 0;box-shadow:rgb(90,90,90) 0 0 0 3px"></button>
          </div></div>`;
        const { ringsOf } = globalThis as unknown as typeof paint;
        return ringsOf(document.querySelector("button")!).length;
      },
      [outer, list, above] as const,
    );

  expect.soft(await ringsIn("overflow:hidden", "overflow:auto;padding:4px"), "out of sight").toBe(1);
  expect.soft(await ringsIn("overflow:auto", "overflow:auto;padding:4px"), "out of sight in two scrolling boxes").toBe(1);
  expect.soft(await ringsIn("overflow:hidden", "overflow:auto;padding:4px", 0), "in sight").toBe(1);
  // Scrolling cannot help when the list cuts the ring, or when what is around it cuts the list.
  expect.soft(await ringsIn("overflow:hidden", "overflow:auto"), "cut by the list").toBe(0);
  expect.soft(await ringsIn("overflow:hidden;height:30px", "overflow:auto;padding:4px"), "list cut below").toBe(0);
  expect.soft(await ringsIn("overflow:hidden;width:60px", "overflow:auto;padding:4px;width:100px"), "list cut beside").toBe(0);
  expect.soft(await ringsIn("overflow:hidden", "overflow:hidden;padding:4px"), "a list that does not scroll").toBe(0);
});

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
const holdsFocus = (area: Locator) => () => area.evaluate((el) => el.contains(document.activeElement));

async function openByKeyboard(page: Page, view: (typeof SHEETS)[number]) {
  const overlay = OVERLAYS[view];
  await page.goto(SCREENS[overlay.on as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  const opener: Locator = overlay.press[0](page);
  await opener.focus();
  await page.keyboard.press("Enter");
  const area: Locator = overlay.area(page);
  await area.waitFor();
  return { opener, area };
}

for (const [size, width] of [["phone", 390], ["desktop", 1280]] as const) {
  for (const view of SHEETS) {
    test(`F-020 ${view} takes the focus and Esc gives it back to its button, ${size} width`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const { opener, area } = await openByKeyboard(page, view);
      await expect.soft.poll(holdsFocus(area), "focus is inside once open").toBe(true);
      if (size === "phone") await shot(page, `${view}-open`);
      for (let n = 0; n < 3; n++) await page.keyboard.press("Tab");
      expect.soft(await holdsFocus(area)(), "focus is inside after three Tabs").toBe(true);

      await page.keyboard.press("Escape");
      await expect(area).toBeHidden();
      if (size === "phone") await shot(page, `${view}-closed`);
      await expect(opener).toBeFocused();
    });
  }
}

/** What has the focus: its place in the overlay (-1 for the overlay itself or anything outside), and a name to report. */
function focusAt(overlay: Element) {
  const el = document.activeElement!;
  return {
    index: [...overlay.querySelectorAll("*")].indexOf(el),
    name: el.getAttribute("aria-label") ?? el.getAttribute("placeholder") ?? (el.id || el.textContent!.slice(0, 40)),
  };
}

/** Every control the key reaches until it is back at the first one, or gets no further. */
async function goAround(page: Page, area: Locator, key: "Tab" | "Shift+Tab") {
  const reached = new Map<number, string>();
  let first: number | undefined;
  let last = -2;
  // A date field keeps the focus for its month, day, year and button.
  for (let same = 0, presses = 0; same < 5 && presses < 200; presses++) {
    await page.keyboard.press(key);
    const now = await area.evaluate(focusAt);
    same = now.index === last ? same + 1 : 0;
    if (same === 0 && now.index === first) return { reached, round: true };
    first ??= now.index;
    last = now.index;
    reached.set(now.index, now.name);
  }
  return { reached, round: false };
}

for (const [size, width] of [["phone", 390], ["desktop", 1280]] as const) {
  // A new recipe has one control until it has a name, so there is no way round.
  for (const view of SHEETS.filter((sheet) => sheet !== "newrecipe")) {
    test(`F-212 Shift+Tab goes around ${view} from the moment it opens, ${size} width`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const { area } = await openByKeyboard(page, view);
      // Some sheets focus a field late.
      await page.waitForTimeout(700);
      const back = await goAround(page, area, "Shift+Tab");
      if (view === "entrydrawer") await shot(page, `${view}-${size}`);
      const forward = await goAround(page, area, "Tab");
      expect.soft(forward.round, "Tab comes round").toBe(true);
      expect.soft(back.round, "Shift+Tab comes round").toBe(true);
      expect.soft([...back.reached.keys()], "Shift+Tab stays on the controls").not.toContain(-1);
      const missed = [...forward.reached].filter(([index]) => !back.reached.has(index)).map(([, name]) => name);
      expect.soft(missed, "only Tab reaches").toEqual([]);
    });
  }
}

test("F-020 the close button and the phone's Back give the focus back too", async ({ page }) => {
  const first = await openByKeyboard(page, "addsheet");
  await first.area.getByRole("button", { name: "Close" }).click();
  await expect(first.area).toBeHidden();
  await expect.soft(first.opener).toBeFocused();

  const second = await openByKeyboard(page, "addsheet");
  await page.goBack();
  await expect(second.area).toBeHidden();
  await expect(second.opener).toBeFocused();
});

test("F-020 the focus moves to a neighbour when the button that opened a sheet is gone", async ({ page }) => {
  const { area } = await openByKeyboard(page, "entrydrawer");
  await area.getByRole("button", { name: "Delete", exact: true }).click();
  try {
    await expect(area).toBeHidden();
    // Shorter than the five seconds the message stays, after which nothing can be taken back.
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.closest("main ul") !== null), { timeout: 2_000 })
      .toBe(true);
  } finally {
    // The delete is sent when the page closes, so it has to be taken back first.
    await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
  }
});

const FOOD_STEPS = [["addsheet", "Label"], ["addsheet", "Describe"], ["foodsave", "Label"], ["addingredient", "Label"]] as const;

for (const [size, width] of [["phone", 390], ["desktop", 1280]] as const) {
  for (const [view, step] of FOOD_STEPS) {
    test(`F-202 the focus stays in ${view} on the way to ${step} and back, ${size} width`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const { area } = await openByKeyboard(page, view);
      await expect(area.getByPlaceholder("Search for a food")).toBeFocused();
      // It takes the focus once more a moment later, which would send the key below to it.
      await page.waitForTimeout(500);

      for (const name of [step, "Back"]) {
        const button = area.getByRole("button", { name, exact: true });
        await button.press("Enter");
        await expect(button).toBeHidden();
        // Some steps focus a field late.
        await page.waitForTimeout(700);
        await shot(page, `${view}-${step}-${name}-${size}`);
        expect.soft(await holdsFocus(area)(), `focus is inside after ${name}`).toBe(true);
        await page.keyboard.press("Tab");
        expect.soft(await holdsFocus(area)(), `focus is inside one Tab after ${name}`).toBe(true);
      }
    });
  }

  for (const name of ["Add set", "Edit set 1", "Edit set 2"]) {
    test(`F-202 Cancel gives the focus back to ${name}, ${size} width`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(SCREENS.workout, { waitUntil: "networkidle" });
      await page.locator("main:not([aria-busy])").waitFor();
      const opener = page.getByRole("button", { name, exact: true }).first();
      await opener.press("Enter");
      const form = page.locator("main form");
      await expect(form.getByLabel(/^Load/)).toBeFocused();
      await form.getByRole("button", { name: "Cancel" }).press("Enter");
      await expect(form).toBeHidden();
      await shot(page, `${name.replaceAll(" ", "-")}-cancelled-${size}`);
      await expect(opener).toBeFocused();
    });
  }
}

for (const [view, list] of Object.entries(LISTS)) {
  test(`F-003 the arrow keys show the current item of ${view} at 3:1`, async ({ page }) => {
    await page.goto(SCREENS[list.on as keyof typeof SCREENS], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    for (const target of list.press) await target(page).click();
    const opened = list.area(page);
    await opened.waitFor();
    // Menus fade in.
    await page.waitForTimeout(600);
    const area = await opened.elementHandle();

    for (const theme of THEMES) {
      await page.evaluate(
        ([all, name]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(name as string);
        },
        [THEMES, theme] as const,
      );
      // The browser shows focus only after a key press.
      await page.keyboard.press("ArrowDown");
      // The list moves focus on a zero timer, which would otherwise take it from the item being
      // measured. Timers run in order, so one more waits for it.
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve)));
      await shot(page, `${view}-${theme}`);
      const items = await page.evaluate(collectFocus, area);
      expect.soft(items.length, `${theme}: items`).toBeGreaterThan(1);
      const hidden: { el: string; name: string }[] = unseen(items);
      expect.soft(hidden.map((item) => item.name), theme).toEqual([]);
      // Measuring takes the focus away, and the next arrow key needs it back.
      await opened.focus();
    }
  });
}
