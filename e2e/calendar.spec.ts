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

test.describe(() => {
  // As on a phone, where no scrollbar takes room from the page.
  test.use({ isMobile: true, hasTouch: true });

  for (const [view, { on, press }] of Object.entries(CALENDARS)) {
    test(`F-021 every day of ${view} fits on a small phone`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 844 });
      await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
      await page.locator("main:not([aria-busy])").waitFor();
      for (const target of press) await target(page).click();
      const box = press.length
        ? page.getByRole("dialog")
        : page.locator("main [data-slot=card]", { has: page.locator("[data-slot=calendar]") });
      const calendar = box.locator("[data-slot=calendar]");
      await calendar.waitFor();

      for (const width of [390, 360, 320]) {
        await page.setViewportSize({ width, height: 844 });
        // The sheet slides in.
        await page.waitForTimeout(600);
        await shot(page, `${view}-${width}`, calendar);
        const seen = await calendar.evaluate((el, edge) => {
          const around = edge!.getBoundingClientRect();
          const left = Math.max(0, around.left);
          const right = Math.min(document.documentElement.clientWidth, around.right);
          const parts = [...el.querySelectorAll("button, th, td, td svg")].map((part) => ({
            name: part.getAttribute("aria-label") ?? part.getAttribute("data-day") ?? part.tagName,
            box: part.getBoundingClientRect(),
          }));
          const days = [...el.querySelectorAll("td[data-day]")];
          return {
            days: days.length,
            past: parts.filter((part) => part.box.left < left || part.box.right > right).map((part) => part.name),
            // Rounded, because a seventh of the room is rarely a whole pixel.
            narrowest: Math.round(Math.min(...days.map((day) => day.getBoundingClientRect().width))),
            wideMarks: days.filter((day) => {
              const mark = day.querySelector("svg");
              return mark && mark.getBoundingClientRect().width > day.getBoundingClientRect().width;
            }).length,
          };
        }, await box.elementHandle());
        const at = `${view} at ${width} px`;
        expect.soft(seen.days, `${at}: days`).toBe(42);
        expect.soft(seen.past, `${at}: past the edge`).toEqual([]);
        expect.soft(seen.wideMarks, `${at}: rings wider than their day`).toBe(0);
        // Seven full touch targets fit from 360 px up.
        expect.soft(seen.narrowest, `${at}: width of a day`).toBeGreaterThanOrEqual(width >= 360 ? 44 : 40);
      }
    });
  }
});

test.describe(() => {
  test.use({ isMobile: true, hasTouch: true });

  for (const view of ["train", "progress"] as const) {
    test(`F-039 a filled day of ${view} can be tapped over its whole cell`, async ({ page }) => {
      await page.goto(SCREENS[view], { waitUntil: "networkidle" });
      await page.locator("main:not([aria-busy])").waitFor();
      const calendar = page.locator("main [data-slot=calendar]");

      for (const [width, text] of [[390, 100], [360, 100], [390, 200]]) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), text);
        await calendar.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await page.waitForTimeout(300);
        await shot(page, `${view}-${width}-${text}`, calendar);
        const days = await calendar.locator("td[data-day]").evaluateAll((cells) => {
          const { fillOf } = globalThis as unknown as { fillOf: (el: Element) => unknown[] };
          return cells.map((cell) => {
            const button = cell.querySelector("button")!;
            const { left, right, top, bottom } = cell.getBoundingClientRect();
            const [x, y] = [(left + right) / 2, (top + bottom) / 2];
            const edges = { left: [left + 1, y], right: [right - 1, y], top: [x, top + 1], bottom: [x, bottom - 1] };
            const size = button.getBoundingClientRect();
            return {
              day: cell.getAttribute("data-day"),
              filled: fillOf(cell).length > 0 && !cell.hasAttribute("data-today"),
              // Rounded to tenths, because layout works in fractions of a pixel.
              width: Math.round(size.width * 10) / 10,
              height: Math.round(size.height * 10) / 10,
              strays: Math.max(left - size.left, size.right - right, top - size.top, size.bottom - bottom) > 0.5,
              // A day still to come takes no taps at all.
              missed: Object.entries(edges)
                .filter(([, [atX, atY]]) => !button.disabled && !button.contains(document.elementFromPoint(atX, atY)))
                .map(([edge]) => edge),
            };
          });
        });
        const at = `${view} at ${width} px and ${text}% text`;
        expect.soft(days.filter((day) => day.filled).length, `${at}: filled days`).toBeGreaterThan(0);
        expect.soft(days.filter((day) => day.strays).map((day) => day.day), `${at}: past the cell`).toEqual([]);
        const small = days.filter((day) => day.width < 44 || day.height < 44);
        expect.soft(small.map((day) => `${day.day} ${day.width}x${day.height}`), `${at}: under 44 px`).toEqual([]);
        const missed = days.filter((day) => day.missed.length > 0);
        expect.soft(missed.map((day) => `${day.day} ${day.missed}`), `${at}: edges that are not the day's`).toEqual([]);
      }
    });
  }
});

test.describe(() => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 844, height: 390 } });

  test("F-029 Which day? on a phone on its side shows its button and scrolls to every day", async ({ page }) => {
    await page.goto(SCREENS.train, { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    await page.getByRole("button", { name: "Past day" }).click();
    const sheet = page.getByRole("dialog", { name: "Which day?" });
    await sheet.waitFor();
    await page.waitForTimeout(600);
    await shot(page, "whichday-landscape");
    await expect.soft(sheet.getByRole("button", { name: /^Log / }), "the button that opens the day").toBeInViewport({ ratio: 1 });

    // A finger or a wheel scrolls only a box that offers it, which scrollIntoView would not notice.
    const scrolls = await sheet.locator("[data-slot=calendar]").evaluate((el) => {
      let box = el.parentElement;
      while (box && !(/auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement;
      if (!box?.closest("[role=dialog]")) return false;
      box.scrollTop = box.scrollHeight;
      return true;
    });
    expect.soft(scrolls, "the calendar scrolls inside the sheet").toBe(true);
    await expect.soft(sheet.locator("td[data-day]").last(), "the last day").toBeInViewport({ ratio: 1 });
    await shot(page, "whichday-landscape-end");
  });
});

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
