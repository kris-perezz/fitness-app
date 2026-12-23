import { readdirSync, readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { scanCode } from "../scripts/fix/measure/code.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

async function open(page: Page, screen: keyof typeof SCREENS) {
  await page.goto(SCREENS[screen], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.addStyleTag({ content: "*{transition:none!important}" });
}

const doubleText = (page: Page) => page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));

test("F-015 a switch grows with the text and keeps its thumb inside", async ({ page }) => {
  await open(page, "goals");
  const strict = page.getByRole("switch", { name: "Strict mode", exact: true });
  const measure = () =>
    strict.evaluate((track) => {
      const outer = track.getBoundingClientRect();
      const thumb = track.querySelector("[data-slot=switch-thumb]")!.getBoundingClientRect();
      return {
        width: outer.width,
        room: [thumb.left - outer.left, outer.right - thumb.right, thumb.top - outer.top, outer.bottom - thumb.bottom],
      };
    });

  await shot(page, "goals", strict);
  const { width } = await measure();
  await doubleText(page);
  await shot(page, "goals-200", strict);
  expect.soft((await measure()).width, "track width at 200% text").toBeCloseTo(width * 2, 0);
  for (const state of ["as saved", "switched"]) {
    const { room } = await measure();
    expect.soft(Math.min(...room), `${state}: room around the thumb`).toBeGreaterThanOrEqual(0);
    await strict.click();
  }
});

test("F-015 the grab handle of a sheet grows with the text", async ({ page }) => {
  await open(page, "log");
  for (const target of OVERLAYS.entrydrawer.press) await target(page).click();
  await OVERLAYS.entrydrawer.area(page).waitFor();
  await shot(page, "entrydrawer");
  const handle = page.locator("[data-vaul-handle]");
  const width = () => handle.evaluate((el) => parseFloat(getComputedStyle(el).width));
  const before = await width();
  await doubleText(page);
  expect(await width()).toBeCloseTo(before * 2, 0);
});

test("F-015 the grab handle is 4 px high, grows with the text and keeps its touch area", async ({ page }) => {
  await open(page, "log");
  for (const target of OVERLAYS.entrydrawer.press) await target(page).click();
  await OVERLAYS.entrydrawer.area(page).waitFor();
  const handle = page.locator("[data-vaul-handle]");
  const height = () => handle.evaluate((el) => parseFloat(getComputedStyle(el).height));
  expect.soft(await height(), "height").toBe(4);
  const touch = await handle.locator("[data-vaul-handle-hitarea]").evaluate((el) => {
    const { width, height } = getComputedStyle(el);
    return Math.min(parseFloat(width), parseFloat(height));
  });
  expect.soft(touch, "smallest side of the touch area").toBeGreaterThanOrEqual(44);
  await doubleText(page);
  expect.soft(await height(), "height at 200% text").toBe(8);
});

test("F-015 no class sets a fixed size without a reason", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => `src/${file.replaceAll("\\", "/")}`);
  const sources = Object.fromEntries(files.map((file) => [file, readFileSync(file, "utf8")]));
  const found: { where: string; what: string }[] = scanCode(sources)["COD-02"];
  expect(found.map(({ where, what }) => `${where} ${what}`)).toEqual([]);
});

test("F-016 no inline style sets a size", () => {
  const sizes = /\b(?:(?:min|max)?(?:width|height)|padding\w*|margin\w*|gap|fontSize|borderRadius)\b/i;
  const found = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => `src/${file.replaceAll("\\", "/")}`)
    // Generated images and the page shown without the layout have no stylesheet.
    .filter((file) => file.endsWith(".tsx") && !/global-error|dumbbell-icon/.test(file))
    .flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/style=\{\{([^}]*)\}\}/g)]
        .filter(([, body]) => sizes.test(body))
        .map(([style]) => `${file} ${style}`),
    );
  expect(found).toEqual([]);
});

test.describe("loading screens", () => {
  // Without scripts the page stays on the loading screen the server sends first.
  test.use({ javaScriptEnabled: false });

  test("F-016 the blocks of every loading screen grow with the text", async ({ page }) => {
    const names = [
      "log", "logmonth", "foods", "recipes", "recipe", "goals", "progress", "trends", "train", "workout", "exercise",
    ] as const;
    for (const name of names) {
      await page.goto(SCREENS[name]);
      const blocks = page.locator("main[aria-busy] > [data-slot=skeleton]");
      await blocks.first().waitFor();
      const heights = () => blocks.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().height));
      await shot(page, `${name}-loading`);
      const before = await heights();
      expect.soft(Math.min(...before), `${name}: smallest block`).toBeGreaterThan(16);
      await doubleText(page);
      expect.soft(await heights(), `${name}: heights at 200% text`).toEqual(before.map((height) => height * 2));
    }
  });
});
