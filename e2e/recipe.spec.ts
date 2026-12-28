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

test("F-156 the unit of an ingredient agrees with its amount, also while it is typed", async ({ page }) => {
  await open(page, COUNTED);
  const field = page.getByLabel("Amount of Plain Greek yogurt 2%", { exact: true });
  const unit = page.locator("main li", { has: field }).locator("[data-slot=item-actions] > span");
  await expect(field).toHaveValue("2");
  await shot(page, "recipe-units", field);
  await expect.soft(unit).toHaveText("servings (3/4 cup)");
  for (const [amount, words] of [["1", "serving (3/4 cup)"], ["5", "servings (3/4 cup)"], ["0.5", "servings (3/4 cup)"]]) {
    await field.fill(amount);
    await expect.soft(unit, `${amount} typed`).toHaveText(words);
  }
  // The room for the unit is narrow, and an s that is cut off tells nobody anything.
  const cut = await unit.evaluate((el) => {
    const range = document.createRange();
    range.setStart(el.firstChild!, 0);
    range.setEnd(el.firstChild!, el.textContent!.split(" ")[0].length);
    // The dots that stand for the rest take up to one letter's width.
    const dots = el.scrollWidth > el.clientWidth ? parseFloat(getComputedStyle(el).fontSize) : 0;
    return range.getBoundingClientRect().right + dots > el.getBoundingClientRect().right;
  });
  expect.soft(cut, "the first word is cut").toBe(false);
  const name = await page.locator("main li").getByText("Plain Greek yogurt 2%", { exact: true }).boundingBox();
  const box = await field.boundingBox();
  expect.soft(box!.y, "the amount stays beside the name").toBeLessThan(name!.y + name!.height);
  // Back to the stored amount, so that leaving the field saves nothing.
  await field.fill("2");

  await open(page, SCREENS.recipe);
  const grams = page.locator("main li [data-slot=item-actions] > span");
  expect.soft(await grams.allInnerTexts(), "measures have no plural").toEqual(["g", "g", "g", "tbsp"]);
});
