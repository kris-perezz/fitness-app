import { readFileSync } from "node:fs";
import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

const LEGAL = [
  ["privacy", "Privacy", "Privacy Policy"],
  ["terms", "Terms", "Terms of Use"],
] as const;

const back = (page: Page) => page.locator("main").getByRole("button", { name: "Back", exact: true });

for (const [view, link, title] of LEGAL) {
  test(`F-136 the back button of ${view} returns to Profile, from there and when the page was opened directly`, async ({ page }) => {
    await open(page, SCREENS.goals);
    await page.locator("main").getByRole("link", { name: link, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${view}$`));
    await back(page).click({ timeout: 5000 });
    await expect(page, "from Profile").toHaveURL(/\/goals$/);

    await open(page, SCREENS[view]);
    await back(page).press("Enter");
    await expect(page, "opened directly").toHaveURL(/\/goals$/);
  });

  test(`F-136 the back button of ${view} is a full target in sight beside the title`, async ({ page }) => {
    for (const [width, size] of [[390, "100%"], [320, "200%"], [1440, "100%"]] as const) {
      const state = `${width} px, ${size} text`;
      await page.setViewportSize({ width, height: 844 });
      await open(page, SCREENS[view]);
      await page.evaluate((to) => void (document.documentElement.style.fontSize = to), size);
      await page.waitForTimeout(500);
      await shot(page, `${view}-${width}`);
      await expect.soft(back(page), `${state}: in sight`).toBeInViewport({ ratio: 1, timeout: 1000 });
      const heading = page.getByRole("heading", { level: 1, name: title });
      const [arrow, words] = [await back(page).boundingBox({ timeout: 1000 }).catch(() => null), (await heading.boundingBox())!];
      expect.soft(arrow?.width ?? 0, `${state}: width`).toBeGreaterThanOrEqual(44);
      expect.soft(arrow?.height ?? 0, `${state}: height`).toBeGreaterThanOrEqual(44);
      expect.soft(words.x, `${state}: the title is beside it`).toBeGreaterThanOrEqual((arrow?.x ?? width) + (arrow?.width ?? 0));
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${state}: too wide`).toBeLessThanOrEqual(0);
    }
  });

  test(`F-152 ${view} writes out the month of its date`, async ({ page }) => {
    await open(page, SCREENS[view]);
    await shot(page, view);
    const updated = page.locator("main").getByText("Last updated");
    await expect.soft(updated).toHaveText(/^Last updated [A-Z][a-z]{2} \d{1,2}, \d{4}$/, { timeout: 1000 });
    await expect(page.locator("main").getByText(/\d{4}-\d{2}-\d{2}/), "dates in numbers").toHaveCount(0, { timeout: 1000 });
  });

  test(`F-081 no line of ${view} holds more than 75 characters`, async ({ page }) => {
    for (const width of [390, 768, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, SCREENS[view]);
      if (width > 390) await shot(page, `${view}-${width}`);
      const lines = await page.locator("main p, main li").evaluateAll((blocks) =>
        blocks.flatMap((block) => {
          const found: { top: number; text: string }[] = [];
          const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (let i = 0; i < node.textContent!.length; i++) {
              const range = document.createRange();
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const { top, width } = range.getBoundingClientRect();
              if (width === 0) continue;
              const last = found.at(-1);
              if (last && Math.abs(last.top - top) < 4) last.text += node.textContent![i];
              else found.push({ top, text: node.textContent![i] });
            }
          }
          return found.map((line) => line.text.trim());
        }),
      );
      expect.soft(lines.length, `${width} px: lines`).toBeGreaterThan(10);
      expect.soft(lines.filter((line) => line.length > 75), `${width} px: too long`).toEqual([]);
    }
  });
}

test("F-170 the terms credit the icons, in sight at every width and text size", async ({ page }) => {
  for (const [width, size] of [[390, "100%"], [320, "200%"], [1440, "100%"]] as const) {
    const state = `${width} px, ${size} text`;
    await page.setViewportSize({ width, height: 844 });
    await open(page, SCREENS.terms);
    await page.evaluate((to) => void (document.documentElement.style.fontSize = to), size);
    await page.waitForTimeout(500);
    const credit = page.locator("main").getByRole("link", { name: "Lucide", exact: true });
    await shot(page, `terms-${width}`, credit);
    await expect.soft(credit, state).toHaveAttribute("href", "https://lucide.dev", { timeout: 1000 });
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${state}: too wide`).toBeLessThanOrEqual(0);
  }
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("F-170 anybody can read the whole licence of the icons from the terms", async ({ page }) => {
    await open(page, SCREENS.terms);
    const link = page.locator("main").getByRole("link", { name: "licence", exact: true });
    const opened = page.waitForEvent("popup", { timeout: 5000 });
    await link.click({ timeout: 5000 });
    const text = await (await opened).locator("body").innerText();
    const plain = (words: string) => words.replace(/\s+/g, " ").trim();
    expect(plain(text)).toContain(plain(readFileSync("node_modules/lucide-react/LICENSE", "utf8")));
  });

  test("F-136 signed out, the back button of the legal pages leads to signing in", async ({ page }) => {
    for (const [view] of LEGAL) {
      await open(page, SCREENS[view]);
      await back(page).click({ timeout: 5000 });
      await expect(page, view).toHaveURL(/\/login/);
    }
  });
});
