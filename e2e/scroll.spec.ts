import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";

test.use({ isMobile: true, hasTouch: true });

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

const WAYS = {
  "the browser's Back": (page: Page) => page.goBack(),
  "the Back button on the page": (page: Page) => page.getByRole("button", { name: "Back" }).click(),
};

for (const [way, goBack] of Object.entries(WAYS)) {
  test(`F-025 ${way} returns from a lift to the same place on Progress`, async ({ page }) => {
    await page.goto(SCREENS.progress, { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    const lift = page.locator('main a[href^="/exercise/"]').last();
    // Playwright scrolls to a link that is out of sight before it taps, which would move the place to return to.
    await lift.evaluate((link) => link.scrollIntoView({ block: "center" }));
    await expect(lift).toBeInViewport({ ratio: 1 });
    const left = await scrollY(page);
    expect(left, "the page is scrolled, or there is no place to lose").toBeGreaterThan(100);

    await lift.click();
    await expect(page).toHaveURL(/\/exercise\//);
    await page.locator("main:not([aria-busy])").waitFor();
    await expect.poll(() => scrollY(page), "the lift opens at its top").toBe(0);

    await goBack(page);
    await expect(page).toHaveURL(/\/progress$/);
    await expect(lift).toBeVisible();
    // Long enough for a late jump to show.
    await page.waitForTimeout(500);
    expect(await scrollY(page), "place after Back").toBe(left);
  });
}
