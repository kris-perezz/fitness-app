import { test, expect, type Locator, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { answerLabel, upload } from "./label";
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

/** Scrolls the sheet from top to bottom and notes which days and buttons show in full, not under anything else. */
function daysWhileScrolling(sheet: Element) {
  const shows = (el: Element) => {
    const box = el.getBoundingClientRect();
    return [
      [box.left + 3, box.top + 3],
      [box.right - 3, box.top + 3],
      [box.left + 3, box.bottom - 3],
      [box.right - 3, box.bottom - 3],
    ].every(([x, y]) => {
      const top = document.elementFromPoint(x, y);
      // The sheet's own background also lies beside the part that scrolls, where a day is cut off.
      return top !== null && top !== sheet && sheet.contains(top) && (el.contains(top) || top.contains(el));
    });
  };
  const weeks = [...sheet.querySelectorAll("tr")].filter((row) => row.querySelector("td[data-day]"));
  const days = [...sheet.querySelectorAll("td[data-day]")];
  const buttons = [...sheet.querySelectorAll("button")].filter((el) => !el.closest("td"));
  const name = (el: Element) => el.getAttribute("aria-label") ?? el.getAttribute("data-day") ?? el.textContent!;

  const picked = sheet.querySelector("td[data-selected=true]");
  const pickedShows = picked !== null && shows(picked);

  let box = sheet.querySelector("[data-slot=calendar]")!.parentElement!;
  while (box !== sheet && !(/auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) {
    box = box.parentElement!;
  }
  const missed = new Set([...days, ...buttons]);
  let mostWeeks = 0;
  for (let at = 0; at <= box.scrollHeight - box.clientHeight + 8; at += 8) {
    box.scrollTop = at;
    for (const el of missed) if (shows(el)) missed.delete(el);
    mostWeeks = Math.max(mostWeeks, weeks.filter((row) => [...row.querySelectorAll("td")].every(shows)).length);
  }
  return { days: days.length, pickedShows, mostWeeks, missed: [...missed].map(name) };
}

test("F-203 Which day? shows its days at 200% text on a phone on its side", async ({ page }) => {
  await open(page, "train");
  await textSize(page, 200);
  for (const [width, height] of [[667, 375], [740, 360], [844, 390]]) {
    const at = `${width} × ${height}`;
    await page.setViewportSize({ width, height });
    await page.getByRole("button", { name: "Past day" }).click();
    const sheet = page.getByRole("dialog", { name: "Which day?" });
    await sheet.waitFor();
    // The sheet slides in.
    await page.waitForTimeout(600);
    await shot(page, `whichday-200-${width}`);
    const seen = await sheet.evaluate(daysWhileScrolling);
    await shot(page, `whichday-200-${width}-end`);
    expect.soft(seen.days, `${at}: days`).toBe(42);
    expect.soft(seen.pickedShows, `${at}: the picked day shows when the sheet opens`).toBe(true);
    expect.soft(seen.mostWeeks, `${at}: whole weeks on screen at once`).toBeGreaterThanOrEqual(2);
    expect.soft(seen.missed, `${at}: days and buttons no scrolling brings into view`).toEqual([]);
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
  }
});

/** Where an open list lies, and which of its options show in full, not under anything else. */
function optionsInView(list: Element) {
  const box = list.getBoundingClientRect();
  // The middle of each side, because the corners of an option are round.
  const shows = (el: Element) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    const [x, y] = [(left + right) / 2, (top + bottom) / 2];
    return [[x, top + 2], [x, bottom - 2], [left + 2, y], [right - 2, y]].every(([px, py]) =>
      el.contains(document.elementFromPoint(px, py)),
    );
  };
  const options = [...list.querySelectorAll("[role=option]")];
  return {
    all: options.map((el) => el.textContent!),
    shown: options.filter(shows).map((el) => el.textContent!),
    onScreen: box.top >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth,
  };
}

/** A finger, because the list puts itself back when a script sets how far it is scrolled. */
async function swipeUp(page: Page, distance: number) {
  const { width, height } = page.viewportSize()!;
  const [x, from] = [Math.round(width / 2), Math.round(height * 0.7)];
  const finger = await page.context().newCDPSession(page);
  await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
  for (let moved = 10; moved <= distance; moved += 10) {
    await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: from - moved }] });
    await page.waitForTimeout(16);
  }
  await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await finger.detach();
  // The list rolls on for a moment.
  await page.waitForTimeout(400);
}

// Nothing here is ever submitted, so the test data stays as it is.
for (const [width, height] of [[667, 375], [740, 360], [844, 390]]) {
  test(`F-204 the lists in Create an exercise stay on screen at 200% text, ${width} × ${height}`, async ({ page }) => {
    await open(page, "workout");
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByRole("button", { name: "Create an exercise" }).click();
    const fields = page.getByRole("combobox");
    await expect(fields).toHaveCount(2);
    await textSize(page, 200);
    await page.setViewportSize({ width, height });
    // The sheet takes its new size.
    await page.waitForTimeout(600);
    for (const [index, name] of ["muscle-group", "equipment"].entries()) {
      await fields.nth(index).tap();
      const list = page.getByRole("listbox");
      await list.waitFor();
      // The list grows as it opens.
      await page.waitForTimeout(300);
      await shot(page, `${name}-200-${width}`);

      let now = await list.evaluate(optionsInView);
      const views = [now];
      for (let swipes = 0; swipes < 20 && !now.shown.includes(now.all.at(-1)!); swipes++) {
        await swipeUp(page, 100);
        now = await list.evaluate(optionsInView);
        views.push(now);
      }
      await shot(page, `${name}-200-${width}-end`);

      const seen = new Set(views.flatMap(({ shown }) => shown));
      expect.soft(now.all.length, `${name}: options`).toBeGreaterThan(1);
      expect.soft(views.filter(({ onScreen }) => !onScreen).length, `${name}: times the list left the screen`).toBe(0);
      expect.soft(Math.min(...views.map(({ shown }) => shown.length)), `${name}: whole options at once`).toBeGreaterThanOrEqual(3);
      expect.soft(now.all.filter((option) => !seen.has(option)), `${name}: options no swipe brings into view`).toEqual([]);
      await page.keyboard.press("Escape");
      await list.waitFor({ state: "hidden" });
    }
  });
}

test("F-221 the lists in Create an exercise stay on screen at 200% text when opened on a phone on its side", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page, "workout");
  await textSize(page, 200);
  await page.getByRole("button", { name: "Add exercise" }).click();
  await page.getByRole("button", { name: "Create an exercise" }).dispatchEvent("click");
  const fields = page.getByRole("combobox");
  await expect(fields).toHaveCount(2);
  await page.waitForTimeout(700);
  for (const [index, name] of ["muscle-group", "equipment"].entries()) {
    await fields.nth(index).tap();
    const list = page.getByRole("listbox");
    await list.waitFor();
    // The list grows as it opens.
    await page.waitForTimeout(300);
    await shot(page, `${name}-modal`);
    const { shown, onScreen } = await list.evaluate(optionsInView);
    expect.soft(onScreen, `${name}: the list is on screen`).toBe(true);
    expect.soft(shown.length, `${name}: whole options at once`).toBeGreaterThanOrEqual(3);
    await page.keyboard.press("Escape");
    await list.waitFor({ state: "hidden" });
  }
});

test("F-206 the Muscle group list follows the finger at 200% text on a phone on its side", async ({ page }) => {
  await open(page, "workout");
  await page.getByRole("button", { name: "Add exercise" }).click();
  await page.getByRole("button", { name: "Create an exercise" }).click();
  const field = page.getByRole("combobox").first();
  await field.waitFor();
  await textSize(page, 200);
  await page.setViewportSize({ width: 740, height: 360 });
  // The sheet takes its new size.
  await page.waitForTimeout(600);
  await field.tap();
  const list = page.getByRole("listbox");
  await list.waitFor();
  // The list grows as it opens.
  await page.waitForTimeout(300);

  const view = list.locator("[data-radix-select-viewport]");
  await view.evaluate((el) => {
    el.dataset.path = "0";
    el.addEventListener("scroll", () => (el.dataset.path += ` ${Math.round(el.scrollTop)}`));
  });
  await swipeUp(page, 200);
  await shot(page, "muscle-group-200-swiped");
  const path = (await view.getAttribute("data-path"))!.split(" ").map(Number);
  expect.soft(path.filter((at, i) => at < path[i - 1]), "places the list sprang back to").toEqual([]);
  expect.soft(path.at(-1), "how far the list moved").toBeGreaterThan(50);

  const { shown } = await list.evaluate(optionsInView);
  await list.getByRole("option", { name: shown[1], exact: true }).tap();
  await expect.soft(field, "the option tapped after the swipe").toHaveText(shown[1]);

  // The arrow keys still work in a list that a finger has moved.
  await field.tap();
  await list.waitFor();
  await page.waitForTimeout(300);
  await swipeUp(page, 100);
  await page.keyboard.press("ArrowDown");
  await expect.soft(list.getByRole("option").and(page.locator(":focus")), "the option the arrow key reaches").toHaveCount(1);
});

/** Scrolls everything in a sheet that scrolls, and names the buttons, links and fields that never show in full. */
function neverInFull(sheet: Element) {
  const shows = (el: Element) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    const [x, y] = [(left + right) / 2, (top + bottom) / 2];
    return [[x, top + 3], [x, bottom - 3], [left + 3, y], [right - 3, y]].every(([px, py]) => {
      const hit = document.elementFromPoint(px, py);
      // A button that is off lets the pointer through to what holds it.
      return el.contains(hit) || (el.matches(":disabled") && hit === el.parentElement);
    });
  };
  const controls = [...sheet.querySelectorAll("button, a[href], input")].filter(
    (el) => el.getBoundingClientRect().width > 1,
  );
  const missed = new Set(controls);
  const look = () => missed.forEach((el) => shows(el) && missed.delete(el));
  look();
  for (const box of [sheet, ...sheet.querySelectorAll("*")]) {
    if (!/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
    for (let at = 0; at <= box.scrollHeight - box.clientHeight + 8; at += 8) {
      box.scrollTop = at;
      look();
    }
    box.scrollTop = 0;
  }
  const name = (el: Element) =>
    el.getAttribute("aria-label") ?? el.getAttribute("placeholder") ?? (el.id || el.textContent!.slice(0, 40));
  return { controls: controls.length, missed: [...missed].map(name) };
}

// Nothing here is ever saved, so the test data stays as it is.
for (const [width, height, percent] of [[667, 375, 200], [740, 360, 200], [844, 390, 200], [844, 390, 150]]) {
  test(`F-208 the sheets show all they hold at ${percent}% text on a phone on its side, ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const show = async (name: keyof typeof OVERLAYS) => {
      const { on, press, area } = OVERLAYS[name];
      await open(page, on as keyof typeof SCREENS);
      await textSize(page, percent);
      for (const target of press) await target(page).click();
      await area(page).waitFor();
      return area(page);
    };
    const check = async (state: string, sheet: Locator) => {
      // The sheet slides in, and a field takes the focus a moment later.
      await page.waitForTimeout(700);
      if (width === 740) await shot(page, `${state}-${percent}-${width}`);
      const { controls, missed } = await sheet.evaluate(neverInFull);
      expect.soft(controls, `${state}: controls`).toBeGreaterThan(1);
      expect.soft(missed, `${state}: never in full view`).toEqual([]);
    };

    const add = await show("addsheet");
    await check("addsheet", add);
    await add.getByPlaceholder("Search for a food").fill("chicken");
    await check("addsheet-search", add);
    // Not a click: one that is out of reach would end the test before the other sheets are judged.
    const press = (button: Locator) => button.dispatchEvent("click");
    await press(add.getByRole("listitem").getByRole("button").first());
    await check("addsheet-amount", add);
    await press(add.getByRole("button", { name: "Back" }));
    await press(add.getByRole("button", { name: "Describe" }));
    await check("addsheet-describe", add);
    await press(add.getByRole("button", { name: "Back" }));
    await press(add.getByRole("button", { name: "Label" }));
    await check("addsheet-label", add);

    const exercises = await show("exercisepicker");
    await check("exercisepicker", exercises);
    await press(exercises.getByRole("button", { name: "Create an exercise" }));
    await check("exercisepicker-create", exercises);

    await check("entrydrawer", await show("entrydrawer"));
    await check("weighin", await show("weighin"));
  });
}

test("F-208 a finger moves the add sheet at 200% text on a phone on its side, and each step starts at its top", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await open(page, "log");
  await textSize(page, 200);
  await OVERLAYS.addsheet.press[0](page).click();
  const sheet = OVERLAYS.addsheet.area(page);
  await sheet.waitFor();
  await page.waitForTimeout(700);
  const food = sheet.getByRole("listitem").first();
  for (let swipes = 0; swipes < 4; swipes++) await swipeUp(page, 100);
  await expect(sheet, "the sheet stays open").toBeVisible();
  await expect.soft(sheet.getByRole("button", { name: /^Add to/ }), "the title makes room").not.toBeInViewport();
  await food.getByRole("button").dispatchEvent("click");
  await sheet.getByRole("button", { name: "Back" }).waitFor();
  await expect.soft(sheet.getByRole("button", { name: /^Add to/ }), "the top of the next step").toBeInViewport();
});

/** The control that has the focus, and whether all of it shows, not under anything else. */
function focusInView(sheet: Element) {
  const el = document.activeElement!;
  const { left, right, top, bottom } = el.getBoundingClientRect();
  const [x, y] = [(left + right) / 2, (top + bottom) / 2];
  return {
    name: el.getAttribute("aria-label") ?? el.getAttribute("placeholder") ?? (el.id || el.textContent!.slice(0, 40)),
    index: [...sheet.querySelectorAll("*")].indexOf(el),
    shows: [[x, top + 2], [x, bottom - 2], [left + 2, y], [right - 2, y]].every(([px, py]) =>
      // The touch area around the sheet's handle reaches over the content but paints nothing.
      el.contains(document.elementsFromPoint(px, py).find((hit) => !hit.matches("[data-vaul-handle-hitarea]")) ?? null),
    ),
  };
}

// Nothing here is ever saved, so the test data stays as it is.
for (const name of ["whichday", "addsheet", "exercisepicker", "entrydrawer", "weighin"] as const) {
  test(`F-211 Tab goes around ${name} on a phone on its side and every control it reaches is in view`, async ({ page }) => {
    test.slow();
    const { on, press, area } = OVERLAYS[name];
    for (const [width, height] of [[667, 375], [740, 360], [844, 390]]) {
      for (const percent of [100, 200]) {
        const state = `${percent}% text at ${width} × ${height}`;
        await page.setViewportSize({ width, height });
        await open(page, on as keyof typeof SCREENS);
        await textSize(page, percent);
        for (const target of press) await target(page).click();
        const sheet = area(page);
        await sheet.waitFor();
        // The sheet slides in, and a field takes the focus a moment later.
        await page.waitForTimeout(700);

        const hidden = new Set<string>();
        for (const key of ["Tab", "Shift+Tab"]) {
          const next = async () => {
            const before = (await sheet.evaluate(focusInView)).index;
            // A date field keeps the focus for its month, day, year and button.
            for (let presses = 0; presses < 5; presses++) {
              await page.keyboard.press(key);
              const now = await sheet.evaluate(focusInView);
              if (now.index !== before) return now;
            }
            return sheet.evaluate(focusInView);
          };
          const first = await next();
          expect.soft(first.index, `${state}: ${key} stays in the sheet`).toBeGreaterThanOrEqual(0);
          let now = first;
          let steps = 0;
          do {
            if (!now.shows) hidden.add(`${key}: ${now.name}`);
            now = await next();
            steps++;
          } while (now.index !== first.index && steps < 150);
          expect.soft(steps, `${state}: controls ${key} reaches`).toBeGreaterThan(1);
          expect.soft(now.index, `${state}: ${key} comes round again`).toBe(first.index);
          if (!now.shows) hidden.add(`${key}, round again: ${now.name}`);
          if (key === "Tab" && width === 740) await shot(page, `${name}-${percent}-round-again`);
        }
        expect.soft([...hidden], `${state}: focused but not in full view`).toEqual([]);
      }
    }
  });
}

// Create is never pressed, so the test data stays as it is.
test("F-217 the New recipe sheet shows all it holds with large text on a phone on its side", async ({ page }) => {
  test.slow();
  const { on, press, area } = OVERLAYS.newrecipe;
  for (const [width, height, percent] of [[667, 375, 200], [740, 360, 200], [844, 390, 200], [740, 360, 150], [390, 844, 200]]) {
    const state = `${percent}% text at ${width} × ${height}`;
    await page.setViewportSize({ width, height });
    await open(page, on as keyof typeof SCREENS);
    await textSize(page, percent);
    for (const target of press) await target(page).click();
    const sheet = area(page);
    await sheet.waitFor();
    // Create is off, and out of Tab's way, until the recipe has a name.
    await sheet.getByRole("textbox").fill("Adobo");
    // The sheet slides in, and the field takes the focus a moment later.
    await page.waitForTimeout(700);
    await shot(page, `newrecipe-${percent}-${width}`);
    const { controls, missed } = await sheet.evaluate(neverInFull);
    expect.soft(controls, `${state}: controls`).toBe(2);
    expect.soft(missed, `${state}: never in full view`).toEqual([]);

    await sheet.getByRole("textbox").focus();
    for (const [key, name] of [["Tab", "Create"], ["Shift+Tab", "Chicken adobo"], ["Shift+Tab", "Create"]]) {
      await page.keyboard.press(key);
      const now = await sheet.evaluate(focusInView);
      expect.soft(now.name, `${state}: ${key} reaches`).toBe(name);
      expect.soft(now.shows, `${state}: ${name} shows after ${key}`).toBe(true);
    }
    await shot(page, `newrecipe-${percent}-${width}-create`);
  }
});

/** The boxes in a sheet that have more to scroll to, each with the text it starts with. */
function scrollingBoxes(sheet: Element) {
  return [sheet, ...sheet.querySelectorAll("*")]
    .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1)
    .map((el) => el.textContent!.slice(0, 30));
}

for (const name of ["newrecipe", "whichday", "entrydrawer", "weighin"] as const) {
  test(`F-217 ${name} never has one scrolling box inside another`, async ({ page }) => {
    const { on, press, area } = OVERLAYS[name];
    await open(page, on as keyof typeof SCREENS);
    for (const target of press) await target(page).click();
    const sheet = area(page);
    await sheet.waitFor();
    for (const [width, height, percent] of [[667, 375, 200], [740, 360, 200], [740, 360, 100], [390, 844, 200], [390, 844, 100]]) {
      await page.setViewportSize({ width, height });
      await textSize(page, percent);
      await page.waitForTimeout(700);
      const boxes = await sheet.evaluate(scrollingBoxes);
      expect.soft(boxes.length, `${percent}% text at ${width} × ${height}: ${boxes.join(" / ")}`).toBeLessThanOrEqual(1);
    }
  });
}

/** Opens a food from My foods for editing, and waits until its sheet has slid in. */
async function editFood(page: Page, food: string) {
  await page.getByRole("button", { name: food }).click();
  const sheet = page.getByRole("dialog", { name: /^Edit / });
  await sheet.waitFor();
  await page.waitForTimeout(700);
  return sheet;
}

// Nothing here is ever saved, so the test data stays as it is.
for (const [food, name] of [["a counted food", "Corner cafe grilled"], ["a scanned food", "Northfield Crunchy"]]) {
  test(`F-213 the sheet for editing ${food} shows all it holds with large text on a phone on its side`, async ({ page }) => {
    test.slow();
    for (const [width, height, percent] of [[667, 375, 200], [740, 360, 200], [844, 390, 200], [844, 390, 150], [740, 360, 100]]) {
      const state = `${percent}% text at ${width} × ${height}`;
      await page.setViewportSize({ width, height });
      await open(page, "foods");
      await textSize(page, percent);
      const sheet = await editFood(page, name);
      await shot(page, `${name.split(" ")[0].toLowerCase()}-${percent}-${width}`);
      const { controls, missed } = await sheet.evaluate(neverInFull);
      expect.soft(controls, `${state}: controls`).toBeGreaterThan(8);
      expect.soft(missed, `${state}: never in full view`).toEqual([]);

      const hidden = new Set<string>();
      for (const key of ["Tab", "Shift+Tab"]) {
        for (let presses = 0; presses < controls + 2; presses++) {
          await page.keyboard.press(key);
          const now = await sheet.evaluate(focusInView);
          if (!now.shows) hidden.add(`${key}: ${now.name}`);
        }
      }
      expect.soft([...hidden], `${state}: focused but not in full view`).toEqual([]);
    }
  });
}

test("F-213 the sheet for editing a food keeps Save changes in view on an upright phone", async ({ page }) => {
  for (const [width, height, percent] of [[390, 844, 100], [390, 844, 200], [360, 640, 100]]) {
    const state = `${percent}% text at ${width} × ${height}`;
    await page.setViewportSize({ width, height });
    await open(page, "foods");
    await textSize(page, percent);
    const sheet = await editFood(page, "Corner cafe grilled");
    await shot(page, `upright-${percent}-${width}`);
    const save = sheet.getByRole("button", { name: "Save changes" });
    await expect.soft(save, `${state}: when the sheet opens`).toBeInViewport({ ratio: 1 });
    await sheet.getByLabel("Sodium (mg)").focus();
    await expect.soft(save, `${state}: at the last field`).toBeInViewport({ ratio: 1 });
    expect.soft((await sheet.evaluate(focusInView)).shows, `${state}: the last field shows`).toBe(true);
  }
});

for (const [food, name] of [["a counted food", "Corner cafe grilled"], ["a scanned food", "Northfield Crunchy"]]) {
  test(`F-219 the sheet for editing ${food} opens with its first field in view on a phone on its side`, async ({ page }) => {
    for (const [width, height] of [[667, 375], [740, 360], [844, 390], [932, 430]]) {
      const state = `${width} × ${height}`;
      await page.setViewportSize({ width, height });
      await open(page, "foods");
      const sheet = await editFood(page, name);
      await shot(page, `${name.split(" ")[0].toLowerCase()}-${width}`);
      const covered = await sheet.getByLabel("Name", { exact: true }).evaluate((field) => {
        const { left, right, top, bottom } = field.getBoundingClientRect();
        return [top + 2, bottom - 2].filter((y) => !field.contains(document.elementFromPoint((left + right) / 2, y))).length;
      });
      expect.soft(covered, `${state}: edges of the first field that are out of sight`).toBe(0);
      expect.soft((await sheet.evaluate(neverInFull)).missed, `${state}: never in full view`).toEqual([]);
    }
  });
}

/** The lines of a question that show in full where it is scrolled to now, and those that do not. */
function linesOfQuestion(dialog: Element) {
  const lines = { shown: [] as string[], hidden: [] as string[] };
  for (const part of dialog.querySelectorAll("[data-slot=alert-dialog-title], [data-slot=alert-dialog-description]")) {
    const range = document.createRange();
    range.selectNodeContents(part);
    const tops = [...new Set([...range.getClientRects()].map((box) => Math.round(box.top)))];
    tops.forEach((top, index) => {
      const box = [...range.getClientRects()].find((rect) => Math.round(rect.top) === top)!;
      const x = (box.left + box.right) / 2;
      const shows = [box.top + 2, box.bottom - 2].every((y) => part.contains(document.elementFromPoint(x, y)));
      lines[shows ? "shown" : "hidden"].push(`${part.tagName} line ${index + 1}`);
    });
  }
  return lines;
}

// The red button is never pressed, so the test data stays as it is.
for (const [name, screen, trigger] of [
  ["Delete food", "foods", "Delete food"],
  ["Delete recipe", "recipe", "Delete recipe"],
  ["Delete session", "workout", "Delete session"],
  ["Delete my account", "goals", "Delete my account"],
] as const) {
  test(`F-218 the question behind ${name} shows all it holds with large text on a small phone`, async ({ page }) => {
    test.slow();
    // A swipe can start on the red button. Should it ever count as a press, nothing may be sent.
    await page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort()));
    for (const [width, height, percent] of [[320, 568, 200], [360, 640, 200], [667, 375, 200], [740, 360, 200], [844, 390, 200], [390, 844, 100]]) {
      const state = `${percent}% text at ${width} × ${height}`;
      await page.setViewportSize({ width, height });
      await open(page, screen);
      await textSize(page, percent);
      if (screen === "foods") await editFood(page, "Corner cafe grilled");
      await page.getByRole("button", { name: trigger }).first().click();
      const dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      await page.waitForTimeout(400);
      await shot(page, `${screen}-${percent}-${width}`);

      const { shown, hidden } = await dialog.evaluate(linesOfQuestion);
      expect.soft(shown, `${state}: the question starts in view`).toContain("H2 line 1");
      const cancel = dialog.getByRole("button", { name: "Cancel" });
      await expect.soft(cancel, `${state}: where the focus starts`).toBeFocused();

      const unseen = new Set(hidden);
      const scrolled = () => dialog.evaluate((el) => el.scrollTop);
      for (let before = -1; before !== (await scrolled()); ) {
        before = await scrolled();
        await swipeUp(page, 60);
        for (const line of (await dialog.evaluate(linesOfQuestion)).shown) unseen.delete(line);
      }
      expect.soft([...unseen], `${state}: lines a finger never brings into view`).toEqual([]);
      await expect.soft(cancel, `${state}: at the end of a swipe`).toBeInViewport({ ratio: 1 });
      await shot(page, `${screen}-${percent}-${width}-end`);

      const { controls, missed } = await dialog.evaluate(neverInFull);
      expect.soft(controls, `${state}: controls`).toBe(2);
      expect.soft(missed, `${state}: never in full view`).toEqual([]);
      for (const key of ["Tab", "Tab", "Shift+Tab"]) {
        await page.keyboard.press(key);
        const now = await dialog.evaluate(focusInView);
        expect.soft(now.shows, `${state}: ${now.name} shows after ${key}`).toBe(true);
      }
    }
  });
}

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

/** Parts of an ingredient that cover each other, reach past the card or hide some of their own text. */
function faultsInIngredients(main: Element) {
  const rows = [...main.querySelectorAll("[data-slot=item]")].filter((row) => row.querySelector("input"));
  const faults = rows.flatMap((row) => {
    const card = row.closest("[data-slot=card]")!.getBoundingClientRect();
    const title = row.querySelector("[data-slot=item-title]")!;
    const parts = [
      { name: "name", el: title },
      { name: "figures", el: row.querySelector("[data-slot=item-description]")! },
      { name: "amount", el: row.querySelector("input")! },
      { name: "unit", el: row.querySelector("[data-slot=item-actions] > span")! },
      { name: "remove", el: row.querySelector("button")! },
    ].map((part) => ({ ...part, box: part.el.getBoundingClientRect() }));
    return parts.flatMap(({ name, el, box }, i) => {
      const where = `${title.textContent}: ${name}`;
      const cut = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
      return [
        ...(box.width > 0 && box.left >= card.left && box.right <= card.right ? [] : [`${where} is past the card's edge`]),
        ...(cut && el.clientWidth > 0 ? [`${where} is cut`] : []),
        ...parts
          .slice(i + 1)
          .filter(
            ({ box: other }) =>
              box.left < other.right - 1 && box.right > other.left + 1 && box.top < other.bottom - 1 && box.bottom > other.top + 1,
          )
          .map((other) => `${where} covers ${other.name}`),
      ];
    });
  });
  return { rows: rows.length, faults };
}

test("F-031 the ingredients of a recipe show their whole name beside their amount at 200% text", async ({ page }) => {
  await open(page, "recipe");
  const main = page.locator("main");
  const list = main.locator("[data-slot=card]").filter({ hasText: "Ingredients" });
  const check = async (kind: string) => {
    for (const percent of [100, 200]) {
      await textSize(page, percent);
      for (const width of [390, 360]) {
        const state = `${kind}, ${percent}% text at ${width} px`;
        await page.setViewportSize({ width, height: 844 });
        await page.waitForTimeout(300);
        const { rows, faults } = await main.evaluate(faultsInIngredients);
        expect.soft(rows, `ingredients, ${state}`).toBeGreaterThan(0);
        expect.soft(faults, state).toEqual([]);
        await shot(page, `recipe-${kind}-${percent}-${width}`, list);
      }
    }
  };

  await check("own-names");
  // The test data has only short names; shop foods often have one like this.
  await main.evaluate((el) => {
    for (const title of el.querySelectorAll("li [data-slot=item-title]")) {
      title.textContent = "Boneless skinless chicken thighs, trimmed";
    }
  });
  await check("long-names");
});

/** Headings and figures of the three macros that touch, leave their card or break over two lines. */
function faultsInMacros(main: Element) {
  const headings = ["Protein", "Carbs", "Fat"].map(
    (label) => [...main.querySelectorAll("[data-slot=card] div")].find((el) => el.textContent === label)!,
  );
  const card = headings[0].closest("[data-slot=card]")!.getBoundingClientRect();
  const texts = headings.flatMap((heading) =>
    [heading, heading.nextElementSibling!].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const box = range.getBoundingClientRect();
      return { name: el.textContent, box, broken: box.height > 2 * parseFloat(getComputedStyle(el).fontSize) };
    }),
  );
  const faults = texts.flatMap(({ name, box, broken }, i) => [
    ...(box.width > 0 && box.left >= card.left && box.right <= card.right ? [] : [`${name} is past the card's edge`]),
    ...(broken ? [`${name} breaks over two lines`] : []),
    ...texts
      .slice(i + 1)
      .filter(
        ({ box: other }) =>
          box.left < other.right && box.right > other.left && box.top < other.bottom - 1 && box.bottom > other.top + 1,
      )
      .map((other) => `${name} runs into ${other.name}`),
  ]);
  const tops = new Set(headings.map((el) => Math.round(el.getBoundingClientRect().top)));
  return { figures: texts.filter(({ name }) => /^\d+ \/ \d+ g$/.test(name!)).length, rows: tops.size, faults };
}

test("F-220 the three macros on Food stay apart at large text", async ({ page }) => {
  await open(page, "log");
  const main = page.locator("main");
  const check = async (kind: string) => {
    for (const percent of [100, 150, 200]) {
      await textSize(page, percent);
      for (const width of [412, 390, 360]) {
        const state = `${kind}, ${percent}% text at ${width} px`;
        await page.setViewportSize({ width, height: 844 });
        await page.waitForTimeout(300);
        const { figures, rows, faults } = await main.evaluate(faultsInMacros);
        expect.soft(figures, `figures with a goal, ${state}`).toBe(3);
        expect.soft(faults, state).toEqual([]);
        if (percent === 100) expect.soft(rows, `rows, ${state}`).toBe(1);
        await shot(page, `log-${kind}-${percent}-${width}`, main.getByText("Carbs", { exact: true }));
      }
    }
  };

  await check("own-figures");
  // Every figure at three digits, which the test data has not got.
  await main.evaluate((el) => {
    for (const label of ["Protein", "Carbs", "Fat"]) {
      const heading = [...el.querySelectorAll("[data-slot=card] div")].find((div) => div.textContent === label)!;
      const [value, ...rest] = heading.nextElementSibling!.childNodes;
      value.textContent = "208";
      rest.at(-1)!.textContent = " / 240 g";
    }
  });
  await check("long-figures");
});

/** Buttons and links that reach past the screen, hide some of their own text or touch the next one, and the rows they stand in. */
function faultsInButtons(area: Element) {
  const width = document.documentElement.clientWidth;
  const buttons = [...area.querySelectorAll("button, a[href]")].map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return {
      name: el.getAttribute("aria-label") ?? el.textContent!.trim(),
      box: el.getBoundingClientRect(),
      lines: [...range.getClientRects()].filter((line) => line.width > 0),
    };
  });
  const faults = buttons.flatMap(({ name, box, lines }, i) => [
    ...(box.left < 0 || box.right > width ? [`${name} is past the screen`] : []),
    ...(lines.some((l) => l.left < box.left - 1 || l.right > box.right + 1 || l.top < box.top - 1 || l.bottom > box.bottom + 1)
      ? [`${name} is wider or higher than its button`]
      : []),
    ...buttons
      .slice(i + 1)
      .filter(({ box: b }) => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)
      .map((other) => `${name} covers ${other.name}`),
  ]);
  const rows = new Set(buttons.map(({ box }) => Math.round(box.top + box.height / 2))).size;
  return { names: buttons.map(({ name }) => name), rows, faults };
}

for (const [day, date] of [
  ["today", "2026-12-22"],
  ["yesterday", "2026-12-21"],
  ["a day this year", "2026-12-16"],
  ["a day last year", "2025-12-17"],
]) {
  test(`F-074 the top of Food stays on screen at large text, on ${day}`, async ({ page }) => {
    await page.goto(`${SCREENS.log}?date=${date}`, { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    const past = date !== "2026-12-22";
    const header = page.locator("main > header");
    const tools = page.getByRole("navigation", { name: "Food tools" });
    for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 150], [390, 200], [360, 200], [320, 200], [1024, 100], [1024, 200], [1440, 200]]) {
      const state = `${percent}% text at ${width} px`;
      await page.setViewportSize({ width, height: 844 });
      await textSize(page, percent);
      await page.waitForTimeout(300);
      const top = await header.evaluate(faultsInButtons);
      const nav = await tools.evaluate(faultsInButtons);
      expect.soft(top.names.length, `${state}: buttons above the day`).toBe(past ? 4 : 3);
      expect.soft(nav.names, `${state}: tools`).toEqual(["My foods", "Recipes", "Trends"]);
      expect.soft(top.faults, `${state}: above the day`).toEqual([]);
      expect.soft(nav.faults, `${state}: tools`).toEqual([]);
      if (percent === 100 && width > 320) {
        expect.soft([top.rows, nav.rows], `${state}: rows`).toEqual([1, 1]);
      }
      await shot(page, `log-${day.replaceAll(" ", "-")}-${percent}-${width}`);
    }
  });
}

/**
 * Texts and controls of a screen that leave their card, are cut or cover each other. `air` is the part of the font size
 * that a line's box keeps empty above and below its letters, where a large figure may reach over a line and not touch it.
 */
function faultsInCards(main: Element, air = { above: 0, below: 0 }) {
  const parts: { name: string; el: Element; boxes: DOMRect[]; edge: DOMRect; em?: number }[] = [];
  /** The inside of a card's padding. */
  const edgeOf = (el: Element) => {
    const card = el.closest("[data-slot=card]") ?? main;
    const { left, top, width, height } = card.getBoundingClientRect();
    const { paddingLeft, paddingRight } = getComputedStyle(card);
    return new DOMRect(left + parseFloat(paddingLeft), top, width - parseFloat(paddingLeft) - parseFloat(paddingRight), height);
  };
  const texts = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    const el = node.parentElement!;
    if (!node.textContent!.trim() || el.closest(".sr-only, style")) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    // A button is the edge its own words have to stay in.
    const edge = el.closest("button, a[href]")?.getBoundingClientRect() ?? edgeOf(el);
    const em = parseFloat(getComputedStyle(el).fontSize);
    parts.push({ name: node.textContent!.trim(), el, boxes: [...range.getClientRects()], edge, em });
  }
  const buttons = [...main.querySelectorAll("button:not([role=switch]), a[href]")];
  for (const el of main.querySelectorAll("input:not([type=hidden], [aria-hidden=true]), [role=switch], [role=slider], button svg")) {
    // An icon of another theme, which is not drawn.
    if (el.getBoundingClientRect().width === 0) continue;
    // The icon and not its button, whose larger touch area may reach over a text.
    const name = el.id || el.closest("[aria-label]")?.getAttribute("aria-label") || `icon of ${el.closest("button")?.textContent}`;
    parts.push({ name, el, boxes: [el.getBoundingClientRect()], edge: edgeOf(el) });
  }
  const cut = [...main.querySelectorAll("input")].filter((el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth);
  const past = buttons.filter((el) => {
    const [box, card] = [el.getBoundingClientRect(), edgeOf(el)];
    return box.left < card.left - 1 || box.right > card.right + 1;
  });
  const faults = [
    ...cut.map((el) => `${el.id} is cut`),
    ...past.map((el) => `the button ${el.getAttribute("aria-label") ?? el.textContent} is past the card's edge`),
    ...parts.flatMap(({ name, el, boxes, edge, em = 0 }, i) => [
      ...(boxes.some((b) => b.left < edge.left - 1 || b.right > edge.right + 1 || b.top < edge.top - 1 || b.bottom > edge.bottom + 1)
        ? [`${name} is past its edge`]
        : []),
      ...parts
        .slice(i + 1)
        .filter((other) => !el.contains(other.el) && !other.el.contains(el))
        .filter((other) => {
          const [first, second] = [em, other.em ?? 0];
          return boxes.some((a) =>
            other.boxes.some(
              (b) =>
                a.left < b.right - 1 &&
                a.right > b.left + 1 &&
                a.top + air.above * first < b.bottom - air.below * second - 2 &&
                a.bottom - air.below * first > b.top + air.above * second + 2,
            ),
          );
        })
        .map((other) => `${name} covers ${other.name}`),
    ]),
  ];
  return { parts: parts.length, faults };
}

/** How many rows these stand in. */
const rowsOf = (all: Element[]) => new Set(all.map((el) => Math.round(el.getBoundingClientRect().top))).size;

// Save is never pressed, so the test data stays as it is.
for (const [name, goal, unit] of [
  ["losing in lb", "Lose", "lb"],
  ["gaining in kg", "Gain", "kg"],
]) {
  test(`F-075 Profile shows all its words, figures and buttons at large text, ${name}`, async ({ page }) => {
    await open(page, "goals");
    const main = page.locator("main");
    for (const choice of [goal, unit]) {
      const radio = main.getByRole("radio", { name: choice, exact: true });
      // Pressing the chosen one would switch it off.
      if ((await radio.getAttribute("aria-checked")) !== "true") await radio.click();
      await expect(radio).toBeChecked();
    }
    await expect(main.getByRole("slider")).toBeVisible();
    // Longer than the address of the test user, as many are.
    await main.locator("header p").evaluate((el) => (el.textContent = "someone.with.a.long.name@mail.example.com"));
    for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 150], [390, 200], [360, 200], [320, 200], [1024, 200]]) {
      const state = `${percent}% text at ${width} px`;
      await page.setViewportSize({ width, height: 844 });
      await textSize(page, percent);
      await page.waitForTimeout(300);
      expect.soft(await page.evaluate(() => innerWidth), `${state}: width of the page`).toBe(width);
      const { parts, faults } = await main.evaluate(faultsInCards);
      const macroRows = await main.locator("#protein_goal_g, #carb_goal_g, #fat_goal_g").evaluateAll(rowsOf);
      expect.soft(parts, `${state}: texts and controls`).toBeGreaterThan(30);
      expect.soft(faults, state).toEqual([]);
      if (percent === 100) expect.soft(macroRows, `${state}: rows of macro fields`).toBe(1);
      const at = `goals-${goal.toLowerCase()}-${percent}-${width}`;
      await page.evaluate(() => scrollTo(0, 0));
      await shot(page, `${at}-top`);
      await shot(page, `${at}-macros`, main.locator("#carb_goal_g"));
      await shot(page, `${at}-end`, main.getByRole("button", { name: "Delete my account" }));
    }
  });
}

/** Scrolls a popover and names the lines of its text that never show in full on screen. */
function linesOfPopover(popover: Element) {
  const range = document.createRange();
  // The inside of the paragraph, because the paragraph itself would count as one tall line.
  range.selectNodeContents(popover.querySelector("p")!);
  const linesNow = () => [...range.getClientRects()].filter((line) => line.width > 1);
  const shows = ({ left, right, top, bottom }: DOMRect) => {
    const y = (top + bottom) / 2;
    const seen = [[left + 1, y], [right - 1, y], [left + 1, top + 4], [left + 1, bottom - 4]];
    return seen.every(([px, py]) => popover.contains(document.elementFromPoint(px, py)));
  };
  const missed = new Set(linesNow().keys());
  let most = 0;
  for (let at = 0; at <= popover.scrollHeight - popover.clientHeight + 8; at += 8) {
    popover.scrollTop = at;
    const now = linesNow().map(shows);
    now.forEach((shown, line) => shown && missed.delete(line));
    most = Math.max(most, now.filter(Boolean).length);
  }
  popover.scrollTop = 0;
  const { left, right, top, bottom } = popover.getBoundingClientRect();
  return {
    lines: linesNow().length,
    missed: [...missed],
    most,
    // Clear of the edge too, or its rounded corners and outline are lost there.
    onScreen: left >= 4 && top >= 4 && right <= document.documentElement.clientWidth - 4 && bottom <= innerHeight - 4,
    scrolls: popover.scrollHeight > popover.clientHeight + 1,
  };
}

for (const percent of [100, 150, 200]) {
  test(`F-079 the info popovers on Profile stay on screen with all their text in reach at ${percent}% text`, async ({ page }) => {
    await open(page, "goals");
    const marks = page.locator("main button:has(svg.lucide-info)");
    await expect(marks).toHaveCount(3);
    const popover: Locator = OVERLAYS.goalshint.area(page);
    for (const [width, height] of [[390, 844], [360, 640], [320, 568], [844, 390], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await textSize(page, percent);
      for (const [index, mark] of (await marks.all()).entries()) {
        const state = `${percent}% text at ${width} × ${height}, mark ${index + 1}`;
        await mark.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await mark.click();
        await popover.waitFor();
        // The popover grows as it opens.
        await page.waitForTimeout(300);
        await shot(page, `hint-${percent}-${width}-${index + 1}`);
        const { lines, missed, most, onScreen, scrolls } = await popover.evaluate(linesOfPopover);
        expect.soft(onScreen, `${state}: on screen`).toBe(true);
        expect.soft(missed, `${state}: lines out of reach`).toEqual([]);
        expect.soft(most, `${state}: whole lines at once`).toBeGreaterThanOrEqual(Math.min(lines, 3));
        expect.soft(await page.evaluate(() => innerWidth), `${state}: width of the page`).toBe(width);
        if (scrolls) {
          await page.keyboard.press("End");
          const left = () => popover.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
          await expect.soft.poll(left, `${state}: what the End key leaves below`).toBeLessThan(2);
        }
        await page.keyboard.press("Escape");
        await popover.waitFor({ state: "hidden" });
      }
    }
  });
}

for (const [screen, title, others] of [
  ["workout", "Yesterday", ["Today's session", "Wed, Dec 24, 2025"]],
  // One name with many words and one with a word too long for a line.
  ["exercise", "Barbell bench press", ["Single-arm chest-supported dumbbell row with a pause", "Schrägbankkurzhanteldrücken"]],
] as const) {
  test(`F-080 the top of ${screen} shows its whole title at large text`, async ({ page }) => {
    await open(page, screen);
    const header = page.locator("main header");
    const text = await header.getByText(title, { exact: true }).elementHandle();
    for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 150], [390, 200], [360, 200], [320, 200], [1024, 200]]) {
      await page.setViewportSize({ width, height: 844 });
      await textSize(page, percent);
      for (const [n, words] of [title, ...others].entries()) {
        const state = `${words}, ${percent}% text at ${width} px`;
        await text!.evaluate((el, name) => (el.textContent = name), words);
        await page.waitForTimeout(100);
        const { parts, faults } = await header.evaluate(faultsInCards);
        const cut = await header.locator("*:not(svg, svg *)").evaluateAll((all) =>
          all.filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== "visible").map((el) => el.textContent),
        );
        expect.soft(await page.evaluate(() => innerWidth), `${state}: width of the page`).toBe(width);
        expect.soft(parts, `${state}: texts and icons`).toBeGreaterThanOrEqual(3);
        expect.soft(cut, `${state}: cut`).toEqual([]);
        expect.soft(faults, state).toEqual([]);
        // One line of buttons and the space around it, as long as the title has the room.
        if (percent === 100 && n === 0) expect.soft((await header.boundingBox())!.height, `${state}: height`).toBe(52);
        await shot(page, `${screen}-${percent}-${width}-${n}`);
      }
    }
  });
}

test("F-076 Progress shows all its words, figures and buttons at large text", async ({ page }) => {
  test.slow();
  const main = page.locator("main");
  const windows = main.getByRole("radiogroup", { name: "Chart window" }).getByRole("radio");
  for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 150], [390, 200], [360, 200], [320, 200], [1024, 200]]) {
    const state = `${percent}% text at ${width} px`;
    await page.setViewportSize({ width, height: 844 });
    // Before the charts are drawn, because they measure the width of a label only once.
    await page.addInitScript((size) => {
      document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${size}%`));
    }, percent);
    await open(page, "progress");
    await expect(main.locator(".recharts-surface")).toHaveCount(2);
    // As on a day that has a weigh-in, which the test data has not got.
    await main.getByRole("button", { name: "Weigh in" }).evaluate((el) => (el.lastChild!.textContent = "Weighed in · 160.9 lb"));
    await page.waitForTimeout(300);
    expect.soft(await page.evaluate(() => innerWidth), `${state}: width of the page`).toBe(width);
    expect.soft(await windows.count(), `${state}: range buttons`).toBeGreaterThan(3);
    expect.soft(await main.locator("[data-slot=calendar] th").count(), `${state}: weekdays`).toBe(7);
    const { parts, faults } = await main.evaluate(faultsInCards, { above: 0.25, below: 0.1 });
    expect.soft(parts, `${state}: texts and controls`).toBeGreaterThan(80);
    expect.soft(faults, state).toEqual([]);
    await page.evaluate(() => scrollTo(0, 0));
    await shot(page, `progress-${percent}-${width}-top`);
    await shot(page, `progress-${percent}-${width}-ranges`, windows.last());
    await shot(page, `progress-${percent}-${width}-lifts`, main.getByRole("heading", { name: "Pinned lifts" }));
    await shot(page, `progress-${percent}-${width}-calendar`, main.locator("[data-slot=calendar]"));
  }
});

/** The boxes in a sheet that hold something wider than themselves. */
function overfullBoxes(sheet: Element) {
  return [sheet, ...sheet.querySelectorAll("div, dl, form, header")]
    // Not the handle, whose touch area is wider than what is drawn.
    .filter((el) => !el.matches(".sr-only, [data-vaul-handle]") && el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1)
    .map((el) => `${el.getAttribute("data-slot") ?? el.tagName} "${el.textContent!.slice(0, 30)}" holds something wider than itself`);
}

/** Opens one step after another in the sheets that find a food. Nothing is ever saved, so the test data stays as it is. */
const FOOD_STEPS: { step: string; overlay?: "addsheet" | "addingredient"; go: (sheet: Locator, page: Page) => Promise<unknown> }[] = [
  { step: "recent", go: (sheet) => sheet.getByRole("listitem").first().waitFor() },
  {
    step: "search",
    go: async (sheet) => {
      await sheet.getByPlaceholder("Search for a food").fill("Northfield");
      await sheet.getByRole("button", { name: "Search Open Food Facts" }).waitFor();
    },
  },
  {
    step: "amount",
    go: async (sheet) => {
      await sheet.getByPlaceholder("Search for a food").fill("Northfield");
      await sheet.getByRole("listitem").getByRole("button").first().click();
      // In grams, because those buttons have the longest words.
      await sheet.getByRole("radio", { name: "g", exact: true }).click();
    },
  },
  {
    step: "ingredient",
    overlay: "addingredient",
    go: async (sheet) => {
      await sheet.getByPlaceholder("Search for a food").fill("Northfield");
      await sheet.getByRole("listitem").getByRole("button").first().click();
      await sheet.getByRole("button", { name: "Add ingredient", exact: true }).waitFor();
    },
  },
  {
    step: "scan",
    // The test's browser has no camera, so the field for the number shows.
    go: (sheet) => sheet.getByRole("button", { name: "Scan" }).click().then(() => sheet.getByLabel("Barcode number").fill("012345678905")),
  },
  { step: "label", go: (sheet) => sheet.getByRole("button", { name: "Label", exact: true }).click() },
  {
    step: "label-read",
    go: async (sheet, page) => {
      await answerLabel(page);
      await sheet.getByRole("button", { name: "Label", exact: true }).click();
      await upload(page, sheet, "tap");
      await sheet.getByRole("button", { name: "Vitamins and minerals" }).click();
    },
  },
  { step: "describe", go: (sheet) => sheet.getByRole("button", { name: "Describe" }).click() },
  {
    step: "described",
    go: async (sheet, page) => {
      const macros = { protein_g: 20, fat_g: 10, carb_g: 30, fiber_g: 2, sodium_mg: 300 };
      const components = [{ item: "Rice", grams: 180, kcal: 230, ...macros }];
      // Made up, because a real estimate costs money.
      await page.route("**/api/estimate", (route) =>
        route.fulfill({ json: { status: "ok", estimate: { title: "Rice", assumptions: "", components, kcal: 230, ...macros } } }),
      );
      await sheet.getByRole("button", { name: "Describe" }).click();
      await upload(page, sheet, "tap");
      await sheet.getByRole("button", { name: "Remove" }).waitFor();
      await sheet.getByRole("button", { name: "Estimate", exact: true }).click();
      await sheet.getByRole("button", { name: "Estimate again" }).waitFor();
    },
  },
];

for (const { step, overlay = "addsheet", go } of FOOD_STEPS) {
  test(`F-077 the sheet that finds a food shows all its words and buttons at large text, ${step}`, async ({ page }) => {
    test.slow();
    const { on, press, area } = OVERLAYS[overlay];
    // A past day, because the title of the sheet names it.
    await page.goto(SCREENS[on as keyof typeof SCREENS] + (on === "log" ? "?date=2026-12-16" : ""), { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    await page.addStyleTag({ content: "*{transition:none!important}" });
    for (const target of press) await target(page).click();
    const sheet: Locator = area(page);
    await sheet.waitFor();
    await go(sheet, page);
    // A field takes the focus a moment later, and with one in use the sheet keeps clear of a keyboard.
    await page.waitForTimeout(700);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    const all: string[] = [];
    for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 130], [390, 150], [390, 200], [360, 200], [320, 200]]) {
      const state = `${percent}% text at ${width} px`;
      await textSize(page, percent);
      // So tall that nothing scrolls, or a line under the buttons at the end would count as covered.
      await page.setViewportSize({ width, height: 5000 });
      await page.waitForTimeout(500);
      expect.soft(await page.evaluate(() => innerWidth), `${state}: width of the page`).toBe(width);
      const { parts, faults } = await sheet.evaluate(faultsInCards, { above: 0.1, below: 0.1 });
      expect.soft(parts, `${state}: texts and controls`).toBeGreaterThan(5);
      // Free text slides along in its field at any text size.
      const wrong = faults.filter((fault) => !/^(entry_name|entry_description|label_name) is cut$/.test(fault));
      all.push(...[...wrong, ...(await sheet.evaluate(overfullBoxes))].map((fault) => `${state}: ${fault}`));
      await page.setViewportSize({ width, height: 844 });
      await shot(page, `${step}-${percent}-${width}`);
    }
    expect(all).toEqual([]);
  });
}

// Nothing is ever saved, so the test data stays as it is.
for (const { state: kind, date, food, buttons, change = false } of [
  { state: "a scanned food", date: "2026-12-19", food: "Northfield Crunchy", buttons: ["Edit amount", "Delete"] },
  { state: "an estimate", date: "2026-12-18", food: "Restaurant ramen", buttons: ["Edit amount", "Save as food", "Delete"] },
  { state: "a refused amount", date: "2026-12-20", food: "Plain Greek yogurt", buttons: ["Save", "Delete"], change: true },
]) {
  test(`F-078 the sheet of a logged food shows all its words, figures and buttons at large text, ${kind}`, async ({ page }) => {
    await page.goto(`${SCREENS.log}?date=${date}`, { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    await page.addStyleTag({ content: "*{transition:none!important}" });
    await page.locator("main li").getByRole("button", { name: food }).first().click();
    const sheet = OVERLAYS.entrydrawer.area(page);
    await sheet.waitFor();
    // The sheet slides in.
    await page.waitForTimeout(700);
    if (change) {
      await sheet.getByRole("button", { name: "Edit amount" }).click();
      const amount = sheet.getByLabel(/^Amount in/);
      await amount.fill("");
      await amount.blur();
      await expect(sheet.getByRole("alert")).toHaveText("Enter an amount");
    }
    const all: string[] = [];
    for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 130], [390, 150], [390, 200], [360, 200], [320, 200], [1024, 200]]) {
      const state = `${percent}% text at ${width} px`;
      await textSize(page, percent);
      // So tall that nothing scrolls, or a line under the buttons at the end would count as covered.
      await page.setViewportSize({ width, height: 5000 });
      await page.waitForTimeout(500);
      expect.soft(await page.evaluate(() => innerWidth), `${state}: width of the page`).toBe(width);
      const { parts, faults } = await sheet.evaluate(faultsInCards, { above: 0.1, below: 0.1 });
      expect.soft(parts, `${state}: texts and controls`).toBeGreaterThan(18);
      all.push(...[...faults, ...(await sheet.evaluate(overfullBoxes))].map((fault) => `${state}: ${fault}`));
      if (percent === 100) {
        expect.soft(await sheet.getByRole("radio").evaluateAll(rowsOf), `${state}: rows of meals`).toBe(1);
        expect.soft(await sheet.locator("dl > div").evaluateAll(rowsOf), `${state}: rows of figures`).toBe(2);
      }
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(300);
      await shot(page, `${food.split(" ")[0].toLowerCase()}-${percent}-${width}`);
      for (const name of buttons) {
        const button = sheet.getByRole("button", { name, exact: true });
        await expect.soft(button, `${state}: ${name} without scrolling`).toBeInViewport({ ratio: 1 });
      }
    }
    expect(all).toEqual([]);
  });
}

test("F-078 the sheet of an estimate keeps the focused control clear of its buttons on an upright phone", async ({ page }) => {
  test.slow();
  await page.goto(`${SCREENS.log}?date=2026-12-18`, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.addStyleTag({ content: "*{transition:none!important}" });
  await page.locator("main li").getByRole("button", { name: "Restaurant ramen" }).click();
  const sheet = OVERLAYS.entrydrawer.area(page);
  for (const [width, height, percent] of [[390, 844, 200], [360, 740, 200], [360, 640, 200], [320, 568, 200], [360, 640, 150], [390, 844, 100]]) {
    const state = `${percent}% text at ${width} × ${height}`;
    await page.setViewportSize({ width, height });
    await textSize(page, percent);
    // The sheet takes its new size.
    await page.waitForTimeout(700);
    const { controls, missed } = await sheet.evaluate(neverInFull);
    expect.soft(controls, `${state}: controls`).toBe(8);
    expect.soft(missed, `${state}: never in full view`).toEqual([]);
    const hidden = new Set<string>();
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let presses = 0; presses < 12; presses++) {
        await page.keyboard.press(key);
        const now = await sheet.evaluate(focusInView);
        if (!now.shows) hidden.add(`${key}: ${now.name}`);
      }
    }
    await sheet.getByLabel("Day").focus();
    await shot(page, `estimate-day-${percent}-${width}-${height}`);
    expect.soft([...hidden], `${state}: focused but not in full view`).toEqual([]);
  }
});

/** Totals that run into each other or leave the card, and a title that hides part of the name. */
function faultsInSummary(main: Element) {
  const title = main.querySelector("h1")!;
  const words = ["Calories", "Protein", "Carbs", "Fat"].flatMap((label) => {
    const under = [...main.querySelectorAll("div")].find((el) => el.textContent === label)!;
    return [under.previousElementSibling!, under].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return { name: el.textContent, box: range.getBoundingClientRect(), lines: range.getClientRects().length };
    });
  });
  const card = [...main.querySelectorAll("[data-slot=card]")]
    .find((el) => el.textContent!.includes("Per serving"))!
    .getBoundingClientRect();
  const covers = (a: DOMRect, b: DOMRect) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  return [
    ...(title.scrollWidth > title.clientWidth + 1 || title.getBoundingClientRect().right > innerWidth ? ["the title is cut"] : []),
    ...words.flatMap(({ name, box, lines }, i) => [
      ...(box.left < card.left || box.right > card.right ? [`${name} is past the card's edge`] : []),
      ...(lines > 1 ? [`${name} breaks over two lines`] : []),
      ...words
        .slice(i + 1)
        .filter((other) => covers(box, other.box))
        .map((other) => `${name} runs into ${other.name}`),
    ]),
  ];
}

test("F-031 a recipe shows its whole title and its totals stay apart at 200% text", async ({ page }) => {
  await open(page, "recipe");
  const main = page.locator("main");
  for (const percent of [100, 200]) {
    await textSize(page, percent);
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(300);
      expect.soft(await main.evaluate(faultsInSummary), `${percent}% text at ${width} px`).toEqual([]);
      await page.evaluate(() => scrollTo(0, 0));
      await shot(page, `recipe-top-${percent}-${width}`);
      await shot(page, `recipe-totals-${percent}-${width}`, main.getByText("Per serving"));
    }
  }
});

test("F-031 the servings and cooked weight of a recipe fit their fields at 200% text", async ({ page }) => {
  await open(page, "recipe");
  const servings = page.getByLabel("Servings", { exact: true });
  const cooked = page.getByLabel("Cooked weight (g)", { exact: true });
  await expect(cooked, "a weight of four digits").toHaveValue(/^\d{4}$/);
  for (const percent of [100, 200]) {
    await textSize(page, percent);
    for (const width of [390, 360]) {
      const state = `${percent}% text at ${width} px`;
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(300);
      for (const [name, field] of [["servings", servings], ["cooked weight", cooked]] as const) {
        const hidden = await field.evaluate((el) => el.scrollWidth - el.clientWidth);
        expect.soft(hidden, `px of the ${name} out of sight, ${state}`).toBeLessThanOrEqual(0);
      }
      await shot(page, `recipe-fields-${percent}-${width}`, cooked);
    }
  }
});

/** The small text of each row, and which of it is cut off. */
function smallText(area: Element) {
  const texts = [...area.querySelectorAll<HTMLElement>("[data-slot=item-description]")].filter((el) => el.clientWidth > 0);
  return {
    all: texts.length,
    cut: texts
      .filter((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.textContent),
  };
}

// Not Train, whose rows only hint at what a session held; the session itself has the rest.
for (const screen of ["exercise", "trends", "log", "foods", "recipes", "recipe"] as const) {
  test(`F-210 rows on ${screen} show all their small text at 200% text`, async ({ page }) => {
    await open(page, screen);
    const main = page.locator("main");
    for (const percent of [100, 200]) {
      await textSize(page, percent);
      for (const width of [390, 360]) {
        await page.setViewportSize({ width, height: 844 });
        await page.waitForTimeout(300);
        const { all, cut } = await main.evaluate(smallText);
        expect.soft(all, `${percent}% text at ${width} px: rows`).toBeGreaterThan(0);
        expect.soft(cut, `${percent}% text at ${width} px: cut`).toEqual([]);
        await shot(page, `${screen}-${percent}-${width}`, main.locator("[data-slot=item-description]").first());
      }
    }
  });
}

// The search finds a food with the longest source badge, which the list of recent foods has not got.
for (const [name, state, search] of [
  ["addsheet", "at first", ""],
  ["addsheet", "after a search", "Northfield"],
  ["exercisepicker", "at first", ""],
]) {
  test(`F-210 rows in ${name} ${state} show all their small text at 200% text`, async ({ page }) => {
    const { on, press, area } = OVERLAYS[name as keyof typeof OVERLAYS];
    await open(page, on as keyof typeof SCREENS);
    for (const target of press) await target(page).click();
    const sheet = area(page);
    await sheet.waitFor();
    if (search) {
      await sheet.getByPlaceholder("Search for a food").fill(search);
      await sheet.getByText("Open Food Facts", { exact: true }).first().waitFor();
    }
    for (const percent of [100, 200]) {
      await textSize(page, percent);
      for (const width of [390, 360]) {
        await page.setViewportSize({ width, height: 844 });
        await page.waitForTimeout(600);
        const { all, cut } = await sheet.evaluate(smallText);
        expect.soft(all, `${percent}% text at ${width} px: rows`).toBeGreaterThan(0);
        expect.soft(cut, `${percent}% text at ${width} px: cut`).toEqual([]);
        await shot(page, `${name}${search && "-search"}-${percent}-${width}`);
      }
    }
  });
}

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

/** Buttons of the form that do not show in full once scrolled to, and boxes that can slide sideways. */
function faultsInForm(form: Element) {
  const name = (el: Element) => el.getAttribute("aria-label") ?? el.textContent!.trim();
  const buttons = [...form.querySelectorAll("button")];
  const boxes = [form, ...form.querySelectorAll("*:not(input, .sr-only)")];
  for (let box = form.parentElement!; !box.matches("main"); box = box.parentElement!) boxes.push(box);
  const cut = buttons.filter((button) => {
    button.scrollIntoView({ block: "center", inline: "nearest" });
    // A form pushed aside to show the button hides its other half.
    for (const el of boxes) el.scrollLeft = 0;
    const box = button.getBoundingClientRect();
    const [x0, y0] = [box.left + box.width / 2, box.top + box.height / 2];
    // The middle of each edge, because the corners are round and grow with the text.
    return ![
      [box.left + 2, y0],
      [box.right - 2, y0],
      [x0, box.top + 2],
      [x0, box.bottom - 2],
    ].every(([x, y]) => button.contains(document.elementFromPoint(x, y)));
  });
  const slides = boxes.filter(
    (el) => el.clientWidth > 0 && getComputedStyle(el).overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1,
  );
  return {
    buttons: buttons.length,
    cut: cut.map(name),
    slides: slides.map((el) => `${el.getAttribute("data-slot")} by ${el.scrollWidth - el.clientWidth} px`),
  };
}

for (const { opener, buttons } of [
  { opener: "Add set", buttons: 3 },
  { opener: "Edit set 2", buttons: 4 },
]) {
  test(`F-216 the form behind ${opener} shows all its buttons in full at large text`, async ({ page }) => {
    await open(page, "workout");
    await page.getByRole("button", { name: opener }).first().click();
    const form = page.locator("main form");
    await form.waitFor();
    for (const [percent, width] of [[100, 390], [100, 360], [150, 390], [150, 360], [200, 412], [200, 390], [200, 360]]) {
      const at = `${percent}% text at ${width} px`;
      await textSize(page, percent);
      await page.setViewportSize({ width, height: 844 });
      const seen = await form.evaluate(faultsInForm);
      // Taller for the picture only, so that the navigation does not cover the form.
      await page.setViewportSize({ width, height: 1600 });
      await shot(page, `${opener.toLowerCase().replaceAll(" ", "-")}-${percent}-${width}`, form);
      expect.soft(seen.buttons, `${at}: buttons`).toBe(buttons);
      expect.soft(seen.cut, `${at}: buttons that do not show in full`).toEqual([]);
      expect.soft(seen.slides, `${at}: boxes that slide sideways`).toEqual([]);
    }
  });
}

/** Parts of an estimated item that cover each other, reach past their row or hide some of their own text. */
function faultsInEstimate(sheet: Element) {
  const list = sheet.querySelector("input[aria-label^='Grams of']")!.closest("[data-slot=item-group]")!;
  const rows = [...list.querySelectorAll("[data-slot=item]")];
  const faults = rows.flatMap((row) => {
    const edge = row.getBoundingClientRect();
    const title = row.querySelector("[data-slot=item-title]")!;
    const parts = [
      { name: "name", el: title },
      { name: "calories", el: row.querySelector("[data-slot=item-description]")! },
      { name: "weight", el: row.querySelector("[data-slot=item-actions] > *")! },
    ].map(({ name, el }) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      // The text itself, because it can run on past the box it is in.
      const box = el.querySelector("input") ? el.getBoundingClientRect() : range.getBoundingClientRect();
      const cut = [el, ...el.querySelectorAll("input")].some(
        (part) => part.scrollWidth > part.clientWidth + 1 || part.scrollHeight > part.clientHeight + 1,
      );
      return { name, box, cut };
    });
    return parts.flatMap(({ name, box, cut }, i) => {
      const where = `${title.textContent}: ${name}`;
      return [
        ...(box.width > 0 && box.left >= edge.left && box.right <= edge.right ? [] : [`${where} is past the edge of its row`]),
        ...(cut ? [`${where} is cut`] : []),
        ...parts
          .slice(i + 1)
          .filter(
            ({ box: other }) =>
              box.left < other.right - 1 && box.right > other.left + 1 && box.top < other.bottom - 1 && box.bottom > other.top + 1,
          )
          .map((other) => `${where} covers ${other.name}`),
      ];
    });
  });
  return { rows: rows.length, faults };
}

test("F-223 the items of an estimate show their whole name beside their weight", async ({ page }) => {
  const macros = { protein_g: 20, fat_g: 10, carb_g: 30, fiber_g: 2, sodium_mg: 300 };
  const components = [
    { item: "Rice", grams: 180, kcal: 230, ...macros },
    { item: "Pan-fried chicken with sauce", grams: 1250, kcal: 640, ...macros },
    { item: "Boneless skinless chicken thighs, trimmed and braised", grams: 150, kcal: 310, ...macros },
    { item: "Hard-boiled eggs with mayonnaise", grams: null, kcal: 160, ...macros },
  ];
  // Made up, because a real estimate costs money.
  await page.route("**/api/estimate", (route) =>
    route.fulfill({
      json: { status: "ok", estimate: { title: "Chicken and rice", assumptions: "", components, kcal: 1340, ...macros } },
    }),
  );
  await open(page, "log");
  for (const target of OVERLAYS.addsheet.press) await target(page).click();
  const sheet = OVERLAYS.addsheet.area(page);
  await sheet.getByRole("button", { name: "Describe" }).click();
  await sheet.getByLabel("Description").fill("Chicken, rice and eggs");
  await sheet.getByRole("button", { name: "Estimate", exact: true }).click();
  await sheet.getByLabel("Grams of Rice").waitFor();

  for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 130], [390, 200], [360, 200], [320, 200]]) {
    const state = `${percent}% text at ${width} px`;
    await page.setViewportSize({ width, height: 844 });
    await textSize(page, percent);
    await page.waitForTimeout(300);
    const { rows, faults } = await sheet.evaluate(faultsInEstimate);
    expect.soft(rows, `items, ${state}`).toBe(components.length);
    expect.soft(faults, state).toEqual([]);
    await shot(page, `describe-${percent}-${width}`, sheet.getByLabel("Grams of Pan-fried chicken with sauce"));
  }
});

/** Whether a button is past the screen or its text past the button, and how far the step around it slides sideways. */
function faultsInDisclosure(button: Element) {
  const box = button.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(button);
  const lines = [...range.getClientRects()].filter(({ width }) => width > 0);
  let step = button.parentElement!;
  while (getComputedStyle(step).overflowY === "visible") step = step.parentElement!;
  return {
    offScreen: box.left < 0 || box.right > document.documentElement.clientWidth,
    cut: lines.some(
      (line) =>
        line.left < box.left - 1 || line.right > box.right + 1 || line.top < box.top - 1 || line.bottom > box.bottom + 1,
    ),
    slides: step.scrollWidth - step.clientWidth,
  };
}

test.describe("without the zoom of a phone", () => {
  // It zooms out when the page behind the sheet is too wide, which would give the sheet more room.
  test.use({ isMobile: false });

  // Save food is never pressed, so the test data stays as it is.
  test("F-226 Vitamins and minerals shows in full after a label has been read", async ({ page }) => {
    await answerLabel(page);
    await open(page, "log");
    for (const target of OVERLAYS.addsheet.press) await target(page).click();
    const sheet = OVERLAYS.addsheet.area(page);
    await sheet.getByRole("button", { name: "Label", exact: true }).click();
    await upload(page, sheet, "tap");
    const more = sheet.getByRole("button", { name: "Vitamins and minerals" });
    await more.waitFor();

    for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 200], [360, 200], [320, 200]]) {
      const state = `${percent}% text at ${width} px`;
      await page.setViewportSize({ width, height: 844 });
      await textSize(page, percent);
      await page.waitForTimeout(600);
      await more.scrollIntoViewIfNeeded();
      await shot(page, `label-${percent}-${width}`, more);
      expect.soft(await more.evaluate(faultsInDisclosure), state).toEqual({ offScreen: false, cut: false, slides: 0 });
      await expect.soft(more, `${state}: the whole button`).toBeInViewport({ ratio: 1 });
      if (percent === 100) expect.soft((await more.boundingBox())!.height, `${state}: height`).toBe(28);
    }
  });
});
