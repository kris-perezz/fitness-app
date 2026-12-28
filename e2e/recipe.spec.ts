import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

/** The test data's second recipe, whose ingredients are counted and not weighed. */
const COUNTED = SCREENS.recipe.replace(/0$/, "1");

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
}

test("F-150 a recipe gives its macros in whole grams everywhere", async ({ page }) => {
  for (const [name, path] of [["weighed", SCREENS.recipe], ["counted", COUNTED]]) {
    await open(page, path);
    const words = await page.locator("main").innerText();
    // The labels are read too, so that a figure of another kind is not counted.
    const summary = words.match(/[\d.,]+ g(?=\s+(?:Protein|Carbs|Fat)\b)/g) ?? [];
    const fibre = words.match(/(?<=fibre )[\d.,]+ g/g) ?? [];
    const rows = words.match(/[\d.,]+ g(?= protein)/g) ?? [];
    expect.soft(summary, `${name}: protein, carbs and fat`).toHaveLength(3);
    expect.soft(fibre, `${name}: fibre`).toHaveLength(1);
    expect.soft(rows.length, `${name}: ingredients`).toBeGreaterThan(2);
    expect.soft([...summary, ...fibre, ...rows].filter((figure) => figure.includes(".")), `${name}: with decimals`).toEqual([]);
    await shot(page, `recipe-${name}`, page.getByText("Per serving"));
  }
});
