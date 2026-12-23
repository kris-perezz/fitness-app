import { readdirSync, readFileSync } from "node:fs";
import { test, expect, type BrowserContext } from "@playwright/test";
import { scanCode } from "../scripts/fix/measure/code.mjs";
import { collectTexts } from "../scripts/fix/measure/contrast.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { collectResized, lostWhenLarge } from "../scripts/fix/measure/resize.mjs";
import { offType, tooTiny } from "../scripts/fix/measure/scale.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const VIEWS = [...Object.keys(SCREENS), ...Object.keys(OVERLAYS)];
// Terms is left out because its contact address would be in the picture.
const PICTURED = ["log", "logmonth", "recipe", "goals", "progress", "trends", "train", "exercise", "privacy", "entrydrawer", "whichday"];

type Text = { size: number; text: string };
const list = (texts: Text[]) => texts.map(({ size, text }) => `${size}px ${text.replace(/\S+@\S+/, "(address)")}`);

test.beforeEach(async ({ context }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await context.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

async function checkView(context: BrowserContext, view: string) {
  const page = await context.newPage();
  const overlay = OVERLAYS[view as keyof typeof OVERLAYS];
  await page.goto(SCREENS[(overlay?.on ?? view) as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  for (const target of overlay?.press ?? []) await target(page).click();
  const opened = overlay ? overlay.area(page) : page.locator("html");
  await opened.waitFor();
  // Charts write their labels once they have drawn themselves.
  await page.waitForTimeout(1800);
  if (PICTURED.includes(view)) await shot(page, view);

  const area = await opened.elementHandle();
  const texts = await page.evaluate(collectTexts, area);
  expect.soft(texts.length, `${view}: texts`).toBeGreaterThan(0);
  expect.soft(list(offType(texts)), `${view}: off the scale`).toEqual([]);
  expect.soft(list(tooTiny(texts, view)), `${view}: too small`).toEqual([]);

  const resized = await area!.evaluate(collectResized, page.viewportSize()!.width);
  const fixed = lostWhenLarge(resized).filter(({ why }: { why: string }) => why === "fixed");
  expect.soft(fixed.map(({ name }: { name: string }) => name), `${view}: does not grow`).toEqual([]);
  await page.close();
}

// Several pages at once, because each one waits for its charts twice.
for (let from = 0; from < VIEWS.length; from += 7) {
  const views = VIEWS.slice(from, from + 7);
  const names = views.join(", ");
  test(`F-011 every text is on the type scale and grows with the text size: ${names}`, async ({ context }) => {
    await Promise.all(views.map((view) => checkView(context, view)));
  });
}

test("F-011 no class sets a font size of its own", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => `src/${file.replaceAll("\\", "/")}`);
  const sources = Object.fromEntries(files.map((file) => [file, readFileSync(file, "utf8")]));
  const found: { where: string; what: string }[] = scanCode(sources)["COD-03"];
  expect(found.map(({ where, what }) => `${where} ${what}`)).toEqual([]);
});
