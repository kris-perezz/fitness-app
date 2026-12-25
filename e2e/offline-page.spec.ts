import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

const failed = (page: Page) => page.getByRole("heading", { name: "Couldn't load this page" });
const again = (page: Page) => page.getByRole("button", { name: "Try again" });

/** Opens a page and waits until the app can answer for a lost connection. */
async function openReady(page: Page, path: string) {
  await open(page, path);
  const ready = page.evaluate(() => navigator.serviceWorker.ready.then(() => true)).catch(() => false);
  await Promise.race([ready, page.waitForTimeout(3000)]);
}

/** The browser's own error page counts as a failed load, which must not end the test before its check. */
const reload = (page: Page) => page.reload().catch(() => {});

for (const view of ["log", "progress", "train", "workout", "recipe", "privacy"] as const) {
  test(`F-034 reloading ${view} offline shows a page of the app, which gives way when the connection is back`, async ({ page, context }) => {
    await openReady(page, SCREENS[view]);
    await context.setOffline(true);
    await reload(page);
    await shot(page, view);
    await expect(failed(page), "the app's own page").toBeVisible({ timeout: 3000 });
    expect(new URL(page.url()).pathname, "the address").toBe(SCREENS[view]);

    await context.setOffline(false);
    await expect(failed(page), "once the connection is back").toHaveCount(0);
    await expect(page.locator("main:not([aria-busy])"), "the page itself").toBeVisible();
    expect(new URL(page.url()).pathname, "the address").toBe(SCREENS[view]);
  });
}

for (const by of ["tap", "keyboard"] as const) {
  test(`F-251 a finished workout opened offline by ${by} leaves Train open and says why, and opens with the connection`, async ({ page, context }) => {
    await openReady(page, "/train");
    await page.locator("main").evaluate((el) => void (el.dataset.kept = "yes"));
    const workout = page.locator("main a[href^='/train/']").last();
    const path = await workout.getAttribute("href");
    const go = () => (by === "tap" ? workout.click() : workout.press("Enter"));

    await context.setOffline(true);
    await go();
    // A page that crashes tries again after a second, and only then gives way.
    await page.waitForTimeout(2000);
    await shot(page, `train-workout-${by}`);
    await expect(page.locator("main[data-kept]"), "the screen").toBeVisible({ timeout: 1000 });
    expect(new URL(page.url()).pathname, "the address").toBe("/train");
    await expect(page.getByText("That page can't load while you're offline."), "the message").toBeInViewport({ ratio: 1, timeout: 1000 });
    await expect(workout, "the focus").toBeFocused();

    await context.setOffline(false);
    await go();
    await expect(page, "with the connection").toHaveURL(new RegExp(`${path}$`));
    await expect(failed(page)).toHaveCount(0);
    await expect(page.locator("main:not([aria-busy], [data-kept])"), "the workout").toBeVisible();
    expect(new URL(page.url()).pathname).toBe(path);
  });
}

test("F-034 Try again works when the browser does not say that the connection is back", async ({ page, context }) => {
  // Registered before the page's own listener, so the page never hears it.
  await page.addInitScript(() => window.addEventListener("online", (e) => e.stopImmediatePropagation()));
  await openReady(page, "/train");
  await context.setOffline(true);
  await reload(page);
  await expect(failed(page), "the app's own page").toBeVisible({ timeout: 3000 });
  await again(page).press("Enter");
  await page.waitForTimeout(1000);
  await expect(failed(page), "after trying without a connection").toBeVisible();

  await context.setOffline(false);
  await page.waitForTimeout(1000);
  await expect(failed(page), "nobody told the page").toBeVisible();
  await again(page).press("Enter");
  await expect(failed(page)).toHaveCount(0);
  await expect(page.locator("main:not([aria-busy])")).toBeVisible();
});

for (const theme of ["dark", "light", "strawberry-matcha"]) {
  test(`F-034 the offline page has the colours of ${theme}, a full-size button and room for large text`, async ({ page, context }) => {
    await page.addInitScript((name) => localStorage.setItem("theme", name), theme);
    await openReady(page, "/train");
    // As painted: the same colour is written differently in the two stylesheets.
    const colours = () =>
      page.evaluate(() => {
        const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const painted = (colour: string) => {
          paint.clearRect(0, 0, 1, 1);
          paint.fillStyle = colour;
          paint.fillRect(0, 0, 1, 1);
          return [...paint.getImageData(0, 0, 1, 1).data];
        };
        const [body, root] = [document.body, document.documentElement].map((el) => getComputedStyle(el));
        // Strawberry leaves the body clear, for the pink that drifts behind it.
        const ground = painted(body.backgroundColor)[3] === 0 ? root.backgroundColor : body.backgroundColor;
        return { ground: painted(ground), text: painted(body.color) };
      });
    const app = await colours();
    await context.setOffline(true);
    await reload(page);
    await expect(failed(page), "the app's own page").toBeVisible({ timeout: 3000 });
    expect(await colours()).toEqual(app);
    await shot(page, `train-${theme}`);

    expect((await again(page).boundingBox())!.height, "height of the button").toBeGreaterThanOrEqual(44);
    await page.keyboard.press("Tab");
    await expect(again(page)).toBeFocused();
    await expect(again(page), "a mark for the focus").toHaveCSS("outline-style", "solid");
    await shot(page, `train-${theme}-focus`);

    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    const [content, room] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(content, "nothing slides sideways").toBeLessThanOrEqual(room);
    await again(page).scrollIntoViewIfNeeded();
    await expect(again(page)).toBeInViewport({ ratio: 1 });
    await shot(page, `train-${theme}-200`);
  });
}

test("F-034 the browser keeps no page or answer of the app for offline use", async ({ page }) => {
  await openReady(page, "/log");
  await openReady(page, "/train");
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null), "the worker is in charge").toBe(true);
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
});

test("F-034 a visitor who is not signed in gets the worker too, and not the sign-in page", async ({ page, context }) => {
  await context.clearCookies();
  const answer = await page.request.get("/sw.js", { maxRedirects: 0 });
  expect(answer.status()).toBe(200);
  expect(answer.headers()["content-type"]).toContain("javascript");
});
