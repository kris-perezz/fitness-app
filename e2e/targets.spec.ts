import type { Page } from "@playwright/test";
import { test, expect, type Locator } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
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
