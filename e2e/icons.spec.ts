import { test, expect } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

test("F-095 a bin and an info mark have one size, 16 px, wherever they stand", async ({ page }) => {
  for (const view of ["log", "recipes", "recipe", "goals", "progress", "workout"] as const) {
    await open(page, SCREENS[view]);
    const sizes = await page.locator("main :is(svg[class*='lucide-trash'], svg[class*='lucide-info'])").evaluateAll((all) =>
      all.map((icon) => `${getComputedStyle(icon).width} x ${getComputedStyle(icon).height}`),
    );
    if (view === "goals") await shot(page, view);
    expect.soft(sizes.length, `${view}: icons`).toBeGreaterThan(0);
    expect.soft([...new Set(sizes)], view).toEqual(["16px x 16px"]);
  }
});

test("F-095 the bin behind a food that is swiped away", async ({ page }) => {
  await open(page, SCREENS.log);
  const row = page.locator("main li:not(:has(li)):has(svg[class*='lucide-trash'])").first();
  const bin = row.locator("svg[class*='lucide-trash']");
  await row.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await row.boundingBox({ timeout: 5000 }))!;
  // Taken back before it is let go, so nothing is deleted.
  await page.mouse.move(x + width - 60, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width - 90, y + height / 2, { steps: 5 });
  await page.mouse.move(x + width - 115, y + height / 2, { steps: 5 });
  await shot(page, "log-swiped");
  await expect(bin).toBeVisible();
  await expect(bin).toHaveCSS("width", "16px");
  await page.mouse.move(x + width - 60, y + height / 2, { steps: 5 });
  await page.mouse.up();
});
