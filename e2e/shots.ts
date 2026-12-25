import type { Locator, Page } from "@playwright/test";

/** Saves a picture only when SHOTS names a folder, so ordinary runs write nothing. */
export async function shot(page: Page, name: string, subject?: Locator) {
  if (!process.env.SHOTS) return;
  // A sheet that is still sliding in would be caught half way.
  await page.waitForTimeout(600);
  // Pictures are public, and the legal pages show a contact address.
  await page.locator("a[href^='mailto:']").evaluateAll((all) => all.forEach((el) => (el.style.visibility = "hidden")));
  // Absent in a "before" picture. Centred, because the bottom nav covers the page's edge.
  for (const el of (await subject?.all()) ?? []) await el.evaluate((n) => n.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}
