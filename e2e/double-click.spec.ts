import { test, expect, type Locator, type Page } from "./test";
import { MESSAGES, OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

const HEIGHT = { 390: 844, 768: 900, 1440: 900 } as const;
type Width = keyof typeof HEIGHT;
const WIDTHS: Width[] = [390, 768, 1440];

/** Every request that would save something, none of which gets through. */
async function saves(page: Page) {
  const sent: string[] = [];
  await page.route("**/*", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent.push(route.request().postData() ?? "");
    return route.abort();
  });
  return sent;
}

async function openOverlay(page: Page, name: "addsheet" | "addingredient" | "entrydrawer", width: Width) {
  const { on, press, area } = OVERLAYS[name];
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  const sent = await saves(page);
  for (const target of press) await target(page).click();
  const sheet = area(page);
  await sheet.waitFor();
  // The sheet slides in, and its search takes the focus a moment later.
  await page.waitForTimeout(900);
  return { sheet, sent };
}

async function middleOf(target: Locator) {
  const { x, y, width, height } = (await target.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
}

async function pressTwice(page: Page, { x, y }: { x: number; y: number }, pause: number) {
  await page.mouse.click(x, y);
  await page.waitForTimeout(pause);
  await page.mouse.click(x, y);
  await page.waitForTimeout(700);
}

for (const name of ["addsheet", "addingredient"] as const) {
  for (const width of WIDTHS) {
    test(`F-245 a double click on a food of ${name} only opens its amount at ${width} px`, async ({ page }) => {
      const { sheet, sent } = await openOverlay(page, name, width);
      const foods = sheet.getByRole("listitem");
      const amount = sheet.locator("#qty, #ingredient_qty");
      const back = sheet.getByRole("button", { name: "Back" });
      if (name === "addingredient") {
        await sheet.getByPlaceholder("Search for a food").fill("e");
        await expect(foods.nth(4)).toBeVisible();
        await page.waitForTimeout(600);
      }
      // On a phone the first five land beside every button of the next step.
      const tried = name === "addsheet" && width === 390 ? 8 : 5;
      for (let index = 0; index < tried; index++) {
        const food = foods.nth(index).getByRole("button").first();
        await food.scrollIntoViewIfNeeded();
        await food.click();
        await page.waitForTimeout(700);
        const offered = await amount.inputValue();
        await back.click();
        await page.waitForTimeout(700);

        await food.scrollIntoViewIfNeeded();
        await pressTwice(page, await middleOf(food), 150);
        if (index === 0) await shot(page, `${name}-${width}`);
        await expect.soft(amount, `food ${index + 1}: the amount`).toHaveValue(offered, { timeout: 1000 });
        expect.soft(sent.length, `food ${index + 1}: requests sent`).toBe(0);
        sent.length = 0;
        await back.click();
        await page.waitForTimeout(700);
      }
    });
  }
}

for (const width of WIDTHS) {
  for (const pause of [60, 150, 300]) {
    test(`F-245 a double click on Edit amount saves nothing at ${width} px, ${pause} ms apart`, async ({ page }) => {
      const { sheet, sent } = await openOverlay(page, "entrydrawer", width);
      await pressTwice(page, await middleOf(sheet.getByRole("button", { name: "Edit amount" })), pause);
      await shot(page, `edit-amount-${width}-${pause}`);
      expect.soft(sent.length, "requests sent").toBe(0);
      await expect(sheet.getByLabel(/^Amount in/), "ready to type in").toBeFocused({ timeout: 1000 });
    });
  }
}

test("F-245 Save works right after a double click on Edit amount", async ({ page }) => {
  const { sheet, sent } = await openOverlay(page, "entrydrawer", 390);
  await pressTwice(page, await middleOf(sheet.getByRole("button", { name: "Edit amount" })), 150);
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => sent.length, "sent").toBe(1);
});

test("F-245 Save works at once when an amount was typed after Edit amount", async ({ page }) => {
  const { sheet, sent } = await openOverlay(page, "entrydrawer", 390);
  const { x, y } = await middleOf(sheet.getByRole("button", { name: "Edit amount" }));
  await page.mouse.click(x, y);
  await sheet.getByLabel(/^Amount in/).fill("3");
  await page.mouse.click(x, y);
  await expect.poll(() => sent.length, "sent").toBe(1);
});

test("F-245 a double click on Weigh in does not answer the question about an unlikely weight", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/progress?month=2026-05", { waitUntil: "networkidle" });
  const sent = await saves(page);
  await page.getByRole("button", { name: /May 10th, 2026/ }).click();
  await page.waitForTimeout(900);
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Weight in pounds").fill("150");
  await pressTwice(page, await middleOf(sheet.getByRole("button", { name: "Weigh in", exact: true })), 150);
  await shot(page, "unlikely-weight");
  expect.soft(sent.length, "requests sent").toBe(0);
  await sheet.getByRole("button", { name: "Save anyway" }).click();
  await expect.poll(() => sent.length, "sent after an answer").toBe(1);
});

test("F-245 a double click on Estimate does not stop the estimate", async ({ page }) => {
  const { sheet } = await openOverlay(page, "addsheet", 390);
  // Never answered, so the button keeps offering Stop.
  await page.route("**/api/estimate", () => {});
  await sheet.getByRole("button", { name: /^(Create|Describe)/ }).first().click();
  await page.waitForTimeout(700);
  await sheet.getByLabel("Name", { exact: true }).fill("Toast");
  await pressTwice(page, await middleOf(sheet.getByRole("button", { name: "Estimate" })), 150);
  await expect(sheet.getByRole("button", { name: "Stop" })).toBeVisible({ timeout: 1000 });
  await sheet.getByRole("button", { name: "Stop" }).click();
  await expect(sheet.getByRole("button", { name: "Estimate" })).toBeVisible();
});

for (const width of WIDTHS) {
  test(`F-245 a double click on an entry leaves its sheet open at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: HEIGHT[width] });
    await page.goto(SCREENS.log, { waitUntil: "networkidle" });
    const sent = await saves(page);
    const entry = page.locator("main li button.text-left").first();
    await entry.scrollIntoViewIfNeeded();
    await pressTwice(page, await middleOf(entry), 150);
    await shot(page, `entry-${width}`);
    const sheet = OVERLAYS.entrydrawer.area(page);
    await expect(sheet).toBeVisible({ timeout: 1000 });
    await expect(sheet.getByRole("button", { name: "Edit amount" })).toBeVisible();
    expect(sent, "sent").toEqual([]);
  });
}

/** The controls of the page itself that were clicked, by what they say. Those in a sheet or menu do not count. */
async function pageClicks(page: Page) {
  const clicked: string[] = [];
  await page.exposeFunction("pageClicked", (says: string) => clicked.push(says));
  await page.evaluate(() => {
    document.addEventListener("click", ({ target }) => {
      if (!(target instanceof Element) || target.closest("[role=dialog], [role=alertdialog], [role=menu]")) return;
      const control = target.closest("button, a, input");
      const says = control && (control.getAttribute("aria-label") ?? control.textContent ?? control.tagName);
      if (says) (window as unknown as { pageClicked: (says: string) => void }).pageClicked(says);
      // On the way down, while the sheet that this click closes is still there.
    }, true);
  });
  return clicked;
}

const navLink =(page: Page) => page.locator('nav a[href="/train"]:visible').first();

/** The overlays that a press closes, and the button in each that does it. */
const CLOSED_BY = {
  entrydrawer: (area: Locator) => area.getByRole("button", { name: "Delete" }),
  addsheet: (area: Locator) => area.getByRole("button", { name: "Close" }),
  exercisepicker: (area: Locator) => area.getByRole("listitem").nth(2).getByRole("button"),
  thememenu: (area: Locator) => area.locator("[role=menuitem], [role=menuitemradio]").last(),
};

async function openToClose(page: Page, name: keyof typeof CLOSED_BY, width: Width) {
  const { on, press, area } = OVERLAYS[name];
  await page.setViewportSize({ width, height: HEIGHT[width] });
  await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  // Never answered: a refused save would put back what the first press took away.
  await page.route("**/*", (route) => (route.request().method() === "POST" ? undefined : route.fallback()));
  const clicked = await pageClicks(page);
  for (const target of press) await target(page).click();
  await area(page).waitFor();
  await page.waitForTimeout(900);
  clicked.length = 0;
  return { overlay: area(page), clicked };
}

for (const name of Object.keys(CLOSED_BY) as (keyof typeof CLOSED_BY)[]) {
  for (const width of WIDTHS) {
    test(`F-255 a double click that closes ${name} presses nothing behind it at ${width} px`, async ({ page }) => {
      const { overlay, clicked } = await openToClose(page, name, width);
      const { pathname } = new URL(page.url());
      await pressTwice(page, await middleOf(CLOSED_BY[name](overlay)), 150);
      await shot(page, `${name}-${width}`);
      const pressed = [...clicked];
      // The delete is sent when the page closes, too late to be held back. By script, as a sheet may cover it.
      if (name === "entrydrawer") await MESSAGES.toast.undo(page).evaluate((button: HTMLElement) => button.click());
      expect.soft(pressed, "pressed on the page").toEqual([]);
      expect.soft(new URL(page.url()).pathname, "the screen").toBe(pathname);
      await expect.soft(page.getByRole("dialog"), "open sheets").toHaveCount(0);
      await expect(page.locator("main form:has(button[type=submit])"), "open set forms").toHaveCount(0);
    });
  }
}

for (const width of WIDTHS) {
  // On a phone the add sheet leaves nothing beside it.
  for (const name of width === 390 ? (["entrydrawer", "thememenu"] as const) : (["addsheet", "entrydrawer", "thememenu"] as const)) {
    test(`F-255 a double click beside ${name} closes it and presses nothing behind it at ${width} px`, async ({ page }) => {
      const { overlay, clicked } = await openToClose(page, name, width);
      // Not by role: an open sheet hides the page from screen readers.
      const above = page.locator('main [aria-label="Previous day"]');
      const { x, y } = await middleOf(width === 390 && name !== "thememenu" ? above : navLink(page));
      const area = (await overlay.boundingBox())!;
      const inside = x > area.x && x < area.x + area.width && y > area.y && y < area.y + area.height;
      expect(inside, "in the overlay").toBe(false);
      await pressTwice(page, { x, y }, 150);
      await expect(overlay).toBeHidden();
      expect(clicked, "pressed on the page").toEqual([]);
    });
  }
}

test("F-255 another place can be pressed right after a sheet was closed", async ({ page }) => {
  const { overlay } = await openToClose(page, "addsheet", 768);
  const close = await middleOf(CLOSED_BY.addsheet(overlay));
  const train = await middleOf(navLink(page));
  expect(Math.hypot(train.x - close.x, train.y - close.y), "px between the two presses").toBeGreaterThan(40);
  await page.mouse.click(close.x, close.y);
  await page.waitForTimeout(150);
  await page.mouse.click(train.x, train.y);
  await expect(page).toHaveURL(/\/train/);
});

test("F-255 the place where a sheet was closed can be pressed a moment later", async ({ page }) => {
  const { overlay, clicked } = await openToClose(page, "addsheet", 768);
  await pressTwice(page, await middleOf(CLOSED_BY.addsheet(overlay)), 700);
  expect(clicked, "pressed on the page").toHaveLength(1);
});

test("F-245 another button works right after a food is pressed", async ({ page }) => {
  const { sheet } = await openOverlay(page, "addsheet", 390);
  const food = sheet.getByRole("listitem").first().getByRole("button").first();
  await food.click();
  await page.waitForTimeout(700);
  const back = await middleOf(sheet.getByRole("button", { name: "Back" }));
  const two = await middleOf(sheet.getByRole("button", { name: "2", exact: true }));
  await page.mouse.click(back.x, back.y);
  await page.waitForTimeout(700);

  const { x, y } = await middleOf(food);
  expect(Math.hypot(two.x - x, two.y - y), "px between the two presses").toBeGreaterThan(40);
  await page.mouse.click(x, y);
  await page.waitForTimeout(150);
  await page.mouse.click(two.x, two.y);
  await expect(sheet.locator("#qty")).toHaveValue("2");
});

test("F-245 a button that stays the same takes every press", async ({ page }) => {
  const { sheet } = await openOverlay(page, "addsheet", 390);
  await sheet.getByRole("listitem").first().getByRole("button").first().click();
  await page.waitForTimeout(700);
  const two = sheet.getByRole("button", { name: "2", exact: true });
  await two.evaluate((button: HTMLElement) => {
    button.addEventListener("click", () => {
      button.dataset.presses = String(Number(button.dataset.presses ?? 0) + 1);
    });
  });
  const { x, y } = await middleOf(two);
  for (let press = 0; press < 3; press++) await page.mouse.click(x, y);
  await expect(two).toHaveAttribute("data-presses", "3");
});
