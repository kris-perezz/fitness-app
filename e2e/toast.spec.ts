import { test, expect, type Page } from "@playwright/test";
import { collectTexts } from "../scripts/fix/measure/contrast.mjs";
import { collectFocus, unseen } from "../scripts/fix/measure/marks.mjs";
import { MESSAGES } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { collectResized, lostWhenLarge } from "../scripts/fix/measure/resize.mjs";
import { collectBoxes, offGrid, offRadius, offType } from "../scripts/fix/measure/scale.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];

test.beforeEach(async ({ context }) => {
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await context.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
  await context.route("**/*", (route) =>
    ["GET", "HEAD", "OPTIONS"].includes(route.request().method()) ? route.continue() : route.abort(),
  );
});

// The weigh-in behind the message must survive the test, and closing the page would delete it.
test.afterEach(async ({ page }) => {
  const undo = MESSAGES.toast.undo(page);
  if (await undo.isVisible()) await undo.click();
});

async function openMessage(page: Page, textSize = "100%") {
  const { on, press, area } = MESSAGES.toast;
  await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  await page.evaluate((size) => void (document.documentElement.style.fontSize = size), textSize);
  for (const target of press) await target(page).click();
  // The message slides in while the sheet slides out.
  await page.waitForTimeout(600);
  return area(page);
}

test("F-192 a pop-up message and its Undo button show their focus at 3:1", async ({ page }) => {
  const message = await openMessage(page);
  const area = await message.elementHandle();
  // The browser shows focus only after a key press.
  await page.keyboard.press("Tab");
  for (const theme of THEMES) {
    await page.evaluate(
      ([all, name]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(name as string);
      },
      [THEMES, theme] as const,
    );
    await message.getByRole("button", { name: "Undo" }).focus();
    await shot(page, `toast-${theme}`);
    const stops: { el: string; name: string }[] = await page.evaluate(collectFocus, area);
    expect.soft(stops.map(({ el }) => el), `${theme}: Tab stops`).toEqual(["li", "button"]);
    const hidden: { el: string; name: string }[] = unseen(stops);
    expect.soft(hidden.map(({ el, name }) => `${el} "${name}"`), theme).toEqual([]);
  }
});

test("F-192 a pop-up message keeps to the type, spacing and corner scales and grows with the text", async ({ page }) => {
  const message = await openMessage(page);
  const area = (await message.elementHandle())!;

  const texts = await page.evaluate(collectTexts, area);
  const sizes = (offType(texts) as { size: number; text: string }[]).map(({ size, text }) => `${size}px ${text}`);
  expect.soft(texts.length, "texts").toBe(2);
  expect.soft(sizes, "off the type scale").toEqual([]);
  const boxes = await page.evaluate(collectBoxes, area);
  const spacing = (offGrid(boxes) as { el: string; px: number }[]).map(({ el, px }) => `${px}px ${el}`);
  expect.soft(spacing, "off the 4 px grid").toEqual([]);
  const corners = (offRadius(boxes) as { el: string; radii: string[] }[]).map(({ el, radii }) => `${radii} ${el}`);
  expect.soft(corners, "off the radius scale").toEqual([]);

  const resized = await area.evaluate(collectResized, page.viewportSize()!.width);
  const lost = (lostWhenLarge(resized) as { name: string; why: string }[]).map(({ name, why }) => `${why} ${name}`);
  expect.soft(lost, "at 200% text").toEqual([]);
});

for (const textSize of ["100%", "200%"]) {
  test(`F-192 Undo is at least 44 by 44 px, on screen, and brings the row back at ${textSize} text`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const message = await openMessage(page, textSize);
    await shot(page, `toast-360-${textSize.replace("%", "")}`);
    const undo = message.getByRole("button", { name: "Undo" });
    const box = (await undo.boundingBox())!;
    const around = (await message.boundingBox())!;
    expect.soft(box.width, "width").toBeGreaterThanOrEqual(44);
    expect.soft(box.height, "height").toBeGreaterThanOrEqual(44);
    expect.soft(box.x + box.width, "right side inside the message").toBeLessThanOrEqual(around.x + around.width);
    expect.soft(box.y + box.height, "bottom inside the message").toBeLessThanOrEqual(around.y + around.height);
    expect.soft(around.x + around.width, "message inside the screen").toBeLessThanOrEqual(360);

    const day = (await message.locator("[data-title]").innerText()).replace("Deleted ", "");
    const row = page.getByRole("button", { name: `Edit ${day}` });
    await expect(row).toHaveCount(0);
    await undo.click();
    await expect(message).toBeHidden();
    await expect(row).toHaveCount(1);
  });
}
