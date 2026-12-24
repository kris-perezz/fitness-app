import { test, expect, type Locator } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

const TARGET = 44;

test.use({ isMobile: true, hasTouch: true });

const tooLow = (targets: Locator) =>
  targets.evaluateAll(
    (nodes, least) =>
      nodes
        .map((node) => ({ name: node.textContent, height: Math.round(node.getBoundingClientRect().height * 10) / 10 }))
        .filter(({ height }) => height < least)
        .map(({ name, height }) => `${name}: ${height}`),
    TARGET,
  );

// Nothing here is ever submitted, so the test data stays as it is.
test("F-024 the lists in Create an exercise and their options are 44 px high", async ({ page }) => {
  await page.goto(SCREENS.workout, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.getByRole("button", { name: "Add exercise" }).click();
  await page.getByRole("button", { name: "Create an exercise" }).click();
  const lists = page.getByRole("combobox");
  await expect(lists).toHaveCount(2);
  // The sheet slides in.
  await page.waitForTimeout(600);
  await shot(page, "form");
  expect.soft(await tooLow(lists), "lists").toEqual([]);

  for (const [index, name] of ["muscle-group", "equipment"].entries()) {
    await lists.nth(index).click();
    const options = page.getByRole("option");
    await options.first().waitFor();
    // The list grows as it opens.
    await page.waitForTimeout(300);
    await shot(page, `${name}-open`);
    expect.soft(await tooLow(options), `options of ${name}`).toEqual([]);

    // The long list scrolls, so the key has to bring the last one into sight.
    const last = options.last();
    await page.keyboard.press("End");
    await expect.soft(last).toBeFocused();
    await expect.soft(last).toBeInViewport({ ratio: 1 });
    await shot(page, `${name}-last`);
    const chosen = (await last.textContent())!;
    await last.click();
    await expect(page.getByRole("listbox")).toBeHidden();
    await expect(lists.nth(index)).toHaveText(chosen);
  }
  await shot(page, "chosen");
});
