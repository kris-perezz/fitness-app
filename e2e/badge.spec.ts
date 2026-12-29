import { test, expect, type Locator, type Page } from "./test";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
const OFF = "Open Food Facts";
const GRANOLA = "Northfield Crunchy Oat & Honey Granola Bars";

async function setTheme(page: Page, theme: string) {
  await page.evaluate(
    ([all, name]) => {
      document.documentElement.classList.remove(...all);
      document.documentElement.classList.add(name as string);
    },
    [THEMES, theme] as const,
  );
  // Badges fade between colours.
  await page.waitForTimeout(300);
}

/** Which source labels share each combination of text, border and fill colour. */
async function looks(area: Locator) {
  const badges = await area.locator('[data-slot="badge"]').filter({ visible: true }).evaluateAll((all) =>
    all.map((badge) => {
      const { color, borderTopColor, backgroundColor } = getComputedStyle(badge);
      return { label: badge.textContent ?? "", look: `text ${color}, border ${borderTopColor}, fill ${backgroundColor}` };
    }),
  );
  const byLook: Record<string, string[]> = {};
  for (const { label, look } of badges) {
    byLook[look] ??= [];
    if (!byLook[look].includes(label)) byLook[look].push(label);
  }
  return byLook;
}

test("F-004 every food source badge on My foods looks the same", async ({ page }) => {
  await page.goto("/foods");
  const main = page.locator("main:not([aria-busy])");
  await expect(main.getByRole("button", { name: GRANOLA })).toBeVisible();
  for (const theme of THEMES) {
    await setTheme(page, theme);
    await shot(page, `foods-${theme}`, main.getByText(OFF, { exact: true }).first());
    const found = await looks(main);
    const labels = Object.values(found).flat();
    expect.soft(labels, theme).toContain(OFF);
    expect.soft(new Set(labels).size, `${theme}: sources compared`).toBeGreaterThan(2);
    expect.soft(Object.keys(found), `${theme}: ${JSON.stringify(found)}`).toHaveLength(1);
  }
});

test("F-004 the Open Food Facts badge in the add sheet looks like the others", async ({ page }) => {
  await page.goto("/log");
  await page.getByRole("button", { name: "Add food to Breakfast" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.locator('[data-slot="badge"]').first()).toBeVisible();
  const others: Record<string, Record<string, string[]>> = {};
  for (const theme of THEMES) {
    await setTheme(page, theme);
    others[theme] = await looks(sheet);
    expect.soft(Object.values(others[theme]).flat().length, `${theme}: sources compared`).toBeGreaterThan(1);
  }

  await sheet.getByPlaceholder("Search for a food").fill(GRANOLA);
  const result = sheet.getByRole("button", { name: GRANOLA });
  await expect(result).toBeVisible();
  for (const theme of THEMES) {
    await setTheme(page, theme);
    await shot(page, `addsheet-${theme}`);
    const found = await looks(result);
    expect.soft(Object.values(found).flat(), theme).toEqual([OFF]);
    expect.soft(Object.keys(found), theme).toEqual(Object.keys(others[theme]));
  }
});

/** The stored names of sources, which say nothing to somebody who eats. */
const INTERNAL = ["Label", "Manual", "Verified"];
const badges = (area: Locator) => area.locator('[data-slot="badge"]').filter({ visible: true }).allInnerTexts();

test("F-051 the badge of a food says in plain words where its figures come from", async ({ page }) => {
  await page.goto("/foods");
  const main = page.locator("main:not([aria-busy])");
  await expect(main.getByRole("button", { name: GRANOLA })).toBeVisible();
  await shot(page, "foods");
  const saved = await badges(main);
  expect.soft(saved.filter((words) => INTERNAL.includes(words)), "My foods").toEqual([]);
  expect.soft(saved, "My foods").toEqual(expect.arrayContaining(["From label", "Entered by you"]));

  await page.goto("/log");
  await page.getByRole("button", { name: "Add food to Breakfast" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.locator('[data-slot="badge"]').first()).toBeVisible();
  await shot(page, "addsheet");
  const recent = await badges(sheet);
  expect.soft(recent.filter((words) => INTERNAL.includes(words)), "the add sheet").toEqual([]);
  expect.soft(recent, "the add sheet").toContain("From package");

  await page.goto("/log");
  await page.locator("main li button.text-left").first().click();
  await expect(sheet.locator('[data-slot="badge"]').first()).toBeVisible();
  await shot(page, "entry");
  expect.soft(await badges(sheet), "a logged food").toEqual(["From package"]);
});

for (const width of [390, 320]) {
  test(`F-051 the buttons that search a catalog say what they find at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/log");
    await page.getByRole("button", { name: "Add food to Breakfast" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByPlaceholder("Search for a food").fill("Northfield");
    const searches = sheet.getByRole("button", { name: /^Search / });
    await expect(searches).toHaveCount(2);
    await shot(page, `search-${width}`, searches);
    expect.soft(await searches.allInnerTexts()).toEqual([
      "Search Health Canada for basic foods",
      "Search Open Food Facts for packaged foods",
    ]);
    const spilling = await searches.evaluateAll((all) => all.filter((b) => b.scrollWidth > b.clientWidth).length);
    expect.soft(spilling, "buttons narrower than their words").toBe(0);
  });
}
