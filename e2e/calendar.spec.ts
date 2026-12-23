import { test, expect, type Locator, type Page } from "@playwright/test";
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
