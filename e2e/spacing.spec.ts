import { readdirSync, readFileSync } from "node:fs";
import { test, expect, type BrowserContext } from "@playwright/test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { collectBoxes, offGrid } from "../scripts/fix/measure/scale.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const VIEWS = [...Object.keys(SCREENS), ...Object.keys(OVERLAYS)];
const PICTURED = ["log", "foods", "recipe", "goals", "progress", "trends", "train", "workout", "exercise", "addsheet", "entrydrawer", "thememenu"];

type Wrong = { el: string; name: string; px: number };

test.beforeEach(async ({ context }) => {
  for (const helper of Object.values(shown)) {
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
  // Charts and sheets are still moving before this.
  await page.waitForTimeout(1800);
  if (PICTURED.includes(view)) await shot(page, view);

  const boxes = await page.evaluate(collectBoxes, await opened.elementHandle());
  expect.soft(boxes.length, `${view}: boxes`).toBeGreaterThan(0);
  const wrong = (offGrid(boxes) as Wrong[]).map(({ el, name, px }) => `${px}px ${el} ${name}`);
  expect.soft([...new Set(wrong)], `${view}: off the 4 px grid`).toEqual([]);
  await page.close();
}

// Several pages at once, because each one waits for its charts.
for (let from = 0; from < VIEWS.length; from += 7) {
  const views = VIEWS.slice(from, from + 7);
  const names = views.join(", ");
  test(`F-007 every padding, margin and gap is on the 4 px grid: ${names}`, async ({ context }) => {
    await Promise.all(views.map((view) => checkView(context, view)));
  });
}

test("F-007 no class sets a spacing of 6, 10 or 14 px", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file));
  const found = files.flatMap((file) =>
    readFileSync(`src/${file}`, "utf8")
      .split("\n")
      .flatMap((line, index) =>
        [...line.matchAll(/(?<=[\s:"'`!])-?(?:[pm][trblxyse]?|gap(?:-[xy])?|space-[xy])-[123]\.5(?!\d)/g)].map(
          ([what]) => `${file.replaceAll("\\", "/")}:${index + 1} ${what}`,
        ),
      ),
  );
  expect(found).toEqual([]);
});
