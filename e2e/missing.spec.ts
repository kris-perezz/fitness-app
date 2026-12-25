import { test, expect } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

const NOBODYS = "00000000-0000-4000-8000-000000000000";

test("F-062 an unknown address is called a page that was not found, not a deleted one", async ({ page }) => {
  await open(page, SCREENS.notfound);
  await shot(page, "unknown-address");
  const main = page.locator("main");
  await expect.soft(main).not.toContainText("deleted");
  await expect.soft(main).toContainText("Page not found", { timeout: 1000 });
  await expect.soft(main).toContainText("mistyped", { timeout: 1000 });
  await main.getByRole("link", { name: "Go to Food", exact: true }).click();
  await expect(page).toHaveURL(/\/log$/);
});

const GONE: [string, string, string, string, RegExp][] = [
  ["recipe", `/recipes/${NOBODYS}`, "Recipe not found", "Go to Recipes", /\/recipes$/],
  ["recipe-malformed", "/recipes/abc", "Recipe not found", "Go to Recipes", /\/recipes$/],
  ["session", `/train/${NOBODYS}`, "Session not found", "Go to Train", /\/train$/],
  ["session-malformed", "/train/abc", "Session not found", "Go to Train", /\/train$/],
  ["exercise", "/exercise/no_such_lift", "Exercise not found", "Go to Train", /\/train$/],
];

for (const [name, path, title, way, to] of GONE) {
  test(`F-062 the page of a missing ${name} says what is missing and leads back to its list`, async ({ page }) => {
    await open(page, path);
    await shot(page, name);
    const main = page.locator("main");
    await expect.soft(main).toContainText(title, { timeout: 1000 });
    await expect.soft(main, "both causes").toContainText(/deleted.*mistyped/, { timeout: 1000 });
    await main.getByRole("link", { name: way, exact: true }).click({ timeout: 3000 });
    await expect(page).toHaveURL(to);
  });
}
