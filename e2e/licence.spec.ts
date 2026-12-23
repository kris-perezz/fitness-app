import { test, expect, type Locator, type Page } from "@playwright/test";
import { shot } from "./shots";

const GRANOLA = "Northfield Crunchy Oat & Honey Granola Bars";
const LEMON = "Harbour Lane Sparkling Lemon Drink";
const NOTICE =
  "Contains information from Open Food Facts, which is made available here under the Open Database License (ODbL).";

// The search step stays mounted, hidden, behind the amount step.
const notice = (area: Locator) => area.getByText(NOTICE).filter({ visible: true });

async function expectNotice(area: Locator) {
  await expect(notice(area)).toHaveCount(1);
  await notice(area).scrollIntoViewIfNeeded();
  await expect(notice(area)).toBeInViewport();
  await expect(area.getByRole("link", { name: "Open Food Facts" })).toHaveAttribute(
    "href",
    "https://world.openfoodfacts.org/",
  );
  await expect(area.getByRole("link", { name: "Open Database License" })).toHaveAttribute(
    "href",
    "https://opendatacommons.org/licenses/odbl/1-0/",
  );
}

async function searchInAddSheet(page: Page, food: string) {
  await page.goto("/log");
  await page.getByRole("button", { name: "Add food to Breakfast" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByPlaceholder("Search for a food").fill(food);
  await expect(sheet.getByRole("button", { name: food })).toBeVisible();
  return sheet;
}

test("F-001 My foods carries the Open Food Facts licence notice", async ({ page }) => {
  await page.goto("/foods");
  const main = page.locator("main:not([aria-busy])");
  await expect(main.getByRole("button", { name: GRANOLA })).toBeVisible();
  await shot(page, "foods", notice(main));
  await expectNotice(main);
});

test("F-001 the add sheet carries the notice with an Open Food Facts result", async ({ page }) => {
  const sheet = await searchInAddSheet(page, GRANOLA);
  await shot(page, "addsheet", notice(sheet));
  await expectNotice(sheet);
});

test("F-001 the amount step carries the notice for an Open Food Facts food", async ({ page }) => {
  const sheet = await searchInAddSheet(page, GRANOLA);
  await sheet.getByRole("button", { name: GRANOLA }).click();
  await expect(sheet.getByRole("heading", { name: GRANOLA })).toBeVisible();
  await shot(page, "food-amount", notice(sheet));
  await expectNotice(sheet);
});

test("F-001 the food detail carries the notice for an Open Food Facts food", async ({ page }) => {
  await page.goto("/foods");
  await page.locator("main").getByRole("button", { name: GRANOLA }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByLabel("Name")).toHaveValue(GRANOLA);
  await shot(page, "food-detail", notice(sheet));
  await expectNotice(sheet);
});

test("F-001 a logged Open Food Facts food carries the notice in its detail", async ({ page }) => {
  await page.goto("/log?date=2026-12-21");
  await page.locator("main").getByRole("button", { name: LEMON }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: LEMON, level: 2 }).last()).toBeVisible();
  await shot(page, "entry-detail", notice(sheet));
  await expectNotice(sheet);
});

test("F-001 a recipe ingredient from Open Food Facts carries the notice", async ({ page }) => {
  await page.goto("/recipes");
  await page.locator("main").getByText("Miso chicken").click();
  await page.getByRole("button", { name: "Add ingredient" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByPlaceholder("Search for a food").fill(GRANOLA);
  await sheet.getByRole("button", { name: GRANOLA }).click();
  await expect(sheet.getByRole("heading", { name: GRANOLA })).toBeVisible();
  await shot(page, "ingredient-amount", notice(sheet));
  await expectNotice(sheet);
});

test("F-001 a food from another source does not credit Open Food Facts", async ({ page }) => {
  const sheet = await searchInAddSheet(page, "Plain Greek yogurt 2%");
  // Fuzzy search may list others, so the check is on the step that shows one food.
  await sheet.getByRole("button", { name: "Plain Greek yogurt 2%" }).click();
  await expect(sheet.getByRole("heading", { name: "Plain Greek yogurt 2%" })).toBeVisible();
  await expect(notice(sheet)).toHaveCount(0);
});
