import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { coveredFocus, open } from "./press";
import { shot } from "./shots";

type View = keyof typeof SCREENS;
const LARGE: View[] = ["log", "foods", "goals", "progress", "workout", "terms"];
const PICTURED: Partial<Record<View, string>> = {
  log: "Add food to Breakfast",
  progress: "Edit Sat, Dec 19",
  workout: "Add set",
  terms: "Privacy Policy",
};

/** The controls of the page that the bottom bar covers when Tab goes through all of them. */
async function coveredGoingForward(page: Page, picture?: { of: string; name: string }) {
  const covered: string[] = [];
  let passed = 0;
  for (let presses = 0; presses < 250; presses++) {
    await page.keyboard.press("Tab");
    // The browser scrolls to the control in its next frame.
    await page.waitForTimeout(40);
    if ((await page.locator("main :focus").count()) === 0) {
      if (passed > 0) return { passed, covered, done: true };
      continue;
    }
    passed++;
    const { name, below } = await coveredFocus(page);
    if (picture && name.startsWith(picture.of)) {
      await shot(page, picture.name);
      picture = undefined;
    }
    if (below > 0) covered.push(`${name.replaceAll("\n", " ")}: ${below} px`);
  }
  return { passed, covered, done: false };
}

async function expectClear(page: Page, view: View, name: string) {
  const of = PICTURED[view];
  const { passed, covered, done } = await coveredGoingForward(page, of ? { of, name } : undefined);
  expect(done, "Tab got through the page").toBe(true);
  expect(passed, "controls passed").toBeGreaterThan(0);
  expect(covered).toEqual([]);
}

for (const view of Object.keys(SCREENS) as View[]) {
  test(`F-069 going through ${view} by keyboard, the bottom bar covers no control`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, SCREENS[view]);
    await expectClear(page, view, view);
  });
}

for (const view of LARGE) {
  test(`F-069 at 200% text the bottom bar is higher and still covers no control of ${view}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, SCREENS[view]);
    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await expectClear(page, view, `${view}-200`);
  });
}

test("F-069 beside the desktop rail the page keeps no room for a bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 600 });
  await open(page, SCREENS.goals);
  const room = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0);
  expect(room).toBe(0);
  await expectClear(page, "goals", "goals-768");
});

for (const [view, tab] of [["exercise", "Train"], ["privacy", "Profile"], ["terms", "Profile"]] as const) {
  test(`F-135 ${view} lights the tab it belongs to, ${tab}`, async ({ page }) => {
    for (const { width, list } of [{ width: 390, list: "nav-bar" }, { width: 1024, list: "nav-rail" }]) {
      await page.setViewportSize({ width, height: 844 });
      await open(page, SCREENS[view]);
      await shot(page, `${view}-${width}`);
      const lit = page.locator(`[data-slot=${list}] a[aria-current=page]`);
      expect.soft(await lit.allInnerTexts(), `${list}: lit tabs`).toEqual([tab]);
    }
  });
}
