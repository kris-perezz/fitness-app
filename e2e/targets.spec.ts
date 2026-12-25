import type { Page } from "@playwright/test";
import { test, expect, type Locator } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { collectTargets, tooSmall } from "../scripts/fix/measure/targets.mjs";
import { answerLabel, upload } from "./label";
import { shot } from "./shots";

const TARGET = 44;

test.use({ isMobile: true, hasTouch: true });

const tooLow = (targets: Locator) =>
  targets.evaluateAll(
    (nodes, least) =>
      nodes
        .map((node) => ({ name: node.textContent, height: Math.round(node.getBoundingClientRect().height * 10) / 10 }))
        .filter(({ height }) => height < least)
        .map(({ name, height }) => `${name}: ${height}`),
    TARGET,
  );

// Nothing here is ever submitted, so the test data stays as it is.
test("F-024 the lists in Create an exercise and their options are 44 px high", async ({ page }) => {
  await page.goto(SCREENS.workout, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.getByRole("button", { name: "Add exercise" }).click();
  await page.getByRole("button", { name: "Create an exercise" }).click();
  const lists = page.getByRole("combobox");
  await expect(lists).toHaveCount(2);
  // The sheet slides in.
  await page.waitForTimeout(600);
  await shot(page, "form");
  expect.soft(await tooLow(lists), "lists").toEqual([]);

  for (const [index, name] of ["muscle-group", "equipment"].entries()) {
    await lists.nth(index).click();
    const options = page.getByRole("option");
    await options.first().waitFor();
    // The list grows as it opens.
    await page.waitForTimeout(300);
    await shot(page, `${name}-open`);
    expect.soft(await tooLow(options), `options of ${name}`).toEqual([]);

    // The long list scrolls, so the key has to bring the last one into sight.
    const last = options.last();
    await page.keyboard.press("End");
    await expect.soft(last).toBeFocused();
    await expect.soft(last).toBeInViewport({ ratio: 1 });
    await shot(page, `${name}-last`);
    const chosen = (await last.textContent())!;
    await last.click();
    await expect(page.getByRole("listbox")).toBeHidden();
    await expect(lists.nth(index)).toHaveText(chosen);
  }
  await shot(page, "chosen");
});

const GROUPED = "[data-slot=input-group]";
const FIELDS = {
  foods: { on: "foods", press: [], area: (page: Page) => page.locator("main") },
  addsheet: OVERLAYS.addsheet,
  foodsave: OVERLAYS.foodsave,
  addingredient: OVERLAYS.addingredient,
  exercisepicker: OVERLAYS.exercisepicker,
  weighin: OVERLAYS.weighin,
};

const box = async (target: Locator) => (await target.boundingBox())!;

async function open(page: Page, view: { on: string; press: ((page: Page) => Locator)[]; area: (page: Page) => Locator }) {
  await page.goto(SCREENS[view.on as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  for (const target of view.press) await target(page).click();
  const area = view.area(page);
  await area.waitFor();
  // The sheet slides in.
  await page.waitForTimeout(600);
  return area;
}

for (const [view, where] of Object.entries(FIELDS)) {
  test(`F-038 the field on ${view} can be tapped over the full height of its border`, async ({ page }) => {
    const area = await open(page, where);
    const group = area.locator(GROUPED).first();
    const field = group.getByRole("textbox");
    await shot(page, view);

    const [outer, inner] = [await box(group), await box(field)];
    expect.soft(inner.height, "height of the field").toBeGreaterThanOrEqual(TARGET);
    expect.soft(inner.width, "width of the field").toBeGreaterThanOrEqual(TARGET);
    // A field taller than its border would answer to taps outside of it.
    expect.soft(Math.abs(inner.height - outer.height), "field against its border").toBeLessThan(1);
    expect.soft(Math.abs(inner.y - outer.y), "top of the field against its border").toBeLessThan(1);

    for (const [edge, y] of [["top", outer.y + 2], ["bottom", outer.y + outer.height - 2]] as const) {
      await field.evaluate((node) => (node as HTMLElement).blur());
      await page.touchscreen.tap(outer.x + outer.width / 2, y);
      await expect.soft(field, `after a tap at the ${edge}`).toBeFocused({ timeout: 2_000 });
    }
  });
}

// Controls grow with a transition and push down what is below them, so a place read too early is wrong.
const resize = (page: Page, text: number) =>
  page.evaluate(async (size) => {
    document.documentElement.style.fontSize = `${size}%`;
    const growing = () => document.getAnimations().filter((animation) => animation instanceof CSSTransition);
    while (growing().length) {
      await Promise.allSettled(growing().map((transition) => transition.finished));
      await new Promise(requestAnimationFrame);
    }
  }, text);

test("F-227 every control is where it stays once the text has been made larger", async ({ page }) => {
  const main = await open(page, { on: "goals", press: [], area: (page) => page.locator("main") });
  const places = () =>
    main.locator("button, input, a, [data-slot=slider]").evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return [x, y + scrollY, width, height].map(Math.round).join(" ");
      }),
    );
  await resize(page, 200);
  const early = await places();
  await page.waitForTimeout(600);
  const late = await places();
  expect(early.length, "controls").toBeGreaterThan(10);
  expect(early.filter((place, index) => place !== late[index]), "controls that moved afterwards").toEqual([]);
});

for (const text of [100, 200]) {
  test(`F-040 a weigh-in opens from anywhere on its row at ${text}% text`, async ({ page }) => {
    const main = await open(page, { on: "progress", press: [], area: (page) => page.locator("main") });
    await resize(page, text);
    const row = main.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Edit / }) }).first();
    const dialog = page.getByRole("dialog");
    await row.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await shot(page, `weigh-ins-${text}`);

    const button = await box(row.getByRole("button"));
    expect.soft(button.height, "height").toBeGreaterThanOrEqual(TARGET);
    const [day, weight] = [await box(row.locator("[data-slot=item-title]")), await box(row.locator("[data-slot=item-actions]"))];
    // The words can be wider than the box that holds them.
    const wordsEnd = await row.locator("[data-slot=item-title]").evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect().right;
    });
    expect.soft(weight.x >= wordsEnd || weight.y >= day.y + day.height, "the weight is clear of the day").toBe(true);

    const outer = await box(row);
    const middle = outer.y + outer.height / 2;
    // Not the corners: a row with the keyboard focus has round ones.
    const spots = {
      "the date": [outer.x + 40, middle],
      "the left edge": [outer.x + 3, middle],
      "the right edge": [outer.x + outer.width - 3, middle],
      "the top edge": [outer.x + outer.width / 2, outer.y + 3],
      "the bottom edge": [outer.x + outer.width / 2, outer.y + outer.height - 4],
    };
    for (const [spot, [x, y]] of Object.entries(spots)) {
      await page.touchscreen.tap(x, y);
      await expect.soft(dialog, `after a tap on ${spot}`).toBeVisible({ timeout: 2_000 });
      if (!(await dialog.isVisible())) continue;
      await page.waitForTimeout(600);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect.soft(row.getByRole("button"), `focus after closing, ${spot}`).toBeFocused();
      await page.waitForTimeout(300);
    }

    // Too short a swipe to delete, and it must not open the row it ends on either.
    await page.mouse.move(outer.x + outer.width / 2, middle);
    await page.mouse.down();
    await page.mouse.move(outer.x + outer.width / 2 - 30, middle, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    await expect.soft(dialog, "after a short swipe").toBeHidden();
  });

  test(`F-040 the links to the pinned lifts are 44 px at ${text}% text`, async ({ page }) => {
    const main = await open(page, { on: "progress", press: [], area: (page) => page.locator("main") });
    await resize(page, text);
    const links = main.locator('a[href^="/exercise/"]');
    await links.first().waitFor();
    await shot(page, `pinned-${text}`, links);
    expect.soft(await links.count(), "links").toBeGreaterThan(1);
    for (const link of await links.all()) {
      const name = await link.textContent();
      const size = await box(link);
      expect.soft(size.height, `height of ${name}`).toBeGreaterThanOrEqual(TARGET);
      expect.soft(size.width, `width of ${name}`).toBeGreaterThanOrEqual(TARGET);
      expect.soft(size.x + size.width, `right side of ${name}`).toBeLessThanOrEqual(page.viewportSize()!.width);
    }

    const last = links.last();
    await last.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const { x, y, width } = await box(last);
    await page.touchscreen.tap(x + width / 2, y + 2);
    await expect(page).toHaveURL(/\/exercise\//);
  });
}

test("F-038 Close in the add sheet is 44 px and stays in line with the content", async ({ page }) => {
  const sheet = await open(page, OVERLAYS.addsheet);
  const close = sheet.getByRole("button", { name: "Close", exact: true });
  await shot(page, "close");
  const size = await box(close);
  expect.soft(size.width, "width").toBeGreaterThanOrEqual(TARGET);
  expect.soft(size.height, "height").toBeGreaterThanOrEqual(TARGET);

  const cross = await box(close.locator("svg"));
  const content = await box(sheet.locator(GROUPED).first());
  expect.soft(Math.abs(cross.x + cross.width - content.x - content.width), "cross against the content").toBeLessThanOrEqual(2);
  expect.soft(size.x + size.width, "right side of the button").toBeLessThanOrEqual(page.viewportSize()!.width);

  // Beside the cross, where a 32 px button does not reach.
  await page.touchscreen.tap(cross.x - 12, cross.y + cross.height / 2);
  await expect(sheet).toBeHidden({ timeout: 5_000 });
});

const PROFILE = { on: "goals", press: [], area: (page: Page) => page.locator("main") };

/** The points just inside `least` px around the middle of `target` that something else answers for. */
const missed = (target: Locator, answers: string, sides: ("x" | "y")[] = ["x", "y"], least = TARGET) =>
  target.evaluate(
    (node, { answers, sides, reach }) => {
      node.scrollIntoView({ block: "center" });
      const { x, y, width, height } = node.getBoundingClientRect();
      const across = sides.includes("x") ? [-reach, 0, reach] : [0];
      const down = sides.includes("y") ? [-reach, 0, reach] : [0];
      return across.flatMap((dx) =>
        down
          .filter((dy) => !document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy)?.closest(answers)?.contains(node))
          .map((dy) => `${dx},${dy}`),
      );
    },
    { answers, sides, reach: least / 2 - 1 },
  );

for (const text of [100, 200]) {
  test(`F-041 the switches on Profile answer over 44 px at ${text}% text`, async ({ page }) => {
    const main = await open(page, PROFILE);
    await resize(page, text);
    // A switch grows with a transition.
    await page.waitForTimeout(400);
    const names = ["Strict mode", "Adaptive expenditure"];
    // Before anything scrolls to them, because that also moves the card sideways, which a thumb cannot do.
    for (const name of names) {
      const { x, width } = await box(main.getByRole("switch", { name, exact: true }));
      expect.soft(x + width, `right side of ${name}`).toBeLessThanOrEqual(page.viewportSize()!.width);
    }
    await shot(page, `switches-${text}`);
    for (const name of names) {
      const target = main.getByRole("switch", { name, exact: true });
      expect.soft(await missed(target, "[role=switch]"), name).toEqual([]);
    }

    const adaptive = main.getByRole("switch", { name: "Adaptive expenditure", exact: true });
    for (const [edge, dy] of [["top", 1 - TARGET / 2], ["bottom", TARGET / 2 - 1]] as const) {
      const before = await adaptive.getAttribute("aria-checked");
      const { x, y, width, height } = await box(adaptive);
      await page.touchscreen.tap(x + width / 2, y + height / 2 + dy);
      await expect.soft(adaptive, `after a tap at the ${edge}`).not.toHaveAttribute("aria-checked", before!, { timeout: 2_000 });
    }
  });

  test(`F-041 the rate slider answers over 44 px at ${text}% text`, async ({ page }) => {
    const main = await open(page, PROFILE);
    await resize(page, text);
    const root = main.locator("[data-slot=slider]");
    const thumb = main.getByRole("slider");
    await shot(page, `rate-${text}`, root);
    expect.soft((await box(root)).height, "height").toBeGreaterThanOrEqual(TARGET);
    expect.soft(await missed(root, "[data-slot=slider]", ["y"]), "above and below").toEqual([]);

    for (const [edge, share, dy] of [["top", 0.2, 1 - TARGET / 2], ["bottom", 0.8, TARGET / 2 - 1]] as const) {
      const before = await thumb.getAttribute("aria-valuenow");
      const { x, y, width, height } = await box(root);
      await page.touchscreen.tap(x + width * share, y + height / 2 + dy);
      await expect.soft(thumb, `after a tap at the ${edge}`).not.toHaveAttribute("aria-valuenow", before!, { timeout: 2_000 });
    }
    // A press on the handle changes nothing, so it may not cover the next step. Not tapped: Chrome moves a near tap onto it.
    const covered = await thumb.evaluate((node) => {
      const track = node.closest("[data-slot=slider]")!.getBoundingClientRect();
      const { x, y, width, height } = node.getBoundingClientRect();
      const [least, most] = ["aria-valuemin", "aria-valuemax"].map((name) => Number(node.getAttribute(name)));
      const step = (track.width * 0.05) / (most - least);
      return [-step, step].filter((dx) => node.contains(document.elementFromPoint(x + width / 2 + dx, y + height / 2)));
    });
    expect.soft(covered, "steps under the handle").toEqual([]);
  });

  test(`F-041 the unit buttons and the links at the foot of Profile are 44 px at ${text}% text`, async ({ page }) => {
    const main = await open(page, PROFILE);
    await resize(page, text);
    const kg = main.getByRole("radio", { name: "kg", exact: true });
    const links = ["Privacy", "Terms"].map((name) => main.getByRole("link", { name, exact: true }));
    await shot(page, `units-${text}`, kg);
    await shot(page, `links-${text}`, links[0]);
    for (const target of [main.getByRole("radio", { name: "lb", exact: true }), kg, ...links]) {
      const name = await target.textContent();
      await target.evaluate((node) => node.scrollIntoView({ block: "center" }));
      const size = await box(target);
      expect.soft(size.height, `height of ${name}`).toBeGreaterThanOrEqual(TARGET);
      expect.soft(size.width, `width of ${name}`).toBeGreaterThanOrEqual(TARGET);
      expect.soft(size.x + size.width, `right side of ${name}`).toBeLessThanOrEqual(page.viewportSize()!.width);
    }

    await kg.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const unit = await box(kg);
    await page.touchscreen.tap(unit.x + unit.width / 2, unit.y + 2);
    await expect.soft(kg).toBeChecked({ timeout: 2_000 });
    await links[1].evaluate((node) => node.scrollIntoView({ block: "center" }));
    const terms = await box(links[1]);
    await page.touchscreen.tap(terms.x + terms.width / 2, terms.y + 2);
    await expect(page).toHaveURL(/\/terms/);
  });
}

// Pressed between sets, with tired hands.
const GYM_TARGET = 48;

for (const text of [100, 200]) {
  for (const { opener, submit, count } of [
    { opener: "Add set", submit: "Add set", count: 3 },
    { opener: "Edit set 1", submit: "Save", count: 4 },
  ]) {
    test(`F-042 the buttons of the form behind ${opener} answer over 48 px at ${text}% text`, async ({ page }) => {
      const form = await open(page, {
        on: "workout",
        press: [(page) => page.getByRole("button", { name: opener }).first()],
        area: OVERLAYS.setform.area,
      });
      await resize(page, text);
      // A button that is switched off answers to nothing.
      await form.getByLabel(/^Load/).fill("205");
      await form.getByLabel("Reps", { exact: true }).fill("8");
      await expect(form.getByRole("button", { name: submit, exact: true })).toBeEnabled();
      const warmup = form.getByRole("button", { name: /warm-up/ });
      const cancel = form.getByRole("button", { name: "Cancel", exact: true });
      await page.waitForTimeout(400);
      await shot(page, `${submit === "Save" ? "edit" : "add"}-${text}`, cancel);

      const buttons = await form.getByRole("button").all();
      expect.soft(buttons.length, "buttons").toBe(count);
      for (const button of buttons) {
        const name = (await button.getAttribute("aria-label")) ?? (await button.textContent());
        const { x, width, height } = await box(button);
        expect.soft(height, `height of ${name}`).toBeGreaterThanOrEqual(GYM_TARGET);
        expect.soft(width, `width of ${name}`).toBeGreaterThanOrEqual(TARGET);
        expect.soft(x + width, `right side of ${name}`).toBeLessThanOrEqual(page.viewportSize()!.width);
        expect.soft(await missed(button, "button", ["y"], GYM_TARGET), `above and below ${name}`).toEqual([]);
      }

      for (const bin of await form.getByRole("button", { name: "Delete this set" }).all()) {
        const own = await box(bin);
        for (const other of await Promise.all(buttons.map(box))) {
          if (other.x === own.x && other.y === own.y) continue;
          const across = Math.max(other.x - own.x - own.width, own.x - other.x - other.width);
          const down = Math.max(other.y - own.y - own.height, own.y - other.y - other.height);
          expect.soft(Math.max(across, down), "room around Delete this set").toBeGreaterThanOrEqual(8);
        }
      }

      await warmup.evaluate((node) => node.scrollIntoView({ block: "center" }));
      for (const [edge, dy] of [["top", 1 - GYM_TARGET / 2], ["bottom", GYM_TARGET / 2 - 1]] as const) {
        const before = await warmup.getAttribute("aria-pressed");
        const { x, y, width, height } = await box(warmup);
        await page.touchscreen.tap(x + width / 2, y + height / 2 + dy);
        await expect.soft(warmup, `after a tap at the ${edge}`).not.toHaveAttribute("aria-pressed", before!, { timeout: 2_000 });
      }
      await cancel.evaluate((node) => node.scrollIntoView({ block: "center" }));
      const { x, y, width, height } = await box(cancel);
      await page.touchscreen.tap(x + width / 2, y + height / 2 + 1 - GYM_TARGET / 2);
      await expect(form).toBeHidden();
    });
  }

  test(`F-042 the exercise names in a workout answer over 48 px at ${text}% text`, async ({ page }) => {
    const main = await open(page, { on: "workout", press: [], area: (page) => page.locator("main") });
    await resize(page, text);
    const links = main.locator('h2 a[href^="/exercise/"]');
    await shot(page, `names-${text}`, links.first());
    expect.soft(await links.count(), "links").toBeGreaterThan(1);
    for (const link of await links.all()) {
      const name = await link.textContent();
      expect.soft(await missed(link, "a", ["x", "y"], GYM_TARGET), `${name}`).toEqual([]);
      const { x, width } = await box(link);
      const cross = await box(main.getByRole("button", { name: `Remove ${name}`, exact: true }));
      expect.soft(cross.x - x - width, `room between ${name} and its Remove`).toBeGreaterThanOrEqual(8);
    }

    const last = links.last();
    await last.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const { x, y, width, height } = await box(last);
    await page.touchscreen.tap(x + width / 2, y + height / 2 + 1 - GYM_TARGET / 2);
    await expect(page).toHaveURL(/\/exercise\//);
  });
}

// Never pressed, so the test data stays as it is.
const DELETES = {
  recipe: { on: "recipe", press: [], area: (page: Page) => page.locator("main"), name: "Delete recipe" },
  goals: { on: "goals", press: [], area: (page: Page) => page.locator("main"), name: "Delete my account" },
  entrydrawer: { ...OVERLAYS.entrydrawer, name: "Delete" },
  weighin: { ...OVERLAYS.weighin, name: "Delete" },
  editfood: {
    on: "foods",
    press: [(page: Page) => page.getByRole("button", { name: "Corner cafe grilled" })],
    area: (page: Page) => page.getByRole("dialog", { name: /^Edit / }),
    name: "Delete food",
  },
};

/** What shares a row with a button, is closer to it than `least`, or misses its left edge by a few px. */
function closeTo(button: Element, least: number) {
  const column = (el: Element) => el.closest("[role=dialog], main > div, main");
  const own = button.getBoundingClientRect();
  const found = { beside: [] as string[], close: [] as string[], uneven: [] as string[], seen: 0 };
  for (const other of column(button)!.querySelectorAll("button, a, input, [role=slider]")) {
    if (other === button || column(other) !== column(button)) continue;
    const { left, right, ...upright } = other.getBoundingClientRect().toJSON() as DOMRect;
    let { top, bottom } = upright;
    // What is scrolled out of sight under the buttons of a sheet cannot be pressed.
    for (let around = other.parentElement; around; around = around.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(around).overflowY)) continue;
      const edge = around.getBoundingClientRect();
      [top, bottom] = [Math.max(top, edge.top), Math.min(bottom, edge.bottom)];
    }
    if (bottom <= top || right - left <= 1) continue;
    found.seen++;
    const says = (other.getAttribute("aria-label") ?? (other.textContent || other.id)).slice(0, 40);
    const across = Math.max(own.left - right, left - own.right);
    const down = Math.max(own.top - bottom, top - own.bottom);
    // Half a pixel for rounding: joined buttons share an edge.
    if (down < -0.5) found.beside.push(says);
    if (Math.max(across, down) < least - 0.5) found.close.push(`${says}: ${Math.round(Math.max(across, down))}`);
    const off = Math.abs(left - own.left);
    if (other.matches("[role=radio]") && off > 0.5 && off < 4.5) found.uneven.push(`${says}: ${off}`);
  }
  return found;
}

for (const [view, where] of Object.entries(DELETES)) {
  test(`F-057 ${where.name} on ${view} says so and keeps away from every other button`, async ({ page }) => {
    for (const width of [390, 360, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const area = await open(page, where);
      const remove = area.getByRole("button", { name: where.name, exact: true });
      await remove.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await shot(page, `${view}-${width}`);
      const { beside, close, uneven, seen } = await remove.evaluate(closeTo, 12);
      expect(seen, `${width} px: other controls`).toBeGreaterThan(0);
      expect.soft(await remove.innerText(), `${width} px: its words`).toContain(where.name);
      expect.soft(beside, `${width} px: on the same row`).toEqual([]);
      expect.soft(close, `${width} px: closer than 12 px`).toEqual([]);
      expect.soft(uneven, `${width} px: just off its left edge`).toEqual([]);
      expect.soft((await box(remove)).height, `${width} px: height`).toBeGreaterThanOrEqual(TARGET);
    }
  });
}

// Only ever cancelled, so the test data stays as it is.
const CONFIRMATIONS = {
  "Delete recipe": OVERLAYS.deleterecipeconfirm,
  "Remove an exercise": {
    on: "workout",
    press: [(page: Page) => page.getByRole("button", { name: /^Remove / }).first()],
    area: OVERLAYS.deleterecipeconfirm.area,
  },
};

for (const text of [100, 200]) {
  for (const [name, where] of Object.entries(CONFIRMATIONS)) {
    test(`F-043 the buttons of the confirmation behind ${name} are 44 px at ${text}% text`, async ({ page }) => {
      const dialog = await open(page, where);
      await resize(page, text);
      await page.waitForTimeout(400);
      const cancel = dialog.getByRole("button", { name: "Cancel", exact: true });
      await shot(page, `${name.toLowerCase().replaceAll(" ", "-")}-${text}`);

      const buttons = await dialog.getByRole("button").all();
      expect.soft(buttons.length, "buttons").toBe(2);
      for (const button of buttons) {
        const label = await button.textContent();
        const { x, width, height } = await box(button);
        expect.soft(height, `height of ${label}`).toBeGreaterThanOrEqual(TARGET);
        expect.soft(width, `width of ${label}`).toBeGreaterThanOrEqual(TARGET);
        expect.soft(x, `left side of ${label}`).toBeGreaterThanOrEqual(0);
        expect.soft(x + width, `right side of ${label}`).toBeLessThanOrEqual(page.viewportSize()!.width);
        expect.soft(await missed(button, "button"), `around ${label}`).toEqual([]);
      }
      const [one, other] = await Promise.all(buttons.map(box));
      const across = Math.max(other.x - one.x - one.width, one.x - other.x - other.width);
      const down = Math.max(other.y - one.y - one.height, one.y - other.y - other.height);
      expect.soft(Math.max(across, down), "room between the buttons").toBeGreaterThanOrEqual(8);

      await cancel.evaluate((node) => node.scrollIntoView({ block: "center" }));
      const { x, y, width } = await box(cancel);
      await page.touchscreen.tap(x + width / 2, y + 2);
      await expect(dialog).toBeHidden();
    });
  }

  test(`F-043 the button on the 404 page is 44 px at ${text}% text`, async ({ page }) => {
    const main = await open(page, { on: "notfound", press: [], area: (page) => page.locator("main") });
    await resize(page, text);
    await page.waitForTimeout(400);
    const link = main.getByRole("link", { name: "Go to Food", exact: true });
    await shot(page, `notfound-${text}`);
    const size = await box(link);
    expect.soft(size.height, "height").toBeGreaterThanOrEqual(TARGET);
    expect.soft(size.width, "width").toBeGreaterThanOrEqual(TARGET);
    expect.soft(await missed(link, "a"), "around it").toEqual([]);

    const { x, y, width } = await box(link);
    await page.touchscreen.tap(x + width / 2, y + 2);
    await expect(page).toHaveURL(/\/log/);
  });
}

for (const text of [100, 200]) {
  test(`F-044 the meal buttons of an entry are 44 px at ${text}% text`, async ({ page }) => {
    const drawer = await open(page, OVERLAYS.entrydrawer);
    await resize(page, text);
    const meals = drawer.getByRole("radiogroup", { name: "Meal" }).getByRole("radio");
    await shot(page, `meals-${text}`);
    await expect(meals).toHaveCount(4);

    for (const meal of await meals.all()) {
      const name = await meal.textContent();
      const { x, width, height } = await box(meal);
      expect.soft(height, `height of ${name}`).toBeGreaterThanOrEqual(TARGET);
      expect.soft(width, `width of ${name}`).toBeGreaterThanOrEqual(TARGET);
      expect.soft(x, `left side of ${name}`).toBeGreaterThanOrEqual(0);
      expect.soft(x + width, `right side of ${name}`).toBeLessThanOrEqual(page.viewportSize()!.width);
      expect.soft(await missed(meal, "[role=radio]"), `around ${name}`).toEqual([]);
    }

    // Another meal would be saved at once, so only the one already chosen is tapped.
    const chosen = drawer.getByRole("radio", { checked: true });
    await chosen.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const { x, y, width, height } = await box(chosen);
    for (const [edge, at] of [["top", y + 2], ["bottom", y + height - 2]] as const) {
      await chosen.evaluate((node) => (node as HTMLElement).blur());
      await page.touchscreen.tap(x + width / 2, at);
      await expect.soft(chosen, `after a tap at the ${edge}`).toBeFocused({ timeout: 2_000 });
    }
    await expect(chosen).toBeChecked();
    await expect(drawer).toBeVisible();
  });
}

const ITEMS = "[role=menuitem], [role=menuitemradio]";

/** Larger text pushes the button of an open menu off the screen, so the text grows first. */
async function openMenu(page: Page, name: "thememenu" | "addsheetmenu", text: number) {
  const { on, press, area } = OVERLAYS[name];
  await open(page, { on, press: [], area: (page) => page.locator("main") });
  await resize(page, text);
  for (const target of press) {
    await target(page).click();
    // The sheet slides in, and the menu grows as it opens.
    await page.waitForTimeout(600);
  }
  const menu = area(page);
  await expect(menu).toBeVisible();
  return menu;
}

for (const text of [100, 200]) {
  for (const name of ["thememenu", "addsheetmenu"] as const) {
    test(`F-045 the items of ${name} are 44 px at ${text}% text`, async ({ page }) => {
      const menu = await openMenu(page, name, text);
      await shot(page, `${name}-${text}`);
      const items = menu.locator(ITEMS);
      await expect(items).toHaveCount(4);

      for (const item of await items.all()) {
        const label = await item.textContent();
        const { x, width, height } = await box(item);
        expect.soft(height, `height of ${label}`).toBeGreaterThanOrEqual(TARGET);
        expect.soft(x, `left side of ${label}`).toBeGreaterThanOrEqual(0);
        expect.soft(x + width, `right side of ${label}`).toBeLessThanOrEqual(page.viewportSize()!.width);
        expect.soft(await missed(item, ITEMS), `around ${label}`).toEqual([]);
      }
    });
  }

  test(`F-045 every theme can be reached on a phone on its side at ${text}% text`, async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    const menu = await openMenu(page, "thememenu", text);
    await shot(page, `side-${text}`);
    const { y, height } = await box(menu);
    expect.soft(y, "top of the menu").toBeGreaterThanOrEqual(0);
    // The menu is placed on half pixels.
    expect.soft(y + height, "bottom of the menu").toBeLessThan(391);

    for (const [key, item] of [["End", menu.locator(ITEMS).last()], ["Home", menu.locator(ITEMS).first()]] as const) {
      await page.keyboard.press(key);
      await expect.soft(item, `after ${key}`).toBeFocused();
      await expect.soft(item, `after ${key}`).toBeInViewport({ ratio: 0.99 });
    }
  });
}

test("F-045 a tap just inside the edge of a theme chooses that theme", async ({ page }) => {
  const menu = await open(page, OVERLAYS.thememenu);
  // The theme is kept in this browser only.
  for (const [label, theme, edge] of [
    ["Dark", "dark", "top"],
    ["Strawberry matcha", "strawberry-matcha", "bottom"],
    ["Light", "light", "bottom"],
  ] as const) {
    if (!(await menu.isVisible())) {
      await OVERLAYS.thememenu.press[0](page).click();
      await page.waitForTimeout(400);
    }
    const { x, y, width, height } = await box(menu.locator(ITEMS).filter({ hasText: label }));
    await page.touchscreen.tap(x + width / 2, edge === "top" ? y + 2 : y + height - 2);
    await expect(menu).toBeHidden();
    await expect.soft(page.locator("html"), `after a tap at the ${edge} of ${label}`).toHaveClass(new RegExp(`(^| )${theme}( |$)`));
  }
});

const inDialog = (name: string) => (page: Page) => page.getByRole("dialog").getByRole("button", { name, exact: true });
// Sold by the serving and with a weight, so its amount can be given either way.
const servedFood = (page: Page) =>
  page.getByRole("dialog").locator("[data-slot=item]").filter({ visible: true, hasText: "Plain Greek yogurt" }).first();

type Named = (area: Locator) => Locator;
const back: Named = (area) => area.getByRole("button", { name: "Back", exact: true });
const choices: Named = (area) => area.getByRole("radio");

const STEPS: Record<
  string,
  { on: string; press: ((page: Page) => Locator)[]; area: (page: Page) => Locator; arrive?: (page: Page, area: Locator) => Promise<void>; targets: Named[] }
> = {
  amount: { ...OVERLAYS.addsheet, press: [...OVERLAYS.addsheet.press, servedFood], targets: [back, choices] },
  label: {
    ...OVERLAYS.addsheet,
    press: [...OVERLAYS.addsheet.press, inDialog("Label")],
    arrive: async (page, area) => {
      await upload(page, area, "tap");
      await area.getByRole("button", { name: "Vitamins and minerals" }).waitFor();
    },
    targets: [back, (area) => area.getByRole("button", { name: "Vitamins and minerals" })],
  },
  describe: {
    ...OVERLAYS.addsheet,
    press: [...OVERLAYS.addsheet.press, inDialog("Describe")],
    arrive: async (_, area) => {
      await area.getByLabel("Description").fill("Rice");
      await area.getByRole("button", { name: "Estimate", exact: true }).click();
      await area.getByLabel("Grams of Rice").waitFor();
    },
    targets: [back, (area) => area.getByLabel("Grams of Rice")],
  },
  "new-exercise": {
    ...OVERLAYS.exercisepicker,
    press: [...OVERLAYS.exercisepicker.press, inDialog("Create an exercise")],
    targets: [back],
  },
  "edit-food": {
    on: "foods",
    press: [(page) => page.getByRole("button", { name: "Corner cafe grilled" })],
    area: (page) => page.getByRole("dialog"),
    targets: [choices],
  },
};

for (const text of [100, 200]) {
  for (const [name, { arrive, targets, ...where }] of Object.entries(STEPS)) {
    test(`F-198 every control in the step ${name} answers over 44 px at ${text}% text`, async ({ page }) => {
      for (const helper of Object.values(shown)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
      const macros = { protein_g: 4, fat_g: 1, carb_g: 50, fiber_g: 1, sodium_mg: 5 };
      // Made up, because a real estimate costs money.
      await page.route("**/api/estimate", (route) =>
        route.fulfill({
          json: {
            status: "ok",
            estimate: { title: "Rice", assumptions: "", components: [{ item: "Rice", grams: 180, kcal: 230, ...macros }], kcal: 230, ...macros },
          },
        }),
      );
      await answerLabel(page);
      const area = await open(page, where);
      await arrive?.(page, area);
      await resize(page, text);
      await page.waitForTimeout(400);

      const small = tooSmall(await area.evaluate(collectTargets));
      expect.soft(small.map(({ name, w, h }: { name: string; w: number; h: number }) => `${name}: ${w} x ${h}`), "too small").toEqual([]);

      // Before anything scrolls, because that can also slide the step sideways, which hides a control that is too far right.
      for (const choice of await choices(area).all()) {
        const [own, field] = [await box(choice), await box(area.locator("#qty, #edit_serving"))];
        const label = await choice.textContent();
        expect.soft(own.x + own.width, `right side of ${label} against its field`).toBeLessThan(field.x + field.width + 1);
      }

      for (const [index, named] of targets.entries()) {
        const found = await named(area).all();
        expect.soft(found.length, `controls of kind ${index}`).toBeGreaterThan(0);
        for (const target of found) {
          const label = (await target.getAttribute("aria-label")) ?? (await target.textContent());
          // Not the corners: a control of exactly 44 px has round ones.
          for (const side of ["x", "y"] as const) {
            expect.soft(await missed(target, "button, input", [side]), `around ${label}, ${side}`).toEqual([]);
          }
          const { x, width } = await box(target);
          expect.soft(x, `left side of ${label}`).toBeGreaterThanOrEqual(0);
          expect.soft(x + width, `right side of ${label}`).toBeLessThanOrEqual(page.viewportSize()!.width);
        }
        await shot(page, `${name}-${index}-${text}`, found[0]);
      }

      if (name === "edit-food") return;
      const way = back(area);
      await way.evaluate((node) => node.scrollIntoView({ block: "center" }));
      const { x, y, width, height } = await box(way);
      await page.touchscreen.tap(x + width / 2, y + height / 2 + TARGET / 2 - 1);
      await expect(way).toBeHidden();
    });
  }
}

test("F-041 the count of small targets takes in what answers around a control, and nothing else", async ({ page }) => {
  for (const helper of Object.values(shown)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  await page.goto("about:blank");
  await page.setContent(`
    <style>
      button { position: relative; display: block; width: 20px; height: 20px; margin: 40px; padding: 0; border: 0 }
      .wide::after { content: ""; position: absolute; inset: -12px }
      .narrow::after { content: ""; position: absolute; inset: -12px -2px }
      .dead::after { content: ""; position: absolute; inset: -12px; pointer-events: none }
      .none::after { position: absolute; inset: -12px }
      [data-slot=slider] { width: 200px; margin: 40px }
      [role=slider] { display: block; width: 12px; height: 12px }
    </style>
    <button class="wide">wide</button><button class="narrow">narrow</button><button class="dead">dead</button>
    <button class="none">none</button><button>plain</button>
    <div data-slot="slider" style="height: 44px"><span role="slider" tabindex="0" aria-label="high"></span></div>
    <div data-slot="slider" style="height: 36px"><span role="slider" tabindex="0" aria-label="low"></span></div>`);
  const targets = await page.evaluate(collectTargets, await page.locator("body").elementHandle());
  expect(tooSmall(targets).map(({ name }: { name: string }) => name)).toEqual(["narrow", "dead", "none", "plain", "low"]);
});
