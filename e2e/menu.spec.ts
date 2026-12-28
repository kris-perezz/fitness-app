import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

/** Each menu with the button that opens it and one of its items. The sheet behind the second one stays open. */
const MENUS = {
  thememenu: { opener: "Appearance", item: "Dark", sheets: 0 },
  addsheetmenu: { opener: /^Add to/, item: "Lunch", sheets: 1 },
} as const;
const VIEWS = ["thememenu", "addsheetmenu"] as const;

async function openMenu(page: Page, view: keyof typeof MENUS, width: number) {
  await page.setViewportSize({ width, height: 844 });
  const { on, press, area } = OVERLAYS[view];
  await open(page, SCREENS[on as keyof typeof SCREENS]);
  for (const target of press) {
    await target(page).click();
    // Sheets and menus move the focus as they open.
    await page.waitForTimeout(700);
  }
  const menu = area(page);
  await expect(menu).toBeVisible();
  return menu;
}

/** The controls hidden from screen readers that still take the focus when asked to. */
const focusableBehind = (page: Page) =>
  page.evaluate(() => {
    const taken: string[] = [];
    for (const control of document.querySelectorAll<HTMLElement>("[aria-hidden=true] :is(a[href], button, input)")) {
      // The menu pulls the focus back at once, so only the event shows that it had left.
      const note = () => taken.push(control.getAttribute("aria-label") ?? control.textContent ?? control.tagName);
      control.addEventListener("focus", note, { once: true });
      // The menu stops a move from one of its items, but not one that starts from nowhere.
      (document.activeElement as HTMLElement | null)?.blur();
      control.focus({ preventScroll: true });
      control.removeEventListener("focus", note);
    }
    return taken;
  });

for (const width of [390, 1440]) {
  for (const view of VIEWS) {
    test(`F-143 nothing behind the open ${view} takes the focus at ${width} px`, async ({ page }) => {
      const menu = await openMenu(page, view, width);
      await shot(page, `${view}-${width}`);
      expect.soft(await focusableBehind(page), "took the focus").toEqual([]);
      await expect(menu).toBeVisible();
      // Last, because axe opens a tab of its own, which takes the focus from this one.
      const { violations } = await new AxeBuilder({ page }).withRules("aria-hidden-focus").analyze();
      expect(violations.flatMap(({ nodes }) => nodes.map(({ target }) => target.join(" "))), "axe").toEqual([]);
    });

    test(`F-143 Tab from nowhere leads into the open ${view} at ${width} px`, async ({ page }) => {
      const menu = await openMenu(page, view, width);
      for (const key of ["Tab", "Shift+Tab"]) {
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.keyboard.press(key);
        // A menu that closes takes a moment to fade.
        await page.waitForTimeout(400);
        await expect(menu, key).toBeVisible();
        expect(await menu.evaluate((el: Element) => el.contains(document.activeElement)), `${key}: the focus is in the menu`).toBe(true);
      }
    });

    test(`F-143 the page works again once the ${view} is closed at ${width} px`, async ({ page }) => {
      const { opener, item, sheets } = MENUS[view];
      const button = page.getByRole("button", { name: opener }).first();
      const ways = {
        Escape: () => page.keyboard.press("Escape"),
        "a choice": () => page.getByRole("menuitemradio", { name: item }).press("Enter"),
        "a press beside it": () => page.mouse.click(width - 4, 4),
      };
      const menu = await openMenu(page, view, width);
      for (const [way, close] of Object.entries(ways)) {
        await expect(menu, `before ${way}`).toBeVisible();
        await close();
        await expect(menu, way).toBeHidden();
        await expect(button, `${way}: the focus`).toBeFocused();
        await expect(page.locator("[inert]"), `${way}: still switched off`).toHaveCount(0);
        await expect(page.getByRole("dialog"), `${way}: open sheets`).toHaveCount(sheets);
        // A press at once after another one is taken for a double click.
        await page.waitForTimeout(700);
        await button.click();
      }
    });
  }
}

test("F-119 the arrow of Appearance points down, as on the other button that opens a menu", async ({ page }) => {
  await open(page, SCREENS.goals);
  const row = page.getByRole("button", { name: "Appearance" });
  await row.scrollIntoViewIfNeeded();
  await shot(page, "appearance");
  await expect.soft(row.locator("svg.lucide-chevron-right"), "arrow to the right").toHaveCount(0);
  await expect(row.locator("svg.lucide-chevron-down"), "arrow down").toBeVisible();
});
