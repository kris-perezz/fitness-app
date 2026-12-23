import { test, expect, type Locator } from "@playwright/test";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];

/** The colour of a row's label and of its icon. */
function colours(row: Locator) {
  return row.evaluate((button) => ({
    label: getComputedStyle(button).color,
    icon: getComputedStyle(button.querySelector("svg")!).color,
  }));
}

test("F-006 Sign out has the colour of an ordinary row and Delete my account does not", async ({ page }) => {
  await page.goto("/goals");
  const main = page.locator("main:not([aria-busy])");
  // Pressing it could end the session that every other spec shares.
  const signOut = main.getByRole("button", { name: "Sign out" });
  const ordinary = main.getByRole("button", { name: "Export my data" });
  const remove = main.getByRole("button", { name: "Delete my account" });
  await expect(signOut).toBeVisible();
  // Buttons fade between colours, and a busy machine can still be fading after any fixed wait.
  await page.addStyleTag({ content: "*{transition:none!important}" });

  for (const theme of THEMES) {
    await page.evaluate(
      ([all, name]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(name as string);
      },
      [THEMES, theme] as const,
    );
    await shot(page, `goals-${theme}`, signOut);
    const plain = await colours(ordinary);
    expect.soft(await colours(signOut), `${theme}: Sign out`).toEqual(plain);
    const red = await colours(remove);
    expect.soft(red.label, `${theme}: Delete my account, label`).not.toBe(plain.label);
    expect.soft(red.icon, `${theme}: Delete my account, icon`).not.toBe(plain.icon);
  }
});
