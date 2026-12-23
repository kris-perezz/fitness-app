import { test, expect, type Locator, type Page } from "@playwright/test";
import { collectTexts, contrastOf, tooFaint } from "../scripts/fix/measure/contrast.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
// A finished day, because only those are graded.
const PAST_DAY = "/log?date=2026-12-20";

test.beforeEach(async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.addStyleTag({ content: "*{transition:none!important}" });
}

/** Fails for every text in `area` that is too faint in a theme, or when `wanted` is not among them. */
async function expectReadable(page: Page, name: string, area: Locator, wanted: RegExp) {
  // Sheets animate in.
  await page.waitForTimeout(600);
  for (const theme of THEMES) {
    await page.evaluate(
      ([all, wantedTheme]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(wantedTheme as string);
      },
      [THEMES, theme] as const,
    );
    await shot(page, `${name}-${theme}`);
    type Text = { text: string; color: number[]; layers: number[][] };
    const texts: Text[] = await page.evaluate(collectTexts, await area.elementHandle());
    expect.soft(texts.filter(({ text }) => wanted.test(text)).length, `${theme}: ${wanted} was seen`).toBeGreaterThan(0);
    const faint = tooFaint(texts) as Text[];
    expect.soft(faint.map((t) => `"${t.text}" ${contrastOf(t).toFixed(2)}`), theme).toEqual([]);
  }
}

test("F-193 a finished day that fell short can be read in every theme", async ({ page }) => {
  await open(page, PAST_DAY);
  await expectReadable(page, "pastday", page.locator("main"), /short/);
});

test("F-193 the question about an unlikely weight can be read in every theme", async ({ page }) => {
  await open(page, SCREENS.progress);
  for (const target of OVERLAYS.weighin.press) await target(page).click();
  const sheet = OVERLAYS.weighin.area(page);
  await sheet.getByLabel(/^Weight in/).fill("300");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expectReadable(page, "weighin", sheet, /^Check this weight/);
});

test("F-194 Delete in the food detail can be read in every theme", async ({ page }) => {
  await open(page, SCREENS.log);
  for (const target of OVERLAYS.entrydrawer.press) await target(page).click();
  await expectReadable(page, "entrydrawer", OVERLAYS.entrydrawer.area(page), /^Delete$/);
});

test("F-195 a secondary button can be read under a mouse in every theme", async ({ page }) => {
  await open(page, SCREENS.log);
  const button = page.locator("main [data-slot=button][data-variant=secondary]").filter({ hasText: "My foods" });
  await button.hover();
  await expectReadable(page, "hover", button.locator("xpath=.."), /^My foods$/);
});
