import { expect, type Locator, type Page } from "./test";

export async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
}

/** Presses with the keyboard, waits for whatever comes late, and checks where the focus is. */
export async function pressAndExpect(page: Page, button: Locator, what: string, wanted = button) {
  await button.press("Enter");
  await page.waitForTimeout(1000);
  await expect.soft(wanted, what).toBeFocused({ timeout: 1000 });
}
