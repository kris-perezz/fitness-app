import { expect, type Locator, type Page } from "./test";

export async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
}

/** How many px of the focused control the offline bar covers from above, and the bottom bar or the screen's edge from below. */
export function coveredFocus(page: Page) {
  return page.evaluate(() => {
    const control = document.activeElement as HTMLElement;
    const { top, bottom } = control.getBoundingClientRect();
    const notice = [...document.querySelectorAll("[role=status]")].find((region) => region.textContent!.includes("You're offline"));
    const nav = document.querySelector("[data-slot=nav-bar]")?.getBoundingClientRect();
    const from = notice?.getBoundingClientRect().bottom ?? 0;
    const to = nav?.height ? nav.top : window.innerHeight;
    return {
      name: (control.getAttribute("aria-label") ?? (control.innerText || control.id)).slice(0, 40),
      above: Math.max(0, Math.round(from - top)),
      below: Math.max(0, Math.round(bottom - to)),
    };
  });
}

/** Presses with the keyboard, waits for whatever comes late, and checks where the focus is. */
export async function pressAndExpect(page: Page, button: Locator, what: string, wanted = button) {
  await button.press("Enter");
  await page.waitForTimeout(1000);
  await expect.soft(wanted, what).toBeFocused({ timeout: 1000 });
}
