import { test, expect, type Locator, type Page } from "./test";
import { collectTexts, contrastOf } from "../scripts/fix/measure/contrast.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
const CALENDARS = {
  logmonth: { on: "logmonth", press: [] },
  train: { on: "train", press: [] },
  progress: { on: "progress", press: [] },
  whichday: { on: "train", press: OVERLAYS.whichday.press },
};

type Text = { disabled: boolean; color: number[]; layers: number[][] };
/** `look` is the text colour and what is painted behind it. */
type Digit = { day: string; kind: "month" | "outside" | "disabled"; contrast: number; look: string };

test.beforeEach(async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint), collectTexts]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

async function digits(calendar: Locator): Promise<Digit[]> {
  const cells = await calendar.locator("td[data-day]").evaluateAll((all) =>
    all.map((cell) => ({
      day: cell.getAttribute("data-day") ?? "",
      outside: cell.hasAttribute("data-outside"),
      text: (globalThis as unknown as { collectTexts: (area: Element) => Text[] }).collectTexts(cell)[0],
    })),
  );
  return cells.map(({ day, outside, text }) => ({
    day,
    kind: text.disabled ? "disabled" : outside ? "outside" : "month",
    contrast: contrastOf(text),
    look: JSON.stringify([text.color, text.layers]),
  }));
}

const looks = (all: Digit[], kind: Digit["kind"]) =>
  new Set(all.filter((digit) => digit.kind === kind).map((digit) => digit.look));

const faint = (all: Digit[], kind: Digit["kind"], least: number) =>
  all.filter((digit) => digit.kind === kind && digit.contrast < least).map((d) => `${d.day} ${d.contrast.toFixed(2)}`);

async function setTheme(page: Page, theme: string) {
  await page.evaluate(
    ([all, name]) => {
      document.documentElement.classList.remove(...all);
      document.documentElement.classList.add(name as string);
    },
    [THEMES, theme] as const,
  );
}

for (const view of ["train", "progress"] as const) {
  test(`F-005 a logged day outside the month stands out from the card on ${view}`, async ({ page }) => {
    await page.goto(SCREENS[view], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    await page.addStyleTag({ content: "*{transition:none!important}" });
    const calendar = page.locator("main [data-slot=calendar]");
    // Six weeks are always drawn, so the month before ends in days of this one.
    const first = calendar.locator("td[data-day]").first();
    const shownFirst = (await first.getAttribute("data-day")) ?? "";
    await calendar.getByRole("button", { name: "Go to the Previous Month" }).click();
    await expect(first).not.toHaveAttribute("data-day", shownFirst);

    for (const theme of THEMES) {
      await setTheme(page, theme);
      await shot(page, `${view}-outside-${theme}`, calendar);
      const days = await calendar.locator("td[data-day]:not([data-today=true])").evaluateAll((cells) => {
        const { fillOf, ringsOf, behind } = globalThis as unknown as Record<"fillOf" | "ringsOf", (el: Element) => Text[]> & {
          behind: (el: Element) => { layers: number[][] };
        };
        return cells
          .filter((cell) => fillOf(cell).length > 0)
          .map((cell) => ({
            day: cell.getAttribute("data-day") ?? "",
            outside: cell.hasAttribute("data-outside"),
            fill: fillOf(cell)[0].color,
            // A line along the edge of the fill is seen against the card as well.
            marks: [...fillOf(cell), ...ringsOf(cell)].map(({ color }) => ({ color, layers: behind(cell.parentElement!).layers })),
          }));
      });
      const outside = days.filter((day) => day.outside);
      expect.soft(outside.length, `${theme}: logged days outside the month`).toBeGreaterThan(0);
      const best = outside.map(({ day, marks }) => ({ day, contrast: Math.max(...marks.map((mark) => contrastOf(mark))) }));
      expect.soft(best.filter((d) => d.contrast < 3).map((d) => `${d.day} ${d.contrast.toFixed(2)}`), theme).toEqual([]);
      const inside = new Set(days.filter((day) => !day.outside).map((day) => String(day.fill)));
      expect.soft(outside.filter((day) => inside.has(String(day.fill))).map((d) => d.day), `${theme}: looks like this month`).toEqual([]);
    }
  });
}

for (const view of ["train", "progress", "whichday"] as const) {
  test(`F-005 the number of a day can be read under a mouse on ${view}`, async ({ page }) => {
    const { on, press } = CALENDARS[view];
    await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    for (const target of press) await target(page).click();
    const calendar = (press.length ? page.getByRole("dialog") : page.locator("main")).locator("[data-slot=calendar]");
    await calendar.waitFor();
    await page.addStyleTag({ content: "*{transition:none!important}" });
    // The sheet slides in.
    await page.waitForTimeout(600);
    const cells = calendar.locator("td[data-day]");
    const first = cells.first();
    const shownFirst = (await first.getAttribute("data-day")) ?? "";
    await calendar.getByRole("button", { name: "Go to the Previous Month" }).click();
    await expect(first).not.toHaveAttribute("data-day", shownFirst);
    // Taking a picture scrolls a calendar that is partly out of view, away from under the mouse.
    await calendar.evaluate((el) => el.scrollIntoView({ block: "center" }));

    const kinds = view === "whichday" ? ["plain", "picked"] : ["plain", "filled", "filled-outside"];
    for (const kind of kinds) {
      const day = await cells.evaluateAll((all, wanted) => {
        const { fillOf } = globalThis as unknown as { fillOf: (el: Element) => unknown[] };
        const found = all.find(
          (cell) =>
            fillOf(cell).length > 0 === wanted.startsWith("filled") &&
            cell.hasAttribute("data-outside") === wanted.endsWith("outside"),
        );
        return found?.getAttribute("data-day");
      }, kind);
      expect(day, `a ${kind} day`).toBeTruthy();
      const cell = calendar.locator(`td[data-day="${day}"]`);
      const button = cell.getByRole("button");
      if (kind === "picked") {
        await button.click();
        await expect(cell).toHaveAttribute("data-selected", "true");
      }
      for (const theme of THEMES) {
        await setTheme(page, theme);
        await page.mouse.move(0, 0);
        const rest = (await digits(calendar)).find((digit) => digit.day === day)!;
        await button.hover();
        await shot(page, `${view}-hover-${kind}-${theme}`, calendar);
        expect(await button.evaluate((el) => el.matches(":hover")), "the mouse is on the day").toBe(true);
        const hovered = (await digits(calendar)).find((digit) => digit.day === day)!;
        expect.soft(hovered.contrast, `${theme}: ${kind} day under a mouse`).toBeGreaterThanOrEqual(4.5);
        // A picked day has nothing more to offer a mouse.
        if (kind !== "picked") expect.soft(hovered.look, `${theme}: ${kind} day answers the mouse`).not.toBe(rest.look);
      }
    }
  });
}

for (const [view, { on, press }] of Object.entries(CALENDARS)) {
  test(`F-005 the digits of ${view} can be read outside the month and on disabled days`, async ({ page }) => {
    await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    for (const target of press) await target(page).click();
    const calendar = (press.length ? page.getByRole("dialog") : page.locator("main")).locator("[data-slot=calendar]");
    await calendar.waitFor();
    // Buttons fade between colours, which would be measured half way.
    await page.addStyleTag({ content: "*{transition:none!important}" });
    // The sheet slides in.
    await page.waitForTimeout(600);

    for (const theme of THEMES) {
      await setTheme(page, theme);
      await shot(page, `${view}-${theme}`, calendar);
      const now = await digits(calendar);
      expect.soft(looks(now, "disabled").size, `${theme}: disabled days`).toBeGreaterThan(0);
      expect.soft(faint(now, "disabled", 3), `${theme}: disabled`).toEqual([]);
      const pickable = new Set([...looks(now, "month"), ...looks(now, "outside")]);
      expect.soft([...looks(now, "disabled")].filter((look) => pickable.has(look)), `${theme}: disabled looks pickable`).toEqual([]);
    }

    // This month may have no day outside it that can be picked. The previous one always has.
    const first = calendar.locator("td[data-day]").first();
    const shownFirst = (await first.getAttribute("data-day")) ?? "";
    await calendar.getByRole("button", { name: "Go to the Previous Month" }).click();
    await expect(first).not.toHaveAttribute("data-day", shownFirst);
    for (const theme of THEMES) {
      await setTheme(page, theme);
      await shot(page, `${view}-previous-${theme}`, calendar);
      const before = await digits(calendar);
      expect.soft(looks(before, "outside").size, `${theme}: days outside the month`).toBeGreaterThan(0);
      expect.soft(faint(before, "outside", 4.5), `${theme}: outside the month`).toEqual([]);
      const month = looks(before, "month");
      expect.soft([...looks(before, "outside")].filter((look) => month.has(look)), `${theme}: outside looks inside`).toEqual([]);
    }
  });
}
