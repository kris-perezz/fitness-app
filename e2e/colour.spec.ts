import { readdirSync, readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { scanCode } from "../scripts/fix/measure/code.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];

type Painted = { selector: string; property: "backgroundColor" | "borderTopColor" | "color" | "filter"; token: string };
type View = { on: string; press?: ((page: Page) => ReturnType<Page["locator"]>)[]; hover?: string; painted?: Painted[] };
const VIEWS: Record<string, View> = {
  scan: {
    on: "log",
    press: [...OVERLAYS.addsheet.press, (page: Page) => page.getByRole("button", { name: "Scan", exact: true })],
    painted: [
      { selector: "[data-slot=drawer-overlay]", property: "backgroundColor", token: "--backdrop" },
      { selector: "div:has(> video)", property: "backgroundColor", token: "--camera" },
      { selector: "video + div", property: "borderTopColor", token: "--camera-foreground" },
      { selector: "video ~ div:has(svg)", property: "backgroundColor", token: "--camera" },
      { selector: "video ~ div svg", property: "color", token: "--camera-foreground" },
    ],
  },
  deleterecipeconfirm: {
    ...OVERLAYS.deleterecipeconfirm,
    painted: [{ selector: "[data-slot=alert-dialog-overlay]", property: "backgroundColor", token: "--backdrop" }],
  },
  goals: { on: "goals", painted: [{ selector: "[data-slot=slider-thumb]", property: "backgroundColor", token: "--slider-thumb" }] },
  logmonth: { on: "logmonth", painted: [{ selector: "circle[style*=filter]", property: "filter", token: "--macro-edge" }] },
  progress: { on: "progress" },
  trends: { on: "trends" },
  // Hovering draws the active dots and the cursor line as well.
  exercise: { on: "exercise", hover: "main .recharts-surface" },
};

async function open(page: Page, name: string) {
  const { on, press = [], hover } = VIEWS[name];
  // A camera that never answers keeps the scanner on its first step.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: () => new Promise(() => {}) } });
  });
  await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  for (const target of press) await target(page).click();
  if (hover) await page.locator(hover).first().hover();
  await page.addStyleTag({ content: "*{transition:none!important}" });
  // Charts and sheets are still moving before this.
  await page.waitForTimeout(1200);
}

/** The colour as painted now, and again once the theme's variable holds another one. */
function readPainted({ selector, property, token }: Painted) {
  const el = document.querySelector(selector);
  if (!el) return null;
  const root = document.documentElement.style;
  const before = getComputedStyle(el)[property];
  root.setProperty(token, "rgb(12 200 34)");
  const after = getComputedStyle(el)[property];
  root.removeProperty(token);
  return { before, after };
}

/** Every line in a chart that still has the white or grey the chart library draws by itself. */
function collectLibraryStrokes() {
  const lines = [...document.querySelectorAll("[data-slot=chart] svg *")];
  const own = lines.filter((el) => ["rgb(204, 204, 204)", "rgb(255, 255, 255)"].includes(getComputedStyle(el).stroke));
  return { lines: lines.length, own: own.map((el) => el.getAttribute("class") ?? el.tagName) };
}

test("F-014 the backdrop, slider, camera, ring and chart colours come from the theme", async ({ context }) => {
  await Promise.all(
    Object.entries(VIEWS).map(async ([name, { painted = [] }]) => {
      const page = await context.newPage();
      await open(page, name);
      for (const theme of THEMES) {
        await page.evaluate(
          ([all, wanted]) => {
            document.documentElement.classList.remove(...all);
            document.documentElement.classList.add(wanted as string);
          },
          [THEMES, theme] as const,
        );
        for (const mark of painted) {
          const what = `${name} ${theme}: ${mark.selector}`;
          const read = await page.evaluate(readPainted, mark);
          expect.soft(read, `${what} is on screen`).not.toBeNull();
          expect.soft(read?.after, `${what} follows ${mark.token}`).not.toBe(read?.before);
        }
        if (painted.length === 0) {
          const { lines, own } = await page.evaluate(collectLibraryStrokes);
          expect.soft(lines, `${name} ${theme}: charts were seen`).toBeGreaterThan(0);
          expect.soft(own, `${name} ${theme}: drawn in the chart library's own colour`).toEqual([]);
        }
        await shot(page, `${name}-${theme}`);
      }
      await page.close();
    }),
  );
});

test("F-014 no component names a colour outside the theme", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file));
  const sources = Object.fromEntries(
    files.map((file) => [`src/${file.replaceAll("\\", "/")}`, readFileSync(`src/${file}`, "utf8")]),
  );
  const found = scanCode(sources)["COD-01"] as { where: string; what: string }[];
  expect(found.map(({ where, what }) => `${where} ${what}`)).toEqual([]);
});
