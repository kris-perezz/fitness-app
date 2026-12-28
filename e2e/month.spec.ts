import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

// Its worker loads pages past `page.route`.
test.use({ serviceWorkers: "block", isMobile: true, hasTouch: true });

/** Opens the month screen with some of its figures changed on the way to the browser, so nothing is stored. */
async function openMonth(page: Page, changes: [RegExp, string][] = []) {
  await page.route(`**${SCREENS.logmonth}`, async (route) => {
    const response = await route.fetch();
    const body = changes.reduce((text, [from, to]) => text.replace(from, to), await response.text());
    await route.fulfill({ response, body });
  });
  await page.goto(SCREENS.logmonth, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
}

const textSize = (page: Page, percent: number) =>
  page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);

/** What each day with rings shows beside its date, and what of that is cut, leaves the day or meets the rings. */
function figuresOf(days: Element[]) {
  return days.map((day) => {
    const cell = day.getBoundingClientRect();
    const rings = day.querySelector("svg")!.getBoundingClientRect();
    const [, ...rest] = [...day.querySelectorAll("button > span")].filter((el) => el.getBoundingClientRect().width > 0);
    const faults = rest.flatMap((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      return [
        ...(text.left < cell.left || text.right > cell.right || text.bottom > cell.bottom ? [`${el.textContent} leaves its day`] : []),
        ...(text.top < rings.bottom - 1 ? [`${el.textContent} meets the rings`] : []),
      ];
    });
    return { day: day.getAttribute("data-day"), figure: rest.map((el) => el.textContent).join(" "), faults };
  });
}

const ringDays = (page: Page) => page.locator("main td[data-day]", { has: page.locator("svg") });
const UNIT = "The number under a day is what you ate, in cal.";

test("F-100 every day with rings shows its calories", async ({ page }) => {
  await page.goto(`${SCREENS.log}?date=2026-12-21`, { waitUntil: "networkidle" });
  const eaten = await page.locator("main [data-slot=card] svg + div > span").first().innerText();

  await openMonth(page);
  for (const width of [390, 360, 320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(600);
    await shot(page, `month-100-${width}`);
    const days = await ringDays(page).evaluateAll(figuresOf);
    expect.soft(days.length, `${width} px: days with rings`).toBeGreaterThan(15);
    expect.soft(days.filter(({ figure }) => !/^(\d{1,3}|\d{1,2},\d{3})$/.test(figure)).map(({ day }) => day), `${width} px: days without a figure`).toEqual([]);
    expect.soft(days.find(({ day }) => day === "2026-12-21")?.figure, `${width} px: as on Food`).toBe(eaten);
    expect.soft(days.flatMap(({ faults }) => faults), `${width} px`).toEqual([]);
    await expect.soft(page.getByText(UNIT), `${width} px: the unit`).toBeVisible();
  }
});

test("F-100 a day of five digits fits, and large text never cuts a figure", async ({ page }) => {
  await openMonth(page, [[/\\"kcal\\":\d+(\.\d+)?/g, '\\"kcal\\":12888']]);
  for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 130], [390, 200], [320, 200], [1024, 150], [1024, 200]]) {
    const state = `${percent}% text at ${width} px`;
    await page.setViewportSize({ width, height: 844 });
    await textSize(page, percent);
    await page.waitForTimeout(600);
    await shot(page, `five-digits-${percent}-${width}`);
    const days = await ringDays(page).evaluateAll(figuresOf);
    expect.soft(days.flatMap(({ faults }) => faults), state).toEqual([]);
    const shown = days.filter(({ figure }) => figure === "12,888").length;
    if (percent === 100) expect.soft(shown, `${state}: figures`).toBeGreaterThan(15);
    // The words about the figures come and go with them.
    await expect.soft(page.getByText(UNIT), `${state}: the unit`).toBeVisible({ visible: shown > 0 });
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${state}: scrolls sideways`).toBeLessThanOrEqual(0);
  }
});

test("F-100 the legend gives the goal of every ring for the month on screen", async ({ page }) => {
  await openMonth(page);
  const goals = async (all: string[]) => {
    for (const goal of all) await expect.soft(page.locator("main").getByText(goal, { exact: true }), goal).toBeVisible({ timeout: 2000 });
  };
  await goals(["2,200 cal", "160 g", "230 g", "70 g"]);
  // The goals changed on 22 November.
  await page.getByRole("button", { name: "Go to the Previous Month" }).click();
  await expect(page.getByRole("status").filter({ hasText: "November 2026" })).toBeVisible();
  await goals(["2,200–2,400 cal", "150–160 g", "230–270 g", "70–78 g"]);
  await shot(page, "month-two-goals");
});

test("F-101 the legend stands in the card of the month and says which ring is which", async ({ page }) => {
  await openMonth(page);
  const card = page.locator("main [data-slot=card]", { has: page.locator("[data-slot=calendar]") });
  const entries = card.locator("li");
  const wanted = [/^Calories, outer ring\s*Goal 2,200/, /^Protein, second ring\s*Goal 1[56]0/, /^Carbs, third ring\s*Goal 230/, /^Fat, inner ring\s*Goal 70/];
  for (const [width, percent] of [[390, 100], [320, 100], [390, 200], [320, 200], [1024, 100], [1024, 200]]) {
    const state = `${percent}% text at ${width} px`;
    await page.setViewportSize({ width, height: 844 });
    await textSize(page, percent);
    await page.waitForTimeout(600);
    await shot(page, `legend-${percent}-${width}`, card.locator("ul"));
    const seen = await entries.evaluateAll((all) =>
      all.map((entry) => {
        const box = entry.getBoundingClientRect();
        const around = entry.closest("[data-slot=card]")!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(entry);
        const words = range.getBoundingClientRect();
        return {
          text: (entry as HTMLElement).innerText,
          top: box.top,
          inside: words.width > 0 && words.left >= around.left && words.right <= around.right && words.bottom <= around.bottom,
        };
      }),
    );
    expect.soft(seen.length, `${state}: entries in the card`).toBe(4);
    for (const [i, entry] of seen.entries()) {
      expect.soft(entry.text, state).toMatch(wanted[i]);
      expect.soft(entry.inside, `${state}: ${entry.text} is inside the card`).toBe(true);
      if (i > 0) expect.soft(entry.top, `${state}: outer rings first`).toBeGreaterThan(seen[i - 1].top);
    }
    await expect.soft(page.locator("main .bg-macro-calories"), `${state}: legends`).toHaveCount(1);
  }
});

test("F-229 a day of the month is read out with what its rings show", async ({ page }) => {
  await openMonth(page);
  const day = (date: string) => page.locator(`main td[data-day="${date}"]`);
  const values = String.raw`: [\d,]+ of 2,200 cal, \d+ of 160 g protein, \d+ of 230 g carbs, \d+ of 70 g fat$`;
  await expect.soft(day("2026-12-21").getByRole("button")).toHaveAccessibleName(new RegExp(`^Monday, December 21st, 2026${values}`));
  await expect.soft(day("2026-12-22").getByRole("button")).toHaveAccessibleName(new RegExp(`^Today, Tuesday, December 22nd, 2026${values}`));
  // Nothing was logged on the first, and the second is still to come.
  await expect.soft(day("2026-12-09").getByRole("button")).toHaveAccessibleName("Wednesday, December 9th, 2026");
  await expect.soft(day("2026-12-24").getByRole("button")).toHaveAccessibleName("Thursday, December 24th, 2026");
  const figure = await day("2026-12-21").locator("button > span").last().innerText();
  await expect.soft(day("2026-12-21").getByRole("button")).toHaveAccessibleName(new RegExp(`: ${figure} of `));
});
