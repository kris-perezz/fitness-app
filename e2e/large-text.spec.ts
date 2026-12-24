import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

// As on a phone, where no scrollbar takes room from the page.
test.use({ isMobile: true, hasTouch: true });

async function open(page: Page, screen: keyof typeof SCREENS) {
  await page.goto(SCREENS[screen], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.addStyleTag({ content: "*{transition:none!important}" });
}

const textSize = (page: Page, percent: number) =>
  page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);

/** Texts and buttons of one row that share space, and those that reach past the edge of the card. */
function faultsInTables(main: Element) {
  const faults: string[] = [];
  const tables = [...main.querySelectorAll("table")];
  tables.forEach((table, index) => {
    const card = table.closest("[data-slot=card]")!.getBoundingClientRect();
    for (const row of table.rows) {
      if (row.cells.length < 5) continue;
      const parts = [...row.cells].flatMap((cell) => {
        if (cell.querySelector(".sr-only")) return [];
        const button = cell.querySelector("button");
        const range = document.createRange();
        range.selectNodeContents(cell);
        const boxes = button ? [button.getBoundingClientRect()] : [...range.getClientRects()];
        const name = button?.getAttribute("aria-label") ?? cell.textContent;
        return [{ name, left: Math.min(...boxes.map((b) => b.left)), right: Math.max(...boxes.map((b) => b.right)) }];
      });
      parts.forEach((part, i) => {
        const where = `table ${index + 1}, row ${row.rowIndex}: ${part.name}`;
        if (part.left < card.left || part.right > card.right) faults.push(`${where} is past the card's edge`);
        const next = parts[i + 1];
        if (next && part.right > next.left) faults.push(`${where} runs into ${next.name}`);
      });
    }
  });
  return { tables: tables.length, faults };
}

test("F-017 the columns of a set table stay apart at 100% and 200% text", async ({ page }) => {
  await open(page, "workout");
  const main = page.locator("main");
  const check = async (state: string) => {
    const { tables, faults } = await main.evaluate(faultsInTables);
    expect.soft(tables, `${state}: tables`).toBeGreaterThan(0);
    expect.soft(faults, state).toEqual([]);
  };

  for (const percent of [100, 200]) {
    await textSize(page, percent);
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      await check(`${percent}% text at ${width} px`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, `workout-${percent}`, page.getByRole("table").first());
  }

  // The longest heading and a heavy load in small steps, which the test data has not got.
  await main.evaluate((el) => {
    for (const table of el.querySelectorAll("table")) {
      table.rows[0].cells[1].textContent = "Load / side";
      table.rows[table.rows.length - 1].cells[1].querySelector("span span")!.textContent = "1002.5 lb";
    }
  });
  await check("200% text with a long heading and load");
  await shot(page, "workout-200-long", page.getByRole("table").first());
});

/** Buttons, weekdays and days that no scrolling brings on screen, and those cut by their own box. */
function outOfReach(area: Element) {
  const width = document.documentElement.clientWidth;
  return [...area.querySelectorAll("button, th, td")]
    .filter((el) => {
      const box = el.getBoundingClientRect();
      const cut = el.matches("button") && el.scrollWidth > el.clientWidth + 1;
      return box.width > 0 && (box.left < 0 || box.right > width || cut);
    })
    .map((el) => el.getAttribute("aria-label") ?? el.getAttribute("data-day") ?? el.textContent);
}

test("F-028 Train and its Which day? sheet stay on screen at 200% text", async ({ page }) => {
  await open(page, "train");
  await textSize(page, 200);
  const main = page.locator("main");
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(600);
    expect.soft(await page.evaluate(() => innerWidth), `width of the page at ${width} px`).toBe(width);
    expect.soft(await main.evaluate(outOfReach), `Train at ${width} px`).toEqual([]);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "train-200");
  await shot(page, "train-200-calendar", main.locator("[data-slot=calendar]"));
  // Not a click: on a page wider than the phone it never settles, and the sheet has to be judged too.
  await page.getByRole("button", { name: "Past day" }).dispatchEvent("click");
  const sheet = page.getByRole("dialog", { name: "Which day?" });
  await sheet.waitFor();
  // The sheet slides in.
  await page.waitForTimeout(600);
  await shot(page, "whichday-200");
  expect.soft(await sheet.evaluate(outOfReach), "Which day?").toEqual([]);
  await expect.soft(sheet.getByRole("button", { name: /^Log / }), "the button that opens the day").toBeInViewport({ ratio: 1 });
});

/** Legend entries past the screen, columns past the card, and rings drawn over a date. */
function faultsInMonth(main: Element) {
  const width = document.documentElement.clientWidth;
  const legend = ["Calories", "Protein", "Carbs", "Fat"].map((name) => {
    const entry = [...main.querySelectorAll("span")].find((el) => el.textContent === name);
    const box = entry?.getBoundingClientRect();
    return box && box.width > 0 && box.left >= 0 && box.right <= width ? "" : `${name} is not all on screen`;
  });
  const calendar = main.querySelector("[data-slot=calendar]")!;
  const card = calendar.closest("[data-slot=card]")!.getBoundingClientRect();
  const columns = [...calendar.querySelectorAll("th, td")]
    .filter((el) => el.getBoundingClientRect().left < card.left || el.getBoundingClientRect().right > card.right)
    .map((el) => `${el.textContent} is past the card's edge`);
  const rings = [...calendar.querySelectorAll("td svg")].map((el) => el.getBoundingClientRect());
  const covered = [...calendar.querySelectorAll("td button > span")]
    .filter((el) => {
      const date = el.getBoundingClientRect();
      return rings.some(
        (ring) =>
          ring.left < date.right && ring.right > date.left && ring.top < date.bottom - 1 && ring.bottom > date.top + 1,
      );
    })
    .map((el) => `a ring covers ${el.textContent}`);
  return {
    weekdays: calendar.querySelectorAll("th").length,
    rings: rings.length,
    faults: [...legend.filter(Boolean), ...columns, ...covered],
  };
}

test("F-030 the month shows its whole legend and all seven weekdays at 200% text", async ({ page }) => {
  await open(page, "logmonth");
  const main = page.locator("main");
  for (const percent of [100, 200]) {
    await textSize(page, percent);
    for (const width of [390, 360]) {
      const state = `${percent}% text at ${width} px`;
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(600);
      expect.soft(await page.evaluate(() => innerWidth), `width of the page, ${state}`).toBe(width);
      const { weekdays, rings, faults } = await main.evaluate(faultsInMonth);
      expect.soft(weekdays, `weekdays, ${state}`).toBe(7);
      expect.soft(rings, `days with rings, ${state}`).toBeGreaterThan(0);
      expect.soft(faults, state).toEqual([]);
      await shot(page, `logmonth-${percent}-${width}`);
    }
  }
});

test("F-017 the form for changing a set shows its figures inside the card at 200% text", async ({ page }) => {
  await open(page, "workout");
  await textSize(page, 200);
  await page.getByRole("button", { name: "Edit set 2" }).first().click();
  const form = page.locator("main table form");
  await form.waitFor();
  await shot(page, "workout-200-edit", form);
  const past = await form.evaluate((el) => {
    const card = el.closest("table")!.closest("[data-slot=card]")!.getBoundingClientRect();
    return [...el.querySelectorAll("input,button")]
      .filter((control) => {
        const box = control.getBoundingClientRect();
        return box.left < card.left || box.right > card.right;
      })
      .map((control) => control.id || control.getAttribute("aria-label") || control.textContent);
  });
  expect.soft(past, "controls past the card's edge").toEqual([]);
  const cut = await form
    .locator("input")
    .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.id));
  expect.soft(cut, "fields too narrow for their figure").toEqual([]);
});
