import { test, expect, type Page } from "./test";

async function discardSession(page: Page) {
  await page.getByRole("button", { name: /^(Discard|Delete) session$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^(Discard|Delete)$/ }).click();
  await expect(page).toHaveURL(/\/train$/);
}

test("editing a set and tapping Add set leaves one form open", async ({ page }) => {
  await page.goto("/train");
  await page.getByRole("button", { name: /Start today's workout|Open today's session/ }).click();
  await expect(page).toHaveURL(/\/train\/[\w-]+$/);
  try {
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByPlaceholder("Search exercises").fill("barbell bench press");
    await page.getByRole("dialog").locator("li button").first().click();

    await page.getByRole("button", { name: "Add set" }).click();
    await page.getByLabel(/^Load/).fill("100");
    await page.getByLabel("Reps", { exact: true }).fill("5");
    await page.getByRole("button", { name: "Add set" }).click();
    await expect(page.getByRole("button", { name: "Edit set 1" })).toBeEnabled();

    await page.getByRole("button", { name: "Edit set 1" }).click();
    await expect(page.getByLabel("Reps", { exact: true })).toHaveCount(1);
    await page.getByRole("button", { name: "Add set" }).click();
    await expect(page.getByLabel("Reps", { exact: true })).toHaveCount(1);
  } finally {
    await discardSession(page);
  }
});

test("F-202 the focus stays close by when a set is saved or deleted and when a lift is removed", async ({ page }) => {
  await page.goto("/train");
  await page.getByRole("button", { name: /Start today's workout|Open today's session/ }).click();
  await expect(page).toHaveURL(/\/train\/[\w-]+$/);
  try {
    const removers = page.getByRole("button", { name: /^Remove / });
    for (const [n, lift] of ["barbell bench press", "deadlift"].entries()) {
      await page.getByRole("button", { name: "Add exercise" }).click();
      await page.getByPlaceholder("Search exercises").fill(lift);
      await page.getByRole("dialog").locator("li button").first().click();
      await expect(removers).toHaveCount(n + 1);
      await expect(page.getByRole("dialog")).toBeHidden();
    }
    const form = page.locator("main form");
    const addSet = page.getByRole("button", { name: "Add set" }).first();
    const editSet = page.getByRole("button", { name: "Edit set 1" });

    await addSet.press("Enter");
    await form.getByLabel(/^Load/).fill("100");
    await form.getByLabel("Reps", { exact: true }).fill("5");
    await form.getByRole("button", { name: "Add set" }).press("Enter");
    await expect(form).toBeHidden();
    await expect.soft(addSet, "after adding a set").toBeFocused();
    await expect(editSet).toBeEnabled();

    await editSet.press("Enter");
    await form.getByRole("button", { name: "Save" }).press("Enter");
    await expect(form).toBeHidden();
    await expect.soft(editSet, "after saving a set").toBeFocused();

    await editSet.press("Enter");
    await form.getByRole("button", { name: "Delete this set" }).press("Enter");
    await expect(form).toBeHidden();
    await expect.soft(addSet, "after deleting the only set").toBeFocused();

    const removeFirst = async () => {
      const left = (await removers.count()) - 1;
      await removers.first().press("Enter");
      await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).press("Enter");
      await expect(page.getByRole("alertdialog")).toBeHidden();
      await expect(removers).toHaveCount(left);
    };
    await removeFirst();
    await expect.soft(page.locator("main h2 a"), "the next lift after removing the first").toBeFocused();
    await removeFirst();
    await expect.soft(page.getByRole("button", { name: "Add exercise" }), "after removing the last lift").toBeFocused();
  } finally {
    await discardSession(page);
  }
});

test("F-035 a half-typed set comes back until it is saved, and never over a set that has changed", async ({ page, browser }) => {
  const settled = async (target: Page, path: string) => {
    await target.goto(path, { waitUntil: "networkidle" });
    await target.locator("main:not([aria-busy])").waitFor();
    // The form opens after the first render, so give one that should stay away time to appear.
    await target.waitForTimeout(500);
  };
  await page.goto("/train");
  await page.getByRole("button", { name: /Start today's workout|Open today's session/ }).click();
  await expect(page).toHaveURL(/\/train\/[\w-]+$/);
  const path = new URL(page.url()).pathname;
  const form = page.locator("main form");
  const load = form.getByLabel(/^Load/);
  const reps = form.getByLabel("Reps", { exact: true });
  const addSet = page.getByRole("button", { name: "Add set" });
  const editSet = page.getByRole("button", { name: "Edit set 1" });
  try {
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByPlaceholder("Search exercises").fill("barbell bench press");
    await page.getByRole("dialog").locator("li button").first().click();
    await expect(page.getByRole("button", { name: /^Remove / })).toHaveCount(1);

    await addSet.click();
    await load.fill("102.5");
    await reps.fill("5");
    await page.route("**/train/*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await form.getByRole("button", { name: "Add set" }).click();
    await expect(page.locator("[data-sonner-toast]")).toBeVisible();
    await expect(load, "after a save that failed").toHaveValue("102.5");
    await expect(reps, "after a save that failed").toHaveValue("5");
    await page.unroute("**/train/*");
    await settled(page, path);
    await expect(form, "after a save that failed and a reload").toBeVisible();
    await expect(load, "after a save that failed and a reload").toHaveValue("102.5");
    await expect(reps, "after a save that failed and a reload").toHaveValue("5");

    await form.getByRole("button", { name: "Add set" }).click();
    await expect(editSet).toBeEnabled();
    await settled(page, path);
    await expect(form, "a saved set does not come back").toHaveCount(0);
    await expect(editSet).toHaveCount(1);

    await editSet.click();
    await reps.fill("9");
    await settled(page, path);
    await expect(reps, "a half-typed change").toHaveValue("9");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form).toBeHidden();
    await settled(page, path);
    await expect(form, "a saved change does not come back").toHaveCount(0);

    await editSet.click();
    await reps.fill("11");
    const elsewhere = await browser.newContext();
    const other = await elsewhere.newPage();
    await settled(other, path);
    await other.getByRole("button", { name: "Edit set 1" }).click();
    await other.locator("main form").getByLabel("Reps", { exact: true }).fill("6");
    await other.locator("main form").getByRole("button", { name: "Save" }).click();
    await expect(other.locator("main form")).toBeHidden();
    await elsewhere.close();
    await settled(page, path);
    await expect(form, "the set was changed on another phone").toHaveCount(0);
    await editSet.click();
    await expect(reps, "the set as it is now").toHaveValue("6");

    await reps.fill("12");
    await page.getByRole("button", { name: "Finish session" }).click();
    await expect(page).toHaveURL(/\/train$/);
    await settled(page, path);
    await expect(form, "finishing the session drops what was half typed").toHaveCount(0);
  } finally {
    await discardSession(page);
  }
});
