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

/** Holds back every save until `answer` lets it fail, or reach the server. */
export async function holdSaves(page: Page) {
  const sent: string[] = [];
  let answer: (how: "fail" | "save") => void = () => {};
  const answered = new Promise<"fail" | "save">((resolve) => (answer = resolve));
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent.push(route.request().postData() ?? "");
    return (await answered) === "fail" ? route.abort() : route.continue();
  });
  return { sent, answer };
}

/**
 * Drags a row far enough to the left to delete it, or to be asked about it.
 * With a finger, because a browser drags a link itself when a mouse does this.
 */
export async function swipeLeft(page: Page, row: Locator) {
  await row.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await row.boundingBox())!;
  const [from, middle] = [Math.round(x + width * 0.8), Math.round(y + height / 2)];
  const finger = await page.context().newCDPSession(page);
  await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from, y: middle }] });
  for (let moved = 10; moved <= 90; moved += 10) {
    await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from - moved, y: middle }] });
    await page.waitForTimeout(16);
  }
  await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await finger.detach();
}

/** Presses with the keyboard, waits for whatever comes late, and checks where the focus is. */
export async function pressAndExpect(page: Page, button: Locator, what: string, wanted = button) {
  await button.press("Enter");
  await page.waitForTimeout(1000);
  await expect.soft(wanted, what).toBeFocused({ timeout: 1000 });
}
