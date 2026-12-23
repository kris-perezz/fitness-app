import { test, expect } from "@playwright/test";
import { contrastOf } from "../scripts/fix/measure/contrast.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];

/** A zone where it is about noon, because the app starts a new day only at 04:00. */
const ahead = 12 - new Date().getUTCHours();
test.use({ timezoneId: ahead === 0 ? "Etc/GMT" : `Etc/GMT${ahead > 0 ? "-" : "+"}${Math.abs(ahead)}` });

type Mark = { color: number[]; layers: number[][] };

test("F-002 the ring around today can be seen on a logged day", async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
  await page.goto(SCREENS.progress, { waitUntil: "networkidle" });
  // The server learns the time zone from a cookie the first visit sets.
  await page.goto(SCREENS.progress, { waitUntil: "networkidle" });
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /^(Weigh in|Weighed in)/ }).click();
  await dialog.getByLabel("Weight in pounds").fill("150");
  await dialog.getByRole("button", { name: /^(Weigh in|Save)$/ }).click();
  await expect(dialog).toBeHidden();

  try {
    await page.addStyleTag({ content: "*{transition:none!important}" });
    const calendar = page.locator("main [data-slot=calendar]");
    const today = calendar.locator("td[data-today=true]");
    for (const where of ["in the month", "outside the month"]) {
      // Today lies outside the month shown only in the first days of a month, so that state is set by hand.
      if (where === "outside the month") await today.evaluate((cell) => cell.setAttribute("data-outside", "true"));
      for (const theme of THEMES) {
        await page.evaluate(
          ([all, name]) => {
            document.documentElement.classList.remove(...all);
            document.documentElement.classList.add(name as string);
          },
          [THEMES, theme] as const,
        );
        await shot(page, `today-${where.replaceAll(" ", "-")}-${theme}`, calendar);
        const { fills, rings } = await today.evaluate((cell) => {
          const { fillOf, ringsOf } = globalThis as unknown as Record<"fillOf" | "ringsOf", (el: Element) => Mark[]>;
          return { fills: fillOf(cell), rings: ringsOf(cell) };
        });
        expect.soft(fills.length, `${theme}, ${where}: today is filled`).toBe(1);
        const best = Math.max(0, ...rings.map((ring) => contrastOf(ring)));
        expect.soft(best, `${theme}, ${where}: ring against the fill`).toBeGreaterThanOrEqual(3);
      }
    }
  } finally {
    await page.getByRole("button", { name: /^Weighed in/ }).click();
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    // The delete is only committed once the 5s undo toast closes.
    await expect(page.getByRole("button", { name: "Undo" })).toBeHidden({ timeout: 10_000 });
    await page.waitForTimeout(500);
    await page.reload();
  }
  await expect(page.getByRole("button", { name: /^Weighed in/ })).toHaveCount(0);
});
