import { test, expect } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

for (const view of ["addsheet", "foodsave", "addingredient"] as const) {
  for (const catalog of ["Health Canada", "Open Food Facts"]) {
    test(`F-214 without a connection, Search ${catalog} keeps ${view} open and can be tried again`, async ({ page }) => {
      const { on, press, area } = OVERLAYS[view];
      await open(page, SCREENS[on as keyof typeof SCREENS]);
      for (const target of press) await target(page).click();
      const sheet = area(page);
      const field = sheet.getByPlaceholder("Search for a food");
      // The field takes the focus shortly after the sheet opens, which would undo a quicker press.
      await expect(field).toBeFocused();
      await field.fill("chicken");

      let sent = 0;
      await page.route("**/*", (route) => {
        if (route.request().method() !== "POST") return route.continue();
        sent++;
        return route.abort();
      });
      const search = sheet.getByRole("button", { name: `Search ${catalog}` });
      for (const attempt of [1, 2]) {
        await search.press("Enter");
        await expect.poll(() => sent, { message: "requests" }).toBe(attempt);
        // A crash comes only once the answer is drawn.
        await page.waitForTimeout(1000);
        if (attempt === 1) await shot(page, `${view}-${catalog.split(" ")[0].toLowerCase()}`);
        await expect(sheet, "the sheet").toBeVisible();
        await expect(field, "what was typed").toHaveValue("chicken");
        await expect(sheet.getByText("No connection. Try again."), "the message").toBeInViewport({ ratio: 1 });
        await expect(search, "the focus").toBeFocused();
      }
    });
  }
}
