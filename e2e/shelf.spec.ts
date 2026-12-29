import { test, expect } from "./test";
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
