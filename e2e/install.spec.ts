import { test, expect } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

type InstallIcon = { src: string; sizes: string; purpose: string };

/** The real size of an icon, and how far its mark reaches from the middle, as a share of its width. */
async function drawn(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const pen = canvas.getContext("2d")!;
  pen.drawImage(image, 0, 0);
  const { data } = pen.getImageData(0, 0, width, height);
  let reach = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (Math.abs(data[at] - data[0]) > 40) reach = Math.max(reach, Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2));
    }
  }
  return { sizes: `${width}x${height}`, reach: reach / width };
}

test("F-165 the installed app has icons of 192 and 512 px whose mark survives a round crop", async ({ page }) => {
  await open(page, SCREENS.terms);
  const { icons } = (await (await page.request.get("/manifest.webmanifest")).json()) as { icons: InstallIcon[] };
  for (const purpose of ["any", "maskable"]) {
    const sizes = icons.filter((icon) => icon.purpose === purpose).map((icon) => icon.sizes).sort();
    expect.soft(sizes, purpose).toEqual(["192x192", "512x512"]);
  }
  for (const icon of icons) {
    const { sizes, reach } = await page.evaluate(drawn, icon.src);
    expect.soft(sizes, icon.src).toBe(icon.sizes);
    expect.soft(reach, `${icon.src}: a mark`).toBeGreaterThan(0.2);
    // The circle every launcher keeps is 80% of the icon wide.
    if (icon.purpose === "maskable") expect.soft(reach, `${icon.src}: inside the circle`).toBeLessThanOrEqual(0.4);
    await page.goto(icon.src);
    await shot(page, `icon-${icon.purpose}-${icon.sizes}`);
  }
});
