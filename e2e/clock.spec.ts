import { readdirSync, readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { SEED_TODAY } from "../scripts/fix/seed-data.mjs";

test("F-197 the server and the browser are on the last day of the test data", async ({ page }) => {
  await page.goto("/log", { waitUntil: "networkidle" });
  await expect(page.locator("main:not([aria-busy])")).toBeVisible();
  // The server picks the day Food opens on, and no day after the last one has any food.
  await expect.soft(page.locator("main li button.text-left").first(), "the server's day has food").toBeVisible();

  const { day, zone, real } = await page.evaluate(() => ({
    day: new Date().toLocaleDateString("en-CA"),
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    real: Date.now(),
  }));
  expect.soft(day, "the browser's day").toBe(SEED_TODAY);
  expect.soft(zone, "the browser's time zone").toBe("America/Edmonton");
  // Sign-in tokens expire by this clock, so it has to stay real.
  expect.soft(Math.abs(real - Date.now()), "Date.now() stays real").toBeLessThan(60_000);
});

test("F-197 every browser spec uses the shared clock", () => {
  const direct = readdirSync("e2e")
    .filter((file) => /\.(spec|setup)\.ts$/.test(file) && !file.startsWith("zz-"))
    .filter((file) => /import (?!type)[^;]*from "@playwright\/test"/.test(readFileSync(`e2e/${file}`, "utf8")));
  expect(direct, "specs that import the test function past e2e/test.ts").toEqual([]);
});
