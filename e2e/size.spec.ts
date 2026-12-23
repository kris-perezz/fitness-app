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

test("F-015 no class sets a fixed size without a reason", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => `src/${file.replaceAll("\\", "/")}`);
  const sources = Object.fromEntries(files.map((file) => [file, readFileSync(file, "utf8")]));
  const found: { where: string; what: string }[] = scanCode(sources)["COD-02"];
  expect(found.map(({ where, what }) => `${where} ${what}`)).toEqual([]);
});
