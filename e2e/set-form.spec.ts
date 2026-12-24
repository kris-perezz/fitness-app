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
  test(`F-019 the form behind "${opener}" refuses what the server refuses and says why`, async ({ page }) => {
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
