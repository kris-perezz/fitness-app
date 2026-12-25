import { test, expect, type Locator, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

const NO_CONNECTION = "No connection. Try again.";
const FAILED = "Something went wrong. Try again.";
const UPDATED = "The app was updated. Reload to continue.";

const FAILURES = {
  [NO_CONNECTION]: null,
  [FAILED]: { status: 500, contentType: "text/plain", body: "Internal Server Error" },
  // What the server answers to a page that was opened before the last deploy.
  [UPDATED]: { status: 404, headers: { "x-nextjs-action-not-found": "1" }, contentType: "text/plain", body: "Not found" },
};

test.use({ isMobile: true, hasTouch: true });

const message = (page: Page, text: string) => page.locator("[data-sonner-toast]").filter({ hasText: text });

/** From now on every write fails this way, so nothing is saved. */
async function failWith(page: Page, text: keyof typeof FAILURES) {
  await page.unroute("**/*");
  await page.route("**/*", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const answer = FAILURES[text];
    return answer ? route.fulfill(answer) : route.abort();
  });
}

const dialog = (page: Page) => page.getByRole("dialog");
const main = (page: Page) => page.locator("main:not([aria-busy])");
const press = (place: Locator, name: string | RegExp) => place.getByRole("button", { name, exact: true }).first().click();
const firstFood = (page: Page) => dialog(page).locator("[data-slot=item]").filter({ visible: true }).first();

type Action = {
  on: string;
  press?: ((page: Page) => { click: () => Promise<void> })[];
  type?: (page: Page) => Promise<void>;
  send: (page: Page) => Promise<void>;
  /** What must be the same after the failure as before it. */
  kept: (page: Page) => Promise<string | null>;
};

const ACTIONS: Record<string, Action> = {
  "adding a food": {
    ...OVERLAYS.addsheet,
    press: [...OVERLAYS.addsheet.press, firstFood],
    type: (page) => dialog(page).locator("#qty").fill("3"),
    send: (page) => press(dialog(page), "Add"),
    kept: (page) => dialog(page).locator("#qty").inputValue(),
  },
  "adding a described food": {
    ...OVERLAYS.addsheet,
    press: [...OVERLAYS.addsheet.press, (page) => dialog(page).getByRole("button", { name: "Describe", exact: true })],
    type: async (page) => {
      await dialog(page).getByLabel("Name", { exact: true }).fill("Stew");
      await dialog(page).getByLabel("Calories", { exact: true }).fill("300");
      // The button shows only while no field has the focus.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    },
    send: (page) => press(dialog(page), "Add"),
    kept: (page) => dialog(page).getByLabel("Name", { exact: true }).inputValue(),
  },
  "changing an entry": {
    ...OVERLAYS.entrydrawer,
    press: [...OVERLAYS.entrydrawer.press, (page) => dialog(page).getByRole("button", { name: "Edit amount" })],
    type: (page) => dialog(page).getByLabel(/^Amount in/).fill("3"),
    send: (page) => press(dialog(page), "Save"),
    kept: (page) => dialog(page).getByLabel(/^Amount in/).inputValue(),
  },
  "moving an entry": {
    ...OVERLAYS.entrydrawer,
    send: (page) => dialog(page).getByRole("radio", { checked: false }).first().click(),
    kept: (page) => dialog(page).getByRole("radio", { checked: true }).innerText(),
  },
  "adding an ingredient": {
    ...OVERLAYS.addingredient,
    press: [
      ...OVERLAYS.addingredient.press,
      (page) => ({ click: () => dialog(page).getByPlaceholder("Search for a food").fill("Plain Greek yogurt") }),
      firstFood,
    ],
    type: (page) => dialog(page).getByLabel(/^Amount/).fill("3"),
    send: (page) => press(dialog(page), "Add ingredient"),
    kept: (page) => dialog(page).getByLabel(/^Amount/).inputValue(),
  },
  "creating a recipe": {
    ...OVERLAYS.newrecipe,
    type: (page) => dialog(page).getByRole("textbox").fill("Adobo"),
    send: (page) => press(dialog(page), "Create"),
    kept: (page) => dialog(page).getByRole("textbox").inputValue(),
  },
  "saving a recipe": {
    on: "recipe",
    type: (page) => page.getByLabel("Servings", { exact: true }).fill("77"),
    send: (page) => press(main(page), "Save changes"),
    kept: (page) => page.getByLabel("Servings", { exact: true }).inputValue(),
  },
  "copying a recipe": {
    on: "recipe",
    send: (page) => press(main(page), "Duplicate recipe"),
    kept: (page) => page.getByLabel("Name", { exact: true }).inputValue(),
  },
  "deleting a recipe": {
    on: "recipe",
    send: async (page) => {
      await press(main(page), "Delete recipe");
      await press(page.getByRole("alertdialog"), "Delete");
    },
    kept: (page) => page.getByLabel("Name", { exact: true }).inputValue(),
  },
  "correcting a food": {
    on: "foods",
    press: [(page) => page.getByRole("button", { name: "Corner cafe grilled" })],
    type: (page) => dialog(page).getByLabel("Name", { exact: true }).fill("Corner cafe toast"),
    send: (page) => press(dialog(page), "Save changes"),
    kept: (page) => dialog(page).getByLabel("Name", { exact: true }).inputValue(),
  },
  "deleting a food": {
    on: "foods",
    press: [(page) => page.getByRole("button", { name: "Corner cafe grilled" })],
    send: async (page) => {
      await press(dialog(page), "Delete food");
      await press(page.getByRole("alertdialog"), "Delete");
    },
    kept: (page) => dialog(page).getByLabel("Name", { exact: true }).inputValue(),
  },
  "saving the goals": {
    on: "goals",
    type: async (page) => {
      await page.getByLabel("Daily calories").fill("2345");
      await page.getByLabel("Daily calories").blur();
    },
    send: (page) => press(main(page), "Save"),
    kept: (page) => page.getByLabel("Daily calories").inputValue(),
  },
  "exporting the data": {
    on: "goals",
    send: (page) => press(main(page), "Export my data"),
    kept: (page) => page.getByLabel("Daily calories").inputValue(),
  },
  "weighing in": {
    ...OVERLAYS.weighin,
    type: async (page) => {
      const field = dialog(page).getByLabel(/^Weight in/);
      // Close to the weight that was there, or the sheet asks to check it first.
      await field.fill((Number(await field.inputValue()) + 0.2).toFixed(1));
    },
    send: (page) => press(dialog(page), "Save"),
    kept: (page) => dialog(page).getByLabel(/^Weight in/).inputValue(),
  },
  "pinning a lift": {
    on: "exercise",
    // Not a tap: the message of the last attempt lies over the button for a few seconds.
    send: (page) => page.locator("main header button[aria-pressed]").press("Enter"),
    kept: (page) => page.locator("main header button[aria-pressed]").getAttribute("aria-pressed"),
  },
  "opening a past day": {
    ...OVERLAYS.whichday,
    send: (page) => press(dialog(page), /^Log /),
    kept: (page) => dialog(page).getByRole("heading").innerText(),
  },
  "adding an exercise": {
    on: "workout",
    send: async (page) => {
      await press(main(page), "Add exercise");
      await firstFood(page).click();
    },
    kept: async (page) => String(await page.locator("main h2").count()),
  },
  "adding a set": {
    ...OVERLAYS.setform,
    type: async (page) => {
      await page.locator("main form").getByLabel(/^Load/).fill("102.5");
      await page.locator("main form").getByLabel("Reps", { exact: true }).fill("5");
    },
    send: (page) => press(page.locator("main form"), "Add set"),
    kept: (page) => page.locator("main form").getByLabel(/^Load/).inputValue(),
  },
};

for (const [name, action] of Object.entries(ACTIONS)) {
  test(`F-172 ${name} says why it failed and keeps what was there`, async ({ page }) => {
    await open(page, SCREENS[action.on as keyof typeof SCREENS]);
    for (const target of action.press ?? []) await target(page).click();
    // A sheet slides in, and a field takes the focus a moment later.
    await page.waitForTimeout(700);
    await action.type?.(page);
    const address = page.url();
    const before = await action.kept(page);
    for (const text of Object.keys(FAILURES) as (keyof typeof FAILURES)[]) {
      await failWith(page, text);
      await action.send(page);
      await expect.soft(message(page, text), `${text} the message`).toBeVisible({ timeout: 3000 });
      await page.waitForTimeout(500);
      expect.soft(await action.kept(page), `${text} what was there`).toBe(before);
      expect.soft(page.url(), `${text} the address`).toBe(address);
      if (text === FAILED) await shot(page, name.replaceAll(" ", "-"));
    }
  });
}

test("F-172 an estimate the server could not make is not called a lost connection", async ({ page }) => {
  await open(page, SCREENS.log);
  for (const target of OVERLAYS.addsheet.press) await target(page).click();
  await press(dialog(page), "Describe");
  await dialog(page).getByLabel("Description").fill("a bowl of stew");
  for (const text of [NO_CONNECTION, FAILED] as const) {
    await failWith(page, text);
    await press(dialog(page), "Estimate");
    await expect.soft(dialog(page).getByRole("alert"), text).toHaveText([text], { timeout: 3000 });
    await expect.soft(dialog(page).getByLabel("Description")).toHaveValue("a bowl of stew");
  }
});

test.describe(() => {
  // A new account: signing out ends every login of a user, and the shared one is needed by the other tests.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("F-172 Sign out and Delete my account say when they failed, and only then", async ({ page }) => {
    const email = `e2e-leaving-${Date.now()}@example.test`;
    const fillLogin = async () => {
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill("local-only-password");
    };
    const signOut = () => press(main(page), "Sign out");
    const remove = async () => {
      await press(main(page), "Delete my account");
      await press(page.getByRole("alertdialog"), "Delete account");
    };
    const calories = page.getByLabel("Daily calories");
    const DRAFT = "set-draft:typed";
    const draft = () => page.evaluate((key) => localStorage.getItem(key), DRAFT);

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Create an account" }).click();
    await fillLogin();
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await page.waitForURL("**/log");

    for (const [name, leave] of Object.entries({ "Sign out": signOut, "Delete my account": remove })) {
      for (const text of Object.keys(FAILURES) as (keyof typeof FAILURES)[]) {
        await page.unroute("**/*");
        await open(page, SCREENS.goals);
        // Already on when the edits of the round before came back.
        const strict = page.getByRole("switch", { name: "Strict mode" });
        if ((await strict.getAttribute("aria-checked")) !== "true") await strict.click();
        await calories.fill("2345");
        await page.evaluate((key) => localStorage.setItem(key, "{}"), DRAFT);
        await failWith(page, text);
        await leave();
        await expect.soft(message(page, text), `${name}: ${text}`).toBeVisible({ timeout: 3000 });
        await page.waitForTimeout(500);
        await expect.soft(calories, `${name}: ${text} what was typed`).toHaveValue("2345", { timeout: 1000 });
        if (name !== "Sign out") expect.soft(await draft(), `${name}: ${text} a half-typed set`).toBe("{}");
        if (text === FAILED) await shot(page, name.toLowerCase().replaceAll(" ", "-"));
      }
    }

    await page.unroute("**/*");
    await open(page, SCREENS.goals);
    await signOut();
    await page.waitForURL("**/login");
    await page.waitForTimeout(1000);
    // Read once: a wrong message would be gone again after a few seconds.
    expect.soft(await page.locator("[data-sonner-toast]").allInnerTexts(), "messages after signing out").toEqual([]);

    await page.goto("/login", { waitUntil: "networkidle" });
    await fillLogin();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/log");
    await open(page, SCREENS.goals);
    await page.evaluate((key) => localStorage.setItem(key, "{}"), DRAFT);
    await remove();
    await page.waitForURL("**/login");
    await shot(page, "account-deleted");
    await page.waitForTimeout(1000);
    expect.soft(await page.locator("[data-sonner-toast]").allInnerTexts(), "messages after deleting the account").toEqual([]);
    expect.soft(await draft(), "a half-typed set of a deleted account").toBeNull();

    await page.goto("/login", { waitUntil: "networkidle" });
    await fillLogin();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Wrong email or password.")).toBeVisible();
  });
});
