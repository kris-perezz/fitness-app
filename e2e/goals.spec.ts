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

test("F-151 every figure of a thousand or more on Profile has a separator", async ({ page }) => {
  await page.goto("/goals");
  const main = page.locator("main:not([aria-busy])");
  await expect(main.getByText(/^You burn about/)).toBeVisible();
  const plain = () => main.evaluate((el) => (el as HTMLElement).innerText.match(/\d{4,}/g) ?? []);
  await shot(page, "macros", main.locator("#carb_goal_g"));
  expect.soft(await plain(), "figures without one").toEqual([]);
  // The total follows the fields while they are typed in; nothing is saved.
  await main.locator("#carb_goal_g").fill("500");
  const grams = async (id: string) => Number(await main.locator(id).inputValue());
  const total = (await grams("#protein_goal_g")) * 4 + 500 * 4 + (await grams("#fat_goal_g")) * 9;
  const shown = `${Math.floor(total / 1000)},${String(total % 1000).padStart(3, "0")} cal`;
  await expect.soft(main.getByText(shown, { exact: true })).toBeVisible();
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
