import { test, expect } from "./test";
import { shot } from "./shots";

test("F-129 the rate slider and the switches on Profile have a name", async ({ page }) => {
  await page.goto("/goals");
  const main = page.locator("main:not([aria-busy])");
  await expect(main.getByRole("slider")).toHaveCount(1);
  await expect(main.getByRole("switch")).toHaveCount(2);
  await shot(page, "goals", main.getByRole("slider"));

  // Voice control finds a control by its visible word, so the name has to start with it.
  await expect.soft(main.getByRole("slider")).toHaveAccessibleName(/^Rate\b/);
  await expect.soft(main.getByRole("switch", { name: "Strict mode", exact: true })).toHaveCount(1);
  await expect.soft(main.getByRole("switch", { name: "Adaptive expenditure", exact: true })).toHaveCount(1);
});

test("F-142 every info popover on Profile carries the name of the mark that opens it", async ({ page }) => {
  await page.goto("/goals");
  const marks = page.locator("main:not([aria-busy]) button:has(svg.lucide-info)");
  await expect(marks).toHaveCount(3);
  for (const mark of await marks.all()) {
    const name = (await mark.getAttribute("aria-label"))!;
    await mark.click();
    const popover = page.getByRole("dialog");
    await expect(popover).toHaveCount(1);
    await expect.soft(popover).toHaveAccessibleName(name);
    await shot(page, name.toLowerCase().replaceAll(" ", "-"));
    await page.keyboard.press("Escape");
    await expect(popover).toHaveCount(0);
    await expect.soft(mark, `the focus after closing "${name}"`).toBeFocused();
  }
});
