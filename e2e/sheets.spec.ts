import { test, expect, type Locator, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

const addFood = (page: Page) => page.getByRole("button", { name: "Add food to Breakfast" });
const drawer = (page: Page) => page.getByRole("dialog");

test("browser back closes the add sheet and stays on /log", async ({ page }) => {
  await page.goto("/log");
  await addFood(page).click();
  await expect(drawer(page)).toBeVisible();
  await page.goBack();
  await expect(drawer(page)).toBeHidden();
  await expect(page).toHaveURL(/\/log$/);
});

test("closing the add sheet with Escape leaves no history entry", async ({ page }) => {
  await page.goto("/train");
  await page.locator("[data-slot=nav-bar]").getByRole("link", { name: "Food" }).click();
  await expect(page).toHaveURL(/\/log$/);
  await addFood(page).click();
  await expect(drawer(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  // The sheet pops its marker on a timer; give it time to leave a stale entry.
  await page.waitForTimeout(300);
  await page.goBack();
  await expect(page).toHaveURL(/\/train/);
});

async function deleteOpenRecipe(page: Page) {
  await page.getByRole("button", { name: "Delete recipe" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
}

async function deleteStrayRecipes(page: Page) {
  for (let n = 0; n < 5; n++) {
    const link = page.getByRole("link", { name: /TEST e2e recipe/ }).first();
    if (!(await link.isVisible())) return;
    await link.click();
    await deleteOpenRecipe(page);
    await expect(page).toHaveURL(/\/recipes$/);
  }
}

test("creating a recipe from the New sheet opens it", async ({ page }) => {
  await page.goto("/recipes");
  try {
    await page.getByRole("button", { name: "New recipe" }).click();
    await page.getByLabel("What is the dish called?").fill("TEST e2e recipe");
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page).toHaveURL(/\/recipes\/[\w-]+$/);
    await deleteOpenRecipe(page);
    await expect(page).toHaveURL(/\/recipes$/);
  } finally {
    // A recipe saved without navigating would otherwise be left behind.
    await page.goto("/recipes");
    await deleteStrayRecipes(page);
  }
  await page.reload();
  await expect(page.getByText("TEST e2e recipe")).toHaveCount(0);
});

/** The seven places in a sheet to type in: how to get there, and what to type where. */
const TYPING: Record<
  string,
  { on: string; press: ((page: Page) => Locator)[]; type: [field: (sheet: Locator) => Locator, text: string][] }
> = {
  "the food search": {
    ...OVERLAYS.addsheet,
    type: [[(sheet) => sheet.getByPlaceholder("Search for a food"), "chicken"]],
  },
  "the amount of a food": {
    on: "log",
    press: [...OVERLAYS.addsheet.press, (page) => drawer(page).getByRole("listitem").getByRole("button").first()],
    type: [[(sheet) => sheet.locator("#qty"), "77"]],
  },
  Describe: {
    on: "log",
    press: [...OVERLAYS.addsheet.press, (page) => drawer(page).getByRole("button", { name: "Describe" })],
    type: [
      [(sheet) => sheet.getByLabel("Name"), "Stew"],
      [(sheet) => sheet.getByLabel("Description"), "Three bowls"],
      [(sheet) => sheet.getByLabel("Calories"), "640"],
    ],
  },
  "Create an exercise": {
    on: "workout",
    press: [
      ...OVERLAYS.exercisepicker.press,
      (page) => drawer(page).getByRole("button", { name: "Create an exercise" }),
    ],
    type: [[(sheet) => sheet.getByLabel("Name"), "Sled drag"]],
  },
  "the sheet for editing a food": {
    on: "foods",
    press: [(page) => page.getByRole("button", { name: "Corner cafe grilled" })],
    type: [[(sheet) => sheet.getByLabel("Name", { exact: true }), "Corner cafe toast"]],
  },
  "New recipe": { ...OVERLAYS.newrecipe, type: [[(sheet) => sheet.getByRole("textbox"), "Adobo"]] },
  "the weigh-in": { ...OVERLAYS.weighin, type: [[(sheet) => sheet.getByLabel(/^Weight in/), "81.5"]] },
};

const UPRIGHT = { width: 390, height: 844 };
const ON_ITS_SIDE = { width: 844, height: 390 };

test.describe(() => {
  test.use({ isMobile: true, hasTouch: true });

  // Nothing here is ever saved, so the test data stays as it is.
  for (const [name, { on, press, type }] of Object.entries(TYPING)) {
    test(`F-221 turning the phone keeps what was typed in ${name}`, async ({ page }) => {
      for (const [start, first, second] of [
        ["upright", UPRIGHT, ON_ITS_SIDE],
        ["on its side", ON_ITS_SIDE, UPRIGHT],
      ] as const) {
        await page.setViewportSize(first);
        await open(page, SCREENS[on as keyof typeof SCREENS]);
        for (const target of press) await target(page).click();
        const sheet = drawer(page);
        await sheet.waitFor();
        // The sheet slides in, and a field takes the focus a moment later.
        await page.waitForTimeout(700);
        for (const [field, text] of type) await field(sheet).fill(text);

        const slug = `${name.toLowerCase().replaceAll(" ", "-")}-${start.replaceAll(" ", "-")}`;
        for (const [turn, size] of [["turned", second], ["turned back", first]] as const) {
          await page.setViewportSize(size);
          await page.waitForTimeout(700);
          for (const [field, text] of type) {
            await expect.soft(field(sheet), `opened ${start}, ${turn}`).toHaveValue(text, { timeout: 1000 });
          }
          await expect
            .soft(type.at(-1)![0](sheet), `opened ${start}, ${turn}: the field in use`)
            .toBeFocused({ timeout: 1000 });
          await shot(page, `${slug}-${turn.replace(" ", "-")}`);
        }
      }
    });
  }

  test("F-221 a sheet opened after the phone was turned takes the shape for that side", async ({ page }) => {
    const { on, press, area } = OVERLAYS.newrecipe;
    await page.setViewportSize(UPRIGHT);
    await open(page, SCREENS[on as keyof typeof SCREENS]);
    const sheet = area(page);
    for (const [size, atBottom] of [[UPRIGHT, true], [ON_ITS_SIDE, false], [UPRIGHT, true]] as const) {
      // Turned with the sheet still open from the round before, as a person might.
      await page.setViewportSize(size);
      if (await sheet.isVisible()) {
        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
      }
      await press[0](page).click();
      await sheet.waitFor();
      await page.waitForTimeout(700);
      const box = (await sheet.boundingBox())!;
      expect.soft(box.y + box.height >= size.height - 1, `${size.width} px wide: stands on the bottom edge`).toBe(atBottom);
    }
  });
});
