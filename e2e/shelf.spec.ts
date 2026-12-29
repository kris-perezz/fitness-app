import { test, expect, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

test("F-053 the list of saved foods has one name in its link, its heading and its browser tab", async ({ page }) => {
  await open(page, SCREENS.log);
  const link = page.locator("main a[href='/foods']");
  const name = (await link.innerText()).trim();
  await link.click();
  await expect(page).toHaveURL(/\/foods$/);
  await expect(page.locator("main:not([aria-busy]) h1")).toHaveText(name);
  await shot(page, "my-foods");
  await expect(page).toHaveTitle(`${name} · Jacked AF`);
});

/** Without a barcode, so that the server refuses to store it should it ever arrive. */
const PRODUCT = {
  id: "off_made-up",
  name: "Made-up crackers",
  aliases: [],
  basis: "per_100g",
  unit: "g",
  weight_unit: "g",
  grams_per_unit: null,
  kcal: 400,
  protein_g: 10,
  fat_g: 10,
  carb_g: 60,
  fiber_g: 4,
  sodium_mg: 600,
  sugar_g: null,
  micros: {},
  source: "off",
  barcode: null,
  verified: false,
};

/**
 * Answers a search and a barcode with a product no catalog has, and holds back each save until it is
 * told how to end. Input the server refuses is sent in place of the real one, so nothing is stored.
 */
async function offerProduct(page: Page) {
  const saves: ((how: "fail" | "save") => void)[] = [];
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const sent = route.request().postData() ?? "";
    let [input, refusal, answer]: [string, RegExp, object] = [
      '["c"]',
      /\{"status":"ok","hits":\[\]\}/,
      { status: "ok", hits: [{ barcode: "00000000", name: PRODUCT.name, kcal: 400, unit: "g" }] },
    ];
    if (sent.startsWith("[{")) {
      const how = await new Promise<"fail" | "save">((resolve) => saves.push(resolve));
      if (how === "fail") return route.abort();
      [input, refusal, answer] = [sent, /\{"error":"[^"]*"\}/, { error: null }];
    } else if (sent.includes("00000000")) {
      [input, refusal, answer] = ['["x"]', /\{"source":"error"[^}]*\}/, { source: "remote", food: PRODUCT, error: null }];
    }
    const response = await route.fetch({ postData: input });
    const body = await response.text();
    expect(body, "the refusal").toMatch(refusal);
    const headers = response.headers();
    delete headers["content-length"];
    delete headers["content-encoding"];
    return route.fulfill({ status: response.status(), headers, body: body.replace(refusal, JSON.stringify(answer)) });
  });
  return saves;
}

async function openShelf(page: Page) {
  await open(page, SCREENS.foods);
  for (const target of OVERLAYS.foodsave.press) await target(page).click();
  const sheet = OVERLAYS.foodsave.area(page);
  // The field takes the focus shortly after the sheet opens, which would undo a quicker press.
  await expect(sheet.getByPlaceholder("Search for a food")).toBeFocused();
  return sheet;
}

test("F-125 a food found by name shows that it is being saved to My foods and is sent once", async ({ page }) => {
  const saves = await offerProduct(page);
  const sheet = await openShelf(page);
  await sheet.getByPlaceholder("Search for a food").fill("crackers");
  await sheet.getByRole("button", { name: "Search Open Food Facts" }).press("Enter");
  const result = sheet.getByRole("button", { name: PRODUCT.name });
  await result.press("Enter");
  await expect.poll(() => saves.length).toBe(1);
  await page.waitForTimeout(500);
  await shot(page, "search-saving");
  await expect.soft(result.getByRole("status", { name: "Loading" }), "while it is saved").toBeVisible({ timeout: 1000 });
  await expect.soft(result, "while it is saved").toBeDisabled({ timeout: 1000 });
  await expect.soft(result, "the pressed result").toBeFocused({ timeout: 1000 });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);

  saves[0]("fail");
  await expect(page.getByText("No connection. Try again.")).toBeVisible();
  // Counted after the answer, because a second request leaves only once the first is done.
  await page.waitForTimeout(500);
  expect.soft(saves.length, "saves after a second press").toBe(1);
  await expect(result, "after it failed").toBeEnabled();
  await expect(result.getByRole("status"), "after it failed").toHaveCount(0);

  await result.press("Enter");
  await expect.poll(() => saves.length).toBe(2);
  saves[1]("save");
  await expect(page.getByText(`Saved ${PRODUCT.name}`)).toBeVisible();
  await expect(sheet).toHaveCount(0);
});

test("F-125 a scanned food says that it is being saved to My foods and can be tried again", async ({ page }) => {
  await page.addInitScript(() => {
    // The same on every PC, with or without a camera.
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("", "NotFoundError"));
  });
  const saves = await offerProduct(page);
  const sheet = await openShelf(page);
  await sheet.getByRole("button", { name: "Scan", exact: true }).click();
  await sheet.getByLabel("Barcode number").fill("00000000");
  await sheet.getByRole("button", { name: "Look up" }).press("Enter");
  await expect.poll(() => saves.length).toBe(1);
  await page.waitForTimeout(500);
  await shot(page, "scan-saving");
  const saving = sheet.getByText(`Saving ${PRODUCT.name}`);
  await expect.soft(saving, "while it is saved").toBeFocused({ timeout: 1000 });

  saves[0]("fail");
  await expect.soft(sheet.getByText("No connection. Try again."), "after it failed").toBeVisible({ timeout: 2000 });
  await page.waitForTimeout(500);
  await shot(page, "scan-failed");
  const again = sheet.getByRole("button", { name: "Try again" });
  await expect(again, "after it failed").toBeFocused({ timeout: 1000 });
  await again.press("Enter");
  await expect.poll(() => saves.length).toBe(2);
  saves[1]("save");
  await expect(page.getByText(`Saved ${PRODUCT.name}`)).toBeVisible();
  await expect(sheet).toHaveCount(0);
});

/** How far each badge in a list of foods stops short of the end of its row. */
function badgeEnds(page: Page, area: string) {
  return page.locator(`${area} li [data-slot=badge]`).filter({ visible: true }).evaluateAll((all) =>
    all.map((badge) => {
      const row = badge.closest("li")!.getBoundingClientRect();
      return Math.round((row.right - badge.getBoundingClientRect().right) * 10) / 10;
    }),
  );
}

for (const width of [390, 320, 1440]) {
  test(`F-071 the badges of My foods share one edge and the search is as wide as the list at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, SCREENS.foods);
    await shot(page, `foods-${width}`);
    const ends = await badgeEnds(page, "main");
    expect(ends.length, "badges").toBeGreaterThan(3);
    expect.soft([...new Set(ends)], "distances from the end of the row").toHaveLength(1);

    const edges = (el: Element) => {
      const { left, right } = el.getBoundingClientRect();
      return { left, right };
    };
    const card = await page.locator("main [data-slot=card]").first().evaluate(edges);
    expect.soft(await page.locator("main [data-slot=input-group]").evaluate(edges), "the search field").toEqual(card);
  });
}

for (const view of ["addsheet", "foodsave", "addingredient"] as const) {
  for (const width of [390, 320]) {
    test(`F-071 the badges of recent foods share one edge in ${view} at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await open(page, SCREENS[OVERLAYS[view].on as keyof typeof SCREENS]);
      for (const target of OVERLAYS[view].press) await target(page).click();
      await expect(OVERLAYS[view].area(page).locator("li [data-slot=badge]").first()).toBeVisible();
      await shot(page, `${view}-${width}`);
      const ends = await badgeEnds(page, "[role=dialog]");
      expect(ends.length, "badges").toBeGreaterThan(3);
      expect.soft([...new Set(ends)], "distances from the end of the row").toHaveLength(1);
    });
  }
}
