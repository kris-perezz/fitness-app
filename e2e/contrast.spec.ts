import { test, expect, type Locator, type Page } from "./test";
import { collectTexts, contrastOf, tooFaint } from "../scripts/fix/measure/contrast.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { swipeLeft } from "./press";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
// A finished day, because only those are graded.
const PAST_DAY = "/log?date=2026-12-20";

test.beforeEach(async ({ page }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.addStyleTag({ content: "*{transition:none!important}" });
}

const wear = (page: Page, theme: string) =>
  page.evaluate(
    ([all, wantedTheme]) => {
      document.documentElement.classList.remove(...all);
      document.documentElement.classList.add(wantedTheme as string);
    },
    [THEMES, theme] as const,
  );

/** Fails for every text in `area` that is too faint in a theme, or when `wanted` is not among them. */
async function expectReadable(page: Page, name: string, area: Locator, wanted: RegExp) {
  // Sheets animate in.
  await page.waitForTimeout(600);
  for (const theme of THEMES) {
    await wear(page, theme);
    await shot(page, `${name}-${theme}`);
    type Text = { text: string; color: number[]; layers: number[][] };
    const texts: Text[] = await page.evaluate(collectTexts, await area.elementHandle());
    expect.soft(texts.filter(({ text }) => wanted.test(text)).length, `${theme}: ${wanted} was seen`).toBeGreaterThan(0);
    const faint = tooFaint(texts) as Text[];
    expect.soft(faint.map((t) => `"${t.text}" ${contrastOf(t).toFixed(2)}`), theme).toEqual([]);
  }
}

test("F-193 a finished day that fell short can be read in every theme", async ({ page }) => {
  await open(page, PAST_DAY);
  await expectReadable(page, "pastday", page.locator("main"), /short/);
});

test("F-193 the question about an unlikely weight can be read in every theme", async ({ page }) => {
  await open(page, SCREENS.progress);
  for (const target of OVERLAYS.weighin.press) await target(page).click();
  const sheet = OVERLAYS.weighin.area(page);
  await sheet.getByLabel(/^Weight in/).fill("300");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expectReadable(page, "weighin", sheet, /^Check this weight/);
});

test("F-194 Delete in the food detail can be read in every theme", async ({ page }) => {
  await open(page, SCREENS.log);
  for (const target of OVERLAYS.entrydrawer.press) await target(page).click();
  await expectReadable(page, "entrydrawer", OVERLAYS.entrydrawer.area(page), /^Delete$/);
});

/** Paints the page in its three drifting pinks at full strength, all overlapping: the worst a text on it can meet. */
const strongestPink = (page: Page) =>
  page.evaluate(() => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const root = document.documentElement;
    const orbs = [".orb-a", ".orb-b", ".orb-c"].map((orb) =>
      getComputedStyle(document.querySelector(orb)!).getPropertyValue("--orb"),
    );
    const paints = [getComputedStyle(root).backgroundColor, ...orbs].map((color) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    });
    root.style.backgroundColor = `rgb(${paints.at(-1)!.join(" ")})`;
    return new Set(paints.map(String)).size;
  });

async function expectErrorReadable(page: Page, view: string, error: Locator) {
  await expect(error).toBeVisible();
  for (const theme of THEMES) {
    await wear(page, theme);
    await shot(page, `${view}-error-${theme}`);
    if (theme === "strawberry-matcha") expect(await strongestPink(page), "each pink deepens the page").toBe(4);
    const [text] = await page.evaluate(collectTexts, await error.locator("xpath=..").elementHandle()).then(
      (texts: { text: string; color: number[]; layers: number[][] }[]) =>
        texts.filter(({ text }) => /expired|different/.test(text)),
    );
    const [red, green, blue] = text.color;
    expect.soft(red - Math.max(green, blue), `${theme}: red`).toBeGreaterThan(80);
    expect.soft(contrastOf(text), `${theme}: contrast`).toBeGreaterThanOrEqual(4.5);
  }
}

test("F-194 the error on the new-password page can be read on the strongest pink", async ({ page }) => {
  // Faked, so the test user keeps its password.
  await page.route("**/auth/v1/user", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({
          status: 422,
          headers: { "access-control-allow-origin": "*" },
          json: { error_code: "same_password", msg: "New password should be different from the old password." },
        })
      : route.fallback(),
  );
  await open(page, "/reset-password");
  await page.getByLabel("New password").fill("not-saved");
  await page.getByRole("button", { name: "Save password" }).click();
  await expectErrorReadable(page, "newpassword", page.getByText(/different from the old/));
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("F-194 the error on the sign-in page can be read on the strongest pink", async ({ page }) => {
    await open(page, "/login?error=expired");
    await expectErrorReadable(page, "login", page.getByText(/link has expired/));
  });
});

const button = (name: string | RegExp) => (page: Page) => page.getByRole("button", { name }).first();
const DELETES = {
  entrydrawer: { ...OVERLAYS.entrydrawer, remove: button("Delete") },
  editfood: { on: "foods", press: [button(/^Plain Greek yogurt/)], remove: button("Delete food") },
  goals: { on: "goals", press: [], remove: button("Delete my account") },
  workout: { on: "workout", press: [], remove: button("Delete session") },
  editset: { on: "workout", press: [button("Edit set 1")], remove: button("Delete this set") },
};

for (const [view, { on, press, remove }] of Object.entries(DELETES)) {
  test(`F-199 the delete button of ${view} stays red and readable under a mouse`, async ({ page }) => {
    await open(page, SCREENS[on as keyof typeof SCREENS]);
    for (const target of press) await target(page).click();
    const target = remove(page);
    await expect(target).toBeVisible();
    // Sheets animate in.
    await page.waitForTimeout(600);
    const look = () =>
      target.evaluate((el) => {
        const { rgba, behind } = globalThis as unknown as typeof paint;
        return { color: rgba(getComputedStyle(el).color) as number[], layers: behind(el).layers as number[][] };
      });
    const redness = ([red, green, blue]: number[]) => red - Math.max(green, blue);

    for (const theme of THEMES) {
      await wear(page, theme);
      await page.mouse.move(0, 0);
      const rest = await look();
      await target.hover();
      await shot(page, `${view}-hover-${theme}`);
      expect(await target.evaluate((el) => el.matches(":hover")), "the mouse is on the button").toBe(true);
      const hovered = await look();
      expect.soft(redness(rest.color), `${theme}: red at rest`).toBeGreaterThan(80);
      expect.soft(redness(hovered.color), `${theme}: red under a mouse`).toBeGreaterThan(80);
      expect.soft(contrastOf(hovered), `${theme}: contrast under a mouse`).toBeGreaterThanOrEqual(4.5);
      expect.soft(hovered.layers, `${theme}: the background answers the mouse`).not.toEqual(rest.layers);
    }
  });
}

const press = (target: (page: Page) => Locator) => (page: Page) => target(page).click();
const CONFIRMATIONS = {
  "deleting a food": { on: "foods", ask: [press(button(/^Plain Greek yogurt/)), press(button("Delete food"))] },
  "deleting a recipe from the list": {
    on: "recipes",
    ask: [(page: Page) => swipeLeft(page, page.locator("main li").filter({ has: page.getByRole("link") }).first())],
  },
  "deleting a recipe": { on: "recipe", ask: [press(button("Delete recipe"))] },
  "removing an ingredient": { on: "recipe", ask: [press(button(/^Remove /))] },
  "deleting the account": { on: "goals", ask: [press(button("Delete my account"))] },
  "deleting a session": { on: "workout", ask: [press(button("Delete session"))] },
  "removing an exercise": { on: "workout", ask: [press(button(/^Remove /))] },
};

// The red button is never pressed, so the test data stays as it is.
for (const [what, { on, ask }] of Object.entries(CONFIRMATIONS)) {
  test(`F-058 the last button before ${what} is red and can be read in every theme`, async ({ page }) => {
    // Should a press ever slip through, nothing may be sent.
    await page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort()));
    await open(page, SCREENS[on as keyof typeof SCREENS]);
    for (const step of ask) await step(page);
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    // The question grows as it opens.
    await page.waitForTimeout(600);
    const cancel = dialog.getByRole("button", { name: "Cancel", exact: true });
    const confirm = dialog.getByRole("button").filter({ hasNotText: "Cancel" });
    const look = (target: Locator) =>
      target.evaluate((el) => {
        const { rgba, behind } = globalThis as unknown as typeof paint;
        return { color: rgba(getComputedStyle(el).color) as number[], layers: behind(el).layers as number[][] };
      });
    const redness = ([red, green, blue]: number[]) => red - Math.max(green, blue);
    const name = what.replaceAll(" ", "-");

    for (const theme of THEMES) {
      await wear(page, theme);
      await page.mouse.move(0, 0);
      await cancel.focus();
      const rest = await look(confirm);
      await shot(page, `${name}-${theme}`);
      await confirm.hover();
      const hovered = await look(confirm);
      await shot(page, `${name}-${theme}-hover`, confirm);
      for (const [state, { color, layers }] of [["at rest", rest], ["under a mouse", hovered]] as const) {
        expect.soft(redness(color), `${theme}, ${state}: red words`).toBeGreaterThan(80);
        expect.soft(redness(layers[0]), `${theme}, ${state}: red background`).toBeGreaterThan(80);
        expect.soft(contrastOf({ color, layers }), `${theme}, ${state}: contrast`).toBeGreaterThanOrEqual(4.5);
      }
      expect.soft(hovered.layers, `${theme}: the background answers the mouse`).not.toEqual(rest.layers);
      expect.soft(redness((await look(cancel)).color), `${theme}: Cancel is not red`).toBeLessThan(20);

      await page.mouse.move(0, 0);
      await cancel.focus();
      await page.keyboard.press("Tab");
      await expect(confirm).toBeFocused();
      const rings: { color: number[]; layers: number[][] }[] = await confirm.evaluate((el) =>
        (globalThis as unknown as typeof paint).ringsOf(el),
      );
      expect.soft(Math.max(0, ...rings.map((ring) => contrastOf(ring))), `${theme}: focus ring`).toBeGreaterThanOrEqual(3);
    }
  });
}

const inSheet = (name: string) =>(page: Page) => page.getByRole("dialog").getByRole("button", { name, exact: true });
const DISABLED = {
  goals: { on: "goals", press: [], off: button(/^Save/) },
  recipe: { on: "recipe", press: [], off: button(/^Saved$/) },
  newrecipe: { ...OVERLAYS.newrecipe, off: inSheet("Create") },
  describestep: { ...OVERLAYS.addsheet, press: [...OVERLAYS.addsheet.press, inSheet("Describe")], off: inSheet("Add") },
  newexercisestep: {
    ...OVERLAYS.exercisepicker,
    press: [...OVERLAYS.exercisepicker.press, inSheet("Create an exercise")],
    off: inSheet("Create and add"),
  },
};

for (const [view, { on, press, off }] of Object.entries(DISABLED)) {
  test(`F-200 the disabled main button of ${view} can be read in every theme`, async ({ page }) => {
    await open(page, SCREENS[on as keyof typeof SCREENS]);
    for (const target of press) await target(page).click();
    const target = off(page);
    await expect(target).toBeDisabled();
    // Sheets animate in.
    await page.waitForTimeout(600);
    for (const theme of THEMES) {
      await wear(page, theme);
      await shot(page, `${view}-${theme}`, target);
      const [label] = await page.evaluate(collectTexts, await target.elementHandle());
      expect.soft(contrastOf(label), `${theme}: contrast`).toBeGreaterThanOrEqual(3);
      // At full strength it would look like a button that works.
      expect.soft(label.color[3], `${theme}: faded`).toBeLessThanOrEqual(0.7);
    }
  });
}

const THEME_NAMES = ["Light", "Dark", "Strawberry matcha", "System"];

async function openThemeMenu(page: Page) {
  await OVERLAYS.thememenu.press[0](page).click();
  const menu: Locator = OVERLAYS.thememenu.area(page);
  await expect(menu).toBeVisible();
  // The menu grows as it opens.
  await page.waitForTimeout(600);
  return { menu, items: menu.locator("[role=menuitem], [role=menuitemradio]") };
}

test("F-050 the Appearance menu says which theme is chosen, with a check mark and not with bolder words", async ({ page }) => {
  await open(page, SCREENS.goals);
  for (const name of THEME_NAMES) {
    const { menu, items } = await openThemeMenu(page);
    await items.filter({ hasText: name }).click();
    await expect(menu).toBeHidden();
    await openThemeMenu(page);
    await shot(page, `chosen-${name.toLowerCase().replace(" ", "-")}`);
    const seen = await items.evaluateAll((all) =>
      all.map((item) => ({
        name: item.textContent,
        role: item.getAttribute("role"),
        chosen: item.getAttribute("aria-checked"),
        checks: item.querySelectorAll("svg.lucide-check").length,
      })),
    );
    expect.soft(seen, `after ${name}`).toEqual(
      THEME_NAMES.map((each) => ({
        name: each,
        role: "menuitemradio",
        chosen: String(each === name),
        checks: each === name ? 1 : 0,
      })),
    );
    const weights = await items.evaluateAll((all) => all.map((item) => getComputedStyle(item).fontWeight));
    expect.soft(new Set(weights).size, `font weights after ${name}`).toBe(1);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }
});

for (const text of [100, 200]) {
  test(`F-050 the check mark of the chosen theme shows at 3:1 and covers nothing at ${text}% text`, async ({ page }) => {
    await open(page, SCREENS.goals);
    await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), text);
    const first = await openThemeMenu(page);
    await first.items.filter({ hasText: "Strawberry matcha" }).click();
    await expect(first.menu).toBeHidden();
    const { items } = await openThemeMenu(page);
    const chosen = items.filter({ hasText: "Strawberry matcha" });
    const check = chosen.locator("svg.lucide-check");
    await expect(check).toBeVisible({ timeout: 2000 });

    const gaps = await chosen.evaluate((item) => {
      const mark = item.querySelector("svg.lucide-check")!.getBoundingClientRect();
      const words = document.createRange();
      words.selectNodeContents(item.lastChild!);
      const others = [...item.querySelectorAll("svg:not(.lucide-check)"), words].map((each) => each.getBoundingClientRect());
      const box = item.getBoundingClientRect();
      return {
        beside: Math.min(...others.map((other) => Math.max(other.left - mark.right, mark.left - other.right))),
        inside: Math.min(mark.left - box.left, box.right - mark.right),
      };
    });
    expect.soft(gaps.beside, "px between the check mark and the icon or words").toBeGreaterThanOrEqual(4);
    expect.soft(gaps.inside, "px between the check mark and the item's edge").toBeGreaterThanOrEqual(4);

    const look = () =>
      check.evaluate((el) => {
        const { rgba, behind } = globalThis as unknown as typeof paint;
        return { color: rgba(getComputedStyle(el).color) as number[], layers: behind(el).layers as number[][] };
      });
    for (const theme of THEMES) {
      await wear(page, theme);
      for (const [state, item] of [["at rest", items.filter({ hasText: "System" })], ["under a mouse", chosen]] as const) {
        await item.hover();
        await expect(item).toBeFocused();
        await shot(page, `check-${theme}-${text}-${state.replaceAll(" ", "-")}`);
        expect.soft(contrastOf(await look()), `${theme}, ${state}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
}

for (const view of ["progress", "trends", "train", "exercise"] as const) {
  test(`F-022 every chart label on ${view} has the theme's grey and can be read`, async ({ page }) => {
    await open(page, SCREENS[view]);
    // Charts are still moving before this.
    await page.waitForTimeout(1200);
    const charts = page.locator("main [data-slot=chart]");
    expect(await charts.count(), "charts were seen").toBeGreaterThan(0);
    for (const theme of THEMES) {
      await wear(page, theme);
      await shot(page, `${view}-${theme}`, charts.first());
      const grey = await page.evaluate(() => {
        const { rgba } = globalThis as unknown as typeof paint;
        return rgba(getComputedStyle(document.documentElement).getPropertyValue("--muted-foreground")) as number[];
      });
      for (const [i, chart] of (await charts.all()).entries()) {
        const what = `${theme}, chart ${i + 1}`;
        const axis = chart.locator(".recharts-cartesian-axis-tick-value");
        expect.soft(await axis.count(), `${what}: axis labels were seen`).toBeGreaterThan(1);
        type Text = { text: string; color: number[]; layers: number[][] };
        const texts: Text[] = await page.evaluate(collectTexts, await chart.elementHandle());
        const faint = tooFaint(texts) as Text[];
        expect.soft(faint.map((t) => `"${t.text}" ${contrastOf(t).toFixed(2)}`), `${what}: too faint`).toEqual([]);
        const other = texts.filter(({ color }) => String(color) !== String(grey));
        expect.soft(other.map((t) => `"${t.text}" ${t.color}`), `${what}: not the theme's grey`).toEqual([]);
      }
    }
  });
}

test("F-195 a secondary button can be read under a mouse in every theme", async ({ page }) => {
  await open(page, SCREENS.log);
  const button = page.locator("main [data-slot=button][data-variant=secondary]").filter({ hasText: "My foods" });
  await button.hover();
  await expectReadable(page, "hover", button.locator("xpath=.."), /^My foods$/);
});
