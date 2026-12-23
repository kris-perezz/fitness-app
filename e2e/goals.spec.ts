import { test, expect } from "@playwright/test";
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
