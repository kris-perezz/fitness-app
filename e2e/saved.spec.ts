import { test, expect } from "./test";
import { contrastOf } from "../scripts/fix/measure/contrast.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open, pressAndExpect } from "./press";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];

test.beforeEach(async ({ page }) => {
  for (const helper of Object.values(paint)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
});

test("F-207 Pin keeps the focus on a lift's page", async ({ page }) => {
  await open(page, SCREENS.exercise);
  const pin = page.locator("main header button[aria-pressed]");
  const was = await pin.getAttribute("aria-pressed");
  for (const state of [was === "true" ? "false" : "true", was!]) {
    await pressAndExpect(page, pin, `pinned: ${state}`);
    await expect(pin).toHaveAttribute("aria-pressed", state);
  }
});

const SAVES = [
  { view: "recipe", field: "Servings", button: /^(Save changes|Saving|Saved)$/, done: "Saved recipe" },
  { view: "goals", field: "Daily calories", button: /^(Save|Saving)$/, done: "Goals saved" },
] as const;

for (const { view, field, button, done } of SAVES) {
  test(`F-207 the save button of ${view} keeps the focus and still shows it`, async ({ page }) => {
    await open(page, SCREENS[view]);
    await page.addStyleTag({ content: "*{transition:none!important}" });
    const input = page.getByLabel(field, { exact: true });
    const save = page.locator("main").getByRole("button", { name: button });
    const was = await input.inputValue();
    let sent = 0;
    page.on("request", (request) => {
      if (request.method() === "POST") sent++;
    });

    // The second round puts the old value back.
    for (const value of [String(Number(was) + 1), was]) {
      await input.fill(value);
      // Profile settles the macros when the field is left.
      await input.blur();
      await expect(save).toBeEnabled();
      const before = sent;
      await pressAndExpect(page, save, `saved ${value}`);
      expect(sent, "it was saved").toBeGreaterThan(before);
      await expect(page.getByText(done).first()).toBeVisible();
      await expect.soft(save).toBeDisabled();
    }

    for (const theme of THEMES) {
      await page.evaluate(
        ([all, name]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(name as string);
        },
        [THEMES, theme] as const,
      );
      await shot(page, `${view}-saved-${theme}`, save);
      const look = await save.evaluate((el) => {
        const { behind, ringsOf } = globalThis as unknown as typeof paint;
        const cs = getComputedStyle(el);
        const gap = cs.outlineStyle === "none" ? 0 : parseFloat(cs.outlineOffset);
        return { opacity: behind(el).opacity, rings: ringsOf(el), gap, shadow: cs.boxShadow };
      });
      // The ring is as dark as the button, so without a gap the two would look like one block.
      expect.soft(look.gap, `${theme}: gap between button and ring`).toBeGreaterThan(0);
      expect.soft(look.shadow, `${theme}: nothing is drawn in the gap`).not.toMatch(/ [1-9]\d*px( inset)?(,|$)/);
      expect.soft(look.opacity, `${theme}: looks switched off`).toBeLessThanOrEqual(0.7);
      const strongest = Math.max(0, ...look.rings.map((ring) => contrastOf(ring)));
      expect.soft(strongest, `${theme}: focus ring`).toBeGreaterThanOrEqual(3);
    }

    const before = sent;
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await page.waitForTimeout(500);
    expect.soft(sent, "nothing is sent while it is switched off").toBe(before);
  });
}
