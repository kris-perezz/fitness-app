import type { Locator, Page } from "@playwright/test";

/** One white pixel, the smallest photo the app can open. */
const PHOTO = {
  name: "photo.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
    "base64",
  ),
};

export async function upload(page: Page, sheet: Locator, how: "key" | "tap") {
  const button = sheet.getByRole("button", { name: "Upload" });
  const chooser = page.waitForEvent("filechooser");
  await (how === "key" ? button.press("Enter") : button.click());
  await (await chooser).setFiles(PHOTO);
}

/** Made up, because reading a real label costs money. */
export async function answerLabel(page: Page) {
  const macros = { kcal: 200, protein_g: 10, fat_g: 8, carb_g: 22, fiber_g: 2, sodium_mg: 300, sugar_g: null };
  const draft = {
    ...macros,
    name: "Made-up crackers",
    basis: "per_100g",
    unit: "g",
    weight_unit: "g",
    grams_per_unit: 50,
    micros: {},
    verified: true,
  };
  await page.route("**/api/label", (route) =>
    route.fulfill({ json: { status: "found", draft, printed: null, warning: null } }),
  );
}
