import { test, expect, type Locator, type Page } from "./test";
import { collectTexts, contrastOf, tooFaint } from "../scripts/fix/measure/contrast.mjs";
import { collectFields, collectFocus, unseen } from "../scripts/fix/measure/marks.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
const REPS = "Reps must be a whole number from 1 to 200";
const LOAD = "Load must be a number from 0 to 3,000 lb";
const LEFT = "Reps left must be a whole number from 0 to 10";
const REFUSED = [
  { load: "205", reps: "8.5", left: "", field: "Reps", message: REPS },
  { load: "205", reps: "999", left: "", field: "Reps", message: REPS },
  { load: "205", reps: "0", left: "", field: "Reps", message: REPS },
  { load: "abc", reps: "8", left: "", field: /^Load/, message: LOAD },
  { load: "3001", reps: "8", left: "", field: /^Load/, message: LOAD },
  { load: "205", reps: "8", left: "abc", field: "Reps left", message: LEFT },
  { load: "205", reps: "8", left: "11", field: "Reps left", message: LEFT },
  { load: "205", reps: "8", left: "1.5", field: "Reps left", message: LEFT },
];

test.use({ isMobile: true, hasTouch: true });

test.beforeEach(async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

const field = (form: Locator, name: string | RegExp) => form.getByLabel(name, { exact: true });

async function openForm(page: Page, opener: string) {
  await page.goto(SCREENS.workout, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.addStyleTag({ content: "*{transition:none!important}" });
  await page.getByRole("button", { name: opener }).first().click();
  const form = page.locator("main form");
  await form.waitFor();
  return form;
}

async function fill(form: Locator, { load, reps, left }: { load: string; reps: string; left: string }) {
  await field(form, /^Load/).fill(load);
  await field(form, "Reps").fill(reps);
  await field(form, "Reps left").fill(left);
}

// Nothing here is ever submitted, so the test data stays as it is.
for (const { opener, submit } of [
  { opener: "Add set", submit: "Add set" },
  { opener: "Edit set 1", submit: "Save" },
]) {
  test(`F-019 the form behind ${opener} refuses what the server refuses and says why`, async ({ page }) => {
    const form = await openForm(page, opener);
    const button = form.getByRole("button", { name: submit, exact: true });
    const errors = form.getByRole("alert");

    for (const possible of [
      { load: "205", reps: "8", left: "" },
      { load: "132.5", reps: "200", left: "10" },
    ]) {
      await fill(form, possible);
      await expect.soft(button, JSON.stringify(possible)).toBeEnabled();
      await expect.soft(errors, JSON.stringify(possible)).toHaveCount(0);
    }

    for (const { field: name, message, ...values } of REFUSED) {
      const state = JSON.stringify(values);
      await fill(form, values);
      await expect.soft(button, state).toBeDisabled({ timeout: 1000 });
      await expect.soft(errors, state).toHaveText([message], { timeout: 1000 });
      await expect.soft(field(form, name), state).toHaveAttribute("aria-invalid", "true", { timeout: 1000 });
      await expect.soft(field(form, name), state).toHaveAccessibleDescription(message, { timeout: 1000 });
    }
  });
}

const TYPED = { load: "187.5", reps: "7", left: "2" };

const warmup = (form: Locator) => form.getByRole("button", { name: /warm-up/ });

async function expectTyped(form: Locator, when: string, asWarmup = "true") {
  await expect(form, `${when}: the form is open`).toBeVisible({ timeout: 5000 });
  await expect.soft(field(form, /^Load/), `${when}: load`).toHaveValue(TYPED.load);
  await expect.soft(field(form, "Reps"), `${when}: reps`).toHaveValue(TYPED.reps);
  await expect.soft(field(form, "Reps left"), `${when}: reps left`).toHaveValue(TYPED.left);
  await expect.soft(warmup(form), `${when}: warm-up`).toHaveAttribute("aria-pressed", asWarmup);
}

/** Changes every control, and returns what the warm-up button was changed to. */
async function typeSet(form: Locator) {
  await fill(form, TYPED);
  const changed = (await warmup(form).getAttribute("aria-pressed")) === "true" ? "false" : "true";
  await warmup(form).click();
  await expect(warmup(form)).toHaveAttribute("aria-pressed", changed);
  return changed;
}

async function reload(page: Page) {
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
}

for (const opener of ["Add set", "Edit set 1"]) {
  test(`F-035 what was typed behind ${opener} is still there after a reload, until it is cancelled`, async ({ page }) => {
    const form = await openForm(page, opener);
    const asWarmup = await typeSet(form);
    await reload(page);
    await shot(page, `reloaded-${opener.replaceAll(" ", "-").toLowerCase()}`);
    await expectTyped(form, "after a reload", asWarmup);
    await expect(form).toHaveCount(1);

    await form.getByRole("button", { name: "Cancel" }).press("Enter");
    await expect(form).toBeHidden();
    await expect.soft(page.getByRole("button", { name: opener }).first(), "focus after Cancel").toBeFocused();
    await reload(page);
    await page.waitForTimeout(500);
    await expect(form, "a cancelled form stays closed").toHaveCount(0);
  });
}

test("F-035 what was typed is still there after leaving the workout and coming back", async ({ page }) => {
  const form = await openForm(page, "Add set");
  await typeSet(form);
  await page.getByRole("button", { name: "All sessions" }).click();
  await expect(page).toHaveURL(/\/train\?browse=1$/);
  await page.goto(SCREENS.workout, { waitUntil: "networkidle" });
  await expectTyped(form, "after coming back");
});

test("F-035 what was typed survives a reload without a connection", async ({ page, context }) => {
  const form = await openForm(page, "Add set");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await typeSet(form);
  await context.setOffline(true);
  await page.reload().catch(() => {});
  await expect(page.getByRole("heading", { name: "Couldn't load this page" })).toBeVisible();
  await context.setOffline(false);
  await expectTyped(form, "once the connection is back");
});

test("F-035 signing out leaves nothing typed on the phone", async ({ page }) => {
  const form = await openForm(page, "Add set");
  await typeSet(form);
  await reload(page);
  await expectTyped(form, "before signing out");
  // Never reaches the server: a real sign-out would end the login every other test uses.
  await page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await page.goto("/goals", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForTimeout(500);
  await page.goto(SCREENS.workout, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await expect(form).toHaveCount(0);
});

test("F-035 the form still works where the browser refuses to keep anything", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    for (const name of ["getItem", "setItem", "removeItem"] as const) {
      Storage.prototype[name] = () => {
        throw new DOMException("refused", "SecurityError");
      };
    }
  });
  const form = await openForm(page, "Add set");
  await typeSet(form);
  await expectTyped(form, "after typing");
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(form).toBeHidden();
  expect(errors).toEqual([]);
});

const FIRST = { load: "185", reps: "17", left: "3" };
const SECOND = { load: "95", reps: "9", left: "1" };

type Values = typeof FIRST;

async function expectValues(form: Locator, values: Values, when: string) {
  await expect(form, `${when}: one form is open`).toHaveCount(1, { timeout: 5000 });
  await expect.soft(field(form, /^Load/), `${when}: load`).toHaveValue(values.load);
  await expect.soft(field(form, "Reps"), `${when}: reps`).toHaveValue(values.reps);
  await expect.soft(field(form, "Reps left"), `${when}: reps left`).toHaveValue(values.left);
}

// By id, because "Add set" is also the name of the button that sends an open form.
const addSet = (page: Page, exercise: number) => page.locator('main [id$=":add"]').nth(exercise);
const editSet = (page: Page) => page.getByRole("button", { name: "Edit set 1" }).first();

/** Types in the form for a new set of the first exercise, then in the one `other` opens. */
async function typeInTwo(page: Page, other: Locator) {
  const form = await openForm(page, "Add set");
  await fill(form, FIRST);
  await other.click();
  await expect(field(form, "Reps"), "the other form is open").not.toHaveValue(FIRST.reps);
  await fill(form, SECOND);
  return form;
}

for (const [name, other] of Object.entries({
  "a set that is edited": editSet,
  "a new set of another exercise": (page: Page) => addSet(page, 1),
})) {
  test(`F-247 a half-typed set is still there after typing in the form of ${name}`, async ({ page }) => {
    const form = await typeInTwo(page, other(page));
    await addSet(page, 0).click();
    await shot(page, `back-from-${name.replaceAll(" ", "-")}`, form);
    await expectValues(form, FIRST, "back in the first form");
    await other(page).click();
    await expectValues(form, SECOND, "back in the second form");

    await reload(page);
    await expectValues(form, SECOND, "after a reload, the one typed in last");
    await addSet(page, 0).click();
    await expectValues(form, FIRST, "after a reload, the other one");
  });
}

test("F-247 cancelling one half-typed set leaves the other", async ({ page }) => {
  const form = await typeInTwo(page, editSet(page));
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(form).toHaveCount(0);
  await reload(page);
  await expectValues(form, FIRST, "after a reload");
  await editSet(page).click();
  await expect(field(form, "Reps"), "the cancelled form starts afresh").not.toHaveValue(SECOND.reps);

  await addSet(page, 0).click();
  await form.getByRole("button", { name: "Cancel" }).click();
  await reload(page);
  await page.waitForTimeout(500);
  await expect(form, "nothing is left to open").toHaveCount(0);
});

test("F-247 a set that could not be saved leaves alone what was typed in another form meanwhile", async ({ page }) => {
  const form = await openForm(page, "Add set");
  await fill(form, FIRST);
  let fail = () => {};
  const failed = new Promise<void>((resolve) => (fail = resolve));
  // Never reaches the server, so the test data stays as it is.
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await failed;
    return route.abort();
  });
  await form.getByRole("button", { name: "Add set", exact: true }).click();
  await expect(form).toHaveCount(0);
  await editSet(page).click();
  await fill(form, SECOND);
  fail();
  await expect(page.locator("[data-sonner-toast]")).toBeVisible();
  await expectValues(form, FIRST, "the set that was not saved");
  await editSet(page).click();
  await expectValues(form, SECOND, "the set typed meanwhile");
});

test("F-247 a half-typed set kept by the version before is still there", async ({ page }) => {
  const form = await openForm(page, "Add set");
  await fill(form, FIRST);
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage).filter((name) => name.startsWith("set-draft:"))) {
      const [draft] = [JSON.parse(localStorage.getItem(key)!)].flat();
      localStorage.setItem(key, JSON.stringify(draft));
    }
  });
  await reload(page);
  await expectValues(form, FIRST, "after the update");
  await form.getByRole("button", { name: "Cancel" }).click();
  const left = await page.evaluate(() => Object.keys(localStorage).filter((name) => name.startsWith("set-draft:")));
  expect(left, "drafts left behind").toEqual([]);
});

test("F-019 a refused field, its focus and its message can be seen in every theme", async ({ page }) => {
  const form = await openForm(page, "Add set");
  await fill(form, { load: "abc", reps: "8.5", left: "11" });
  await expect.soft(form.locator("input[aria-invalid=true]")).toHaveCount(3, { timeout: 1000 });
  // The browser shows focus on buttons only after a key press.
  await page.keyboard.press("Tab");

  for (const theme of THEMES) {
    await page.evaluate(
      ([all, wanted]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(wanted as string);
      },
      [THEMES, theme] as const,
    );
    await field(form, "Reps").focus();
    await shot(page, `refused-${theme}`, form);
    const area = await form.elementHandle();
    type Text = { text: string; color: number[]; layers: number[][] };
    const texts: Text[] = await page.evaluate(collectTexts, area);
    expect.soft(texts.filter(({ text }) => /must be/.test(text)).length, `${theme}: messages`).toBe(3);
    const faint = (tooFaint(texts) as Text[]).map((t) => `"${t.text}" ${contrastOf(t).toFixed(2)}`);
    expect.soft(faint, `${theme}: texts`).toEqual([]);
    type Mark = { name: string };
    const names = (marks: Mark[]) => marks.map(({ name }) => name);
    expect.soft(names(unseen(await page.evaluate(collectFields, area))), `${theme}: edges`).toEqual([]);
    expect.soft(names(unseen(await page.evaluate(collectFocus, area))), `${theme}: focus`).toEqual([]);
  }

  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await shot(page, "refused-200", form);
  const past = await form.evaluate((el) => {
    const edge = el.closest("[data-slot=card]:not(form *)")!.getBoundingClientRect().right;
    return [...el.querySelectorAll("[role=alert]")].filter((n) => n.getBoundingClientRect().right > edge).length;
  });
  expect.soft(past, "messages past the card's edge at 200% text").toBe(0);
});
