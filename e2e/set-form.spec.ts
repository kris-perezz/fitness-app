import { test, expect, type Locator, type Page } from "./test";
import { collectTexts, contrastOf, tooFaint } from "../scripts/fix/measure/contrast.mjs";
import { collectFields, collectFocus, unseen } from "../scripts/fix/measure/marks.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { holdSaves } from "./press";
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

/** Counted after the answer, because the app sends a second save only once the first is done. */
async function failAndCount(page: Page, answer: (how: "fail") => void, sent: string[], what: string) {
  answer("fail");
  await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
  await page.waitForTimeout(700);
  expect.soft(sent.length, what).toBe(1);
}

const submitOf = (form: Locator) => form.locator("button[type=submit]");

for (const [width, height] of [[390, 844], [1440, 900]]) {
  test(`F-249 a set that is being saved says so and is sent once at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const form = await openForm(page, "Edit set 1");
    const asWarmup = await typeSet(form);
    const { sent, answer } = await holdSaves(page);
    await submitOf(form).scrollIntoViewIfNeeded();
    const { x, y, width: wide, height: high } = (await submitOf(form).boundingBox())!;
    const press = () => page.mouse.click(x + wide / 2, y + high / 2);
    await press();
    // Longer than a double click.
    await page.waitForTimeout(700);
    await shot(page, `saving-${width}`);
    await expect.soft(submitOf(form)).toHaveText("Saving", { timeout: 1000 });
    for (const name of ["Cancel", "Delete this set", /warm-up/]) {
      await expect.soft(form.getByRole("button", { name }), String(name)).toBeDisabled({ timeout: 1000 });
    }
    for (const name of [/^Load/, "Reps", "Reps left"]) {
      await expect.soft(field(form, name), String(name)).not.toBeEditable({ timeout: 1000 });
    }
    await press();
    await failAndCount(page, answer, sent, "requests sent");
    await expectTyped(form, "after a save that failed", asWarmup);
    await expect.soft(submitOf(form)).toHaveText("Save");
    await expect.soft(submitOf(form)).toBeEnabled();
    await expect.soft(field(form, "Reps")).toBeEditable();
    const before = sent.length;
    await submitOf(form).press("Enter");
    await expect.poll(() => sent.length, "sent when tried again").toBe(before + 1);
  });
}

test("F-249 the keyboard sends a set once and keeps its place", async ({ page }) => {
  const form = await openForm(page, "Edit set 1");
  await fill(form, TYPED);
  const { sent, answer } = await holdSaves(page);
  await field(form, "Reps").press("Enter");
  await page.waitForTimeout(700);
  await page.keyboard.press("Enter");
  await expect.soft(field(form, "Reps"), "while saving").toBeFocused();
  await failAndCount(page, answer, sent, "requests sent from a field");
  await expect.soft(field(form, "Reps"), "after a save that failed").toBeFocused();

  await page.unroute("**/*");
  const again = await holdSaves(page);
  await submitOf(form).focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  await page.keyboard.press("Enter");
  await expect.soft(submitOf(form), "the button while saving").toBeFocused();
  await failAndCount(page, again.answer, again.sent, "requests sent from the button");
  await expect.soft(submitOf(form)).toHaveText("Save");
  await expect.soft(submitOf(form), "the button after a save that failed").toBeFocused();
});

for (const [name, other] of Object.entries({
  "another set": (page: Page) => page.getByRole("button", { name: "Edit set 2" }).first(),
  "a new set of the same exercise": (page: Page) => addSet(page, 0),
  "a new set of another exercise": (page: Page) => addSet(page, 1),
})) {
  test(`F-249 the form of ${name} stays open when the set saved before it is done`, async ({ page }) => {
    const form = await openForm(page, "Edit set 1");
    // Saved as it was, so the test data stays as it is.
    const { sent, answer } = await holdSaves(page);
    await submitOf(form).click();
    await other(page).click();
    await fill(form, SECOND);
    await expect.soft(submitOf(form), "only the set being saved is off").toBeEnabled();
    const saved = page.waitForResponse((response) => response.request().method() === "POST");
    answer("save");
    expect((await saved).ok()).toBe(true);
    await page.waitForTimeout(1000);
    expect(sent.length, "requests sent").toBe(1);
    await expectValues(form, SECOND, "after the save");
  });
}

test("F-249 a set that is being saved is still off when its form is opened again", async ({ page }) => {
  const form = await openForm(page, "Edit set 1");
  await fill(form, TYPED);
  const { sent, answer } = await holdSaves(page);
  await submitOf(form).click();
  await addSet(page, 1).click();
  await editSet(page).click();
  await expect.soft(submitOf(form)).toHaveText("Saving", { timeout: 1000 });
  await expect.soft(submitOf(form)).toBeDisabled({ timeout: 1000 });
  expect(sent.length, "requests sent").toBe(1);
  answer("fail");
  await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
  await expectValues(form, TYPED, "after a save that failed");
  await expect(submitOf(form)).toBeEnabled();
});

/** Sends FIRST as a new set, and leaves it waiting for its answer. */
async function sendFirst(page: Page) {
  const form = await openForm(page, "Add set");
  await fill(form, FIRST);
  const held = await holdSaves(page);
  await submitOf(form).click();
  await expect(form).toHaveCount(0);
  return { form, ...held };
}

const messages = (page: Page) => page.locator("[data-sonner-toast]");

for (const [width, height] of [[390, 844], [1440, 900]]) {
  test(`F-252 a set that could not be saved and the next one, half typed, are both kept at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const { form, answer } = await sendFirst(page);
    await addSet(page, 0).click();
    await fill(form, SECOND);
    await field(form, "Reps").focus();
    answer("fail");
    await expect(messages(page).first()).toBeVisible();
    await page.waitForTimeout(500);
    await shot(page, `typed-meanwhile-${width}`);
    await expectValues(form, SECOND, "after the failure, the set being typed");
    await expect.soft(field(form, "Reps"), "the field being typed in").toBeFocused();

    await reload(page);
    await expectValues(form, FIRST, "after a reload, the set that was not saved");
    await form.getByRole("button", { name: "Cancel" }).click();
    await expect(form).toHaveCount(0);
    await addSet(page, 0).click();
    await expectValues(form, SECOND, "after a reload, the half-typed set");
    await form.getByRole("button", { name: "Cancel" }).click();
    await reload(page);
    await page.waitForTimeout(500);
    await expect(form, "nothing is left to open").toHaveCount(0);
  });
}

test("F-252 two sets sent one after the other are both kept when neither can be saved", async ({ page }) => {
  const { form, sent, answer } = await sendFirst(page);
  await addSet(page, 0).click();
  await fill(form, SECOND);
  await submitOf(form).click();
  await expect(form).toHaveCount(0);
  answer("fail");
  await expect.poll(() => sent.length, "requests sent").toBe(2);
  await expect(messages(page)).toHaveCount(2);
  await page.waitForTimeout(500);
  await shot(page, "both-failed");
  await expectValues(form, FIRST, "after the failures");

  await reload(page);
  await expectValues(form, FIRST, "after a reload");
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(form).toHaveCount(0);
  await addSet(page, 0).click();
  await expectValues(form, SECOND, "the other one");
});

test("F-252 a set that could not be saved comes back in a form nothing was typed in", async ({ page }) => {
  const { form, answer } = await sendFirst(page);
  await addSet(page, 0).click();
  await expect(field(form, "Reps")).toBeVisible();
  answer("fail");
  await expect(messages(page).first()).toBeVisible();
  await expectValues(form, FIRST, "after the failure");
});

const NO_LOAD = "Enter the load";
const NO_REPS = "Enter the reps";
const BLANK = [
  { name: /^Load/, message: NO_LOAD, value: "187.5" },
  { name: "Reps", message: NO_REPS, value: "7" },
];

async function expectMissing(form: Locator, name: string | RegExp, message: string, when: string) {
  await expect.soft(form.getByRole("alert"), when).toHaveText([message], { timeout: 1000 });
  await expect.soft(field(form, name), when).toHaveAttribute("aria-invalid", "true", { timeout: 1000 });
  await expect.soft(field(form, name), when).toHaveAccessibleDescription(message, { timeout: 1000 });
}

for (const opener of ["Add set", "Edit set 1"]) {
  test(`F-256 the form behind ${opener} says that load or reps are missing once the field is left or sent`, async ({ page }) => {
    const form = await openForm(page, opener);
    const { sent } = await holdSaves(page);
    const alerts = form.getByRole("alert");
    for (const { name, message, value } of BLANK) {
      await field(form, name).fill("");
      await page.waitForTimeout(1000);
      await expect.soft(alerts, `${name}: emptied to type again`).toHaveCount(0);
      await expect.soft(submitOf(form), `${name}: blank`).toBeDisabled();
      await field(form, name).press("Tab");
      await expectMissing(form, name, message, `${name}: left blank`);
      await shot(page, `blank-${opener}-${message}`.replaceAll(" ", "-").toLowerCase(), form);
      await field(form, name).fill(value);
      await expect.soft(alerts, `${name}: filled in`).toHaveCount(0);
      await expect.soft(submitOf(form), `${name}: filled in`).toBeEnabled();

      await field(form, name).fill("");
      await field(form, name).press("Enter");
      await expectMissing(form, name, message, `${name}: sent blank`);
      await field(form, name).fill(value);
    }
    expect(sent, "requests sent").toEqual([]);
  });
}

test("F-256 Enter names everything that is missing", async ({ page }) => {
  const form = await openForm(page, "Add set");
  await field(form, "Reps").fill("");
  await field(form, /^Load/).fill("");
  await field(form, "Reps left").press("Enter");
  await expect(form.getByRole("alert")).toHaveText([NO_LOAD, NO_REPS]);
});

test("F-256 a blank load that came back after a reload is named once a later field is left", async ({ page }) => {
  const form = await openForm(page, "Add set");
  await field(form, /^Load/).fill("");
  await reload(page);
  await expect(field(form, /^Load/)).toHaveValue("");
  await field(form, "Reps").fill("7");
  await field(form, "Reps").press("Tab");
  await expectMissing(form, /^Load/, NO_LOAD, "after Reps was left");
});

test("F-256 body weight and reps left may stay blank", async ({ page }) => {
  await openForm(page, "Add set");
  await addSet(page, 1).click();
  const form = page.locator("main form");
  await expect(field(form, /^Load/)).toHaveAttribute("placeholder", "BW");
  await fill(form, { load: "10", reps: "8", left: "2" });
  for (const name of [/^Load/, "Reps left"]) {
    await field(form, name).fill("");
    await field(form, name).press("Tab");
    await page.waitForTimeout(700);
    await expect.soft(form.getByRole("alert"), String(name)).toHaveCount(0);
    await expect.soft(submitOf(form), String(name)).toBeEnabled();
  }
});

test("F-256 Cancel works at the first press after a field was emptied", async ({ page }) => {
  const form = await openForm(page, "Add set");
  const cancel = form.getByRole("button", { name: "Cancel" });
  await cancel.scrollIntoViewIfNeeded();
  await field(form, /^Load/).fill("");
  const { x, y, width } = (await cancel.boundingBox())!;
  // Near its upper edge, where a message that pushes the button down makes the press miss.
  await page.mouse.move(x + width / 2, y + 4);
  await page.mouse.down();
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(form).toHaveCount(0);
});

test("F-262 Cancel works at the first press after a field was emptied, also when it is held down", async ({ page }) => {
  const form = await openForm(page, "Add set");
  const cancel = form.getByRole("button", { name: "Cancel" });
  await cancel.scrollIntoViewIfNeeded();
  await field(form, /^Load/).fill("");
  const { x, y, width } = (await cancel.boundingBox())!;
  await page.mouse.move(x + width / 2, y + 4);
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
  await expect(form).toHaveCount(0);
});

const done = (page: Page) => page.getByRole("button", { name: "Done", exact: true });
const question = (page: Page) => page.getByRole("alertdialog", { name: "Finish without the set you typed?" });
const answerWith = (page: Page, name: string) => question(page).getByRole("button", { name, exact: true });

for (const [width, height] of [[390, 844], [1440, 900]]) {
  for (const opener of ["Add set", "Edit set 1"]) {
    test(`F-267 Done asks before it drops what was typed behind ${opener} at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const form = await openForm(page, opener);
      const asWarmup = await typeSet(form);
      const lift = await page.locator("main h2 a").first().textContent();
      await done(page).press("Enter");
      await shot(page, `done-${opener.replaceAll(" ", "-").toLowerCase()}-${width}`);
      await expect(question(page)).toBeVisible({ timeout: 5000 });
      await expect.soft(question(page), "names the lift").toContainText(lift!);

      await answerWith(page, "Cancel").press("Enter");
      await expect(question(page)).toHaveCount(0);
      await expect.soft(done(page), "after Cancel").toBeFocused();
      await expectTyped(form, "after Cancel", asWarmup);

      await done(page).press("Enter");
      await answerWith(page, "Finish").press("Enter");
      await expect(page).toHaveURL(/\/train\?browse=1$/);
      await page.goto(SCREENS.workout, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);
      await expect(form, "the set was dropped").toHaveCount(0);
    });
  }
}

test("F-267 Done names every lift with a half-typed set, also one whose form is closed", async ({ page }) => {
  await typeInTwo(page, addSet(page, 1));
  await done(page).click();
  await expect(question(page)).toBeVisible({ timeout: 5000 });
  const lifts = await page.locator("main h2 a").allTextContents();
  for (const lift of lifts.slice(0, 2)) await expect.soft(question(page)).toContainText(lift);
  for (const lift of lifts.slice(2)) await expect.soft(question(page)).not.toContainText(lift);
});

test("F-267 Done asks nothing without a connection, and keeps what was typed", async ({ page, context }) => {
  const form = await openForm(page, "Add set");
  await fill(form, FIRST);
  await context.setOffline(true);
  await done(page).click();
  await expect(messages(page).filter({ hasText: "offline" })).toBeVisible();
  await expect.soft(question(page)).toHaveCount(0);
  await expectValues(form, FIRST, "still on the workout");
});

for (const [name, steps] of Object.entries({
  "a form was only opened": async () => {},
  "the typed set was cancelled": async (page: Page, form: Locator) => {
    await fill(form, FIRST);
    await form.getByRole("button", { name: "Cancel" }).click();
  },
  "what was typed was deleted again": async (page: Page, form: Locator) => {
    await fill(form, FIRST);
    await fill(form, { load: "", reps: "", left: "" });
  },
  "a changed set was put back as it was": async (page: Page, form: Locator) => {
    await editSet(page).click();
    const reps = await field(form, "Reps").inputValue();
    await field(form, "Reps").fill("77");
    await field(form, "Reps").fill(reps);
  },
  "a new set is on its way": async (page: Page, form: Locator) => {
    await fill(form, FIRST);
    await holdSaves(page);
    await submitOf(form).click();
    await expect(form).toHaveCount(0);
  },
  "a changed set is on its way": async (page: Page, form: Locator) => {
    await editSet(page).click();
    await fill(form, TYPED);
    await holdSaves(page);
    await submitOf(form).click();
    await expect(submitOf(form)).toHaveText("Saving");
  },
})) {
  test(`F-267 Done asks nothing when ${name}`, async ({ page }) => {
    const form = await openForm(page, "Add set");
    await steps(page, form);
    await done(page).click();
    await page.waitForTimeout(700);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });
}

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
