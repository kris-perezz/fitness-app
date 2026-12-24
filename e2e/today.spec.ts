import { test, expect } from "./test";
import { contrastOf } from "../scripts/fix/measure/contrast.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { SEED_TODAY } from "../scripts/fix/seed-data.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];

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

test.describe(() => {
  // The frozen moment is 02:00 on the 23rd here, and the app's day only ends at 04:00.
  test.use({ timezoneId: "Asia/Dhaka" });

  for (const view of ["logmonth", "progress", "train", "whichday"] as const) {
    test(`F-027 after midnight today on ${view} is still the day the app logs to`, async ({ page }) => {
      for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
        await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
      }
      const path = SCREENS[view === "whichday" ? "train" : view];
      await page.goto(path, { waitUntil: "networkidle" });
      // The server learns the time zone from a cookie the first visit sets.
      await page.goto(path, { waitUntil: "networkidle" });
      const local = await page.evaluate(() => [new Date().toLocaleDateString("en-CA"), new Date().getHours()]);
      expect(local, "the browser's own day and hour").toEqual(["2026-12-23", 2]);

      if (view === "whichday") await page.getByRole("button", { name: "Past day" }).click();
      const calendar = (view === "whichday" ? page.getByRole("dialog") : page.locator("main")).locator("[data-slot=calendar]");
      await calendar.waitFor();
      // The sheet slides in.
      await page.waitForTimeout(600);

      const marked = () =>
        calendar.locator("td[data-day]").evaluateAll((cells) => {
          const { ringsOf } = globalThis as unknown as { ringsOf: (el: Element) => (Mark & { key: string })[] };
          return cells
            .map((cell) => ({
              day: cell.getAttribute("data-day"),
              today: cell.getAttribute("data-today") === "true",
              spoken: cell.querySelector("button")!.getAttribute("aria-label")?.startsWith("Today"),
              // A logged day outside the month has an edge of 1 px.
              ringed: ringsOf(cell).some((ring) => ring.key.includes(" 2px inset")),
              disabled: cell.querySelector("button")!.disabled,
            }))
            .filter((cell) => cell.today || cell.spoken || cell.ringed);
        });
      const appDay = [{ day: SEED_TODAY, today: true, spoken: true, ringed: true, disabled: false }];
      expect.soft(await marked(), "as the page opens").toEqual(appDay);

      // The page opens with the server's marks. The browser draws its own only once a day is new to it.
      const day = calendar.locator(`td[data-day="${SEED_TODAY}"]`);
      await calendar.getByRole("button", { name: "Go to the Previous Month" }).click();
      await expect(day).toHaveCount(0);
      await calendar.getByRole("button", { name: "Go to the Next Month" }).click();
      await expect(day).toHaveCount(1);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(300);
      await shot(page, `${view}-after-midnight`, calendar);
      expect.soft(await marked(), "after paging a month away and back").toEqual(appDay);
      await expect(calendar.locator('td[data-day="2026-12-23"] button'), "the browser's day").toBeDisabled();
    });
  }
});

test("F-002 today keeps its ring in the day picker once it is picked", async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
  await page.goto(SCREENS.train, { waitUntil: "networkidle" });
  // The server learns the time zone from a cookie the first visit sets.
  await page.goto(SCREENS.train, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Past day" }).click();
  const calendar = page.getByRole("dialog").locator("[data-slot=calendar]");
  const today = calendar.locator("td[data-today=true]");
  await expect(today).toHaveCount(1);
  await page.addStyleTag({ content: "*{transition:none!important}" });
  // The sheet slides in.
  await page.waitForTimeout(600);

  for (const state of ["not-picked", "picked"]) {
    if (state === "picked") {
      await today.getByRole("button").click();
      await expect(today).toHaveAttribute("data-selected", "true");
      await page.mouse.move(0, 0);
    }
    for (const theme of THEMES) {
      await page.evaluate(
        ([all, name]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(name as string);
        },
        [THEMES, theme] as const,
      );
      await shot(page, `whichday-today-${state}-${theme}`, calendar);
      const { fills, rings } = await today.evaluate((cell) => {
        const { fillOf, ringsOf } = globalThis as unknown as Record<
          "fillOf" | "ringsOf",
          (el: Element) => (Mark & { key: string })[]
        >;
        const button = cell.querySelector("button")!;
        const fills = fillOf(button);
        // The button covers the cell, so once it is filled only what it draws itself can be seen.
        return { fills, rings: ringsOf(fills.length > 0 ? button : cell) };
      });
      expect.soft(fills.length, `${theme}, ${state}: filled`).toBe(state === "picked" ? 1 : 0);
      // The focus ring lies outside the day and says nothing about today.
      const inside = rings.filter((ring) => ring.key.includes("inset"));
      const best = Math.max(0, ...inside.map((ring) => contrastOf(ring)));
      expect.soft(best, `${theme}, ${state}: ring around today`).toBeGreaterThanOrEqual(3);
    }
  }
});
