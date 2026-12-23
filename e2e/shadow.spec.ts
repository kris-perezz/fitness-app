import { readdirSync, readFileSync } from "node:fs";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
const PICTURED = ["log", "recipe", "goals", "addsheet", "widesheet", "deleterecipeconfirm", "goalshint", "thememenu", "charttip", "weighin"];
const CARDS = ["log", "foods", "goals", "progress", "trends", "train", "workout", "exercise", "recipe", "recipes", "logmonth"];
const PHONE = { width: 390, height: 844 };

type View = { on: string; press?: ((page: Page) => ReturnType<Page["locator"]>)[]; size?: { width: number; height: number }; hover?: string };
const VIEWS: Record<string, View> = {
  ...Object.fromEntries(CARDS.map((on) => [on, { on }])),
  ...OVERLAYS,
  musclegroup: {
    on: "workout",
    press: [
      ...OVERLAYS.exercisepicker.press,
      (page: Page) => page.getByRole("button", { name: "Create an exercise" }),
      (page: Page) => page.getByRole("combobox").first(),
    ],
  },
  charttip: { on: "exercise", hover: "main .recharts-surface" },
  // From `md` up a sheet is a dialog in the middle of the screen.
  widesheet: { on: "log", press: OVERLAYS.addsheet.press, size: { width: 1024, height: 844 } },
};

/** Lowest first: each step has to look further off the page than the one before. */
const STEPS: [string, string][] = [
  // A card inside a card is part of that surface, so it stays flat.
  ["card", "[data-slot=card]:not([data-slot=card] *)"],
  ["menu", "[data-slot=dropdown-menu-content], [data-slot=select-content], [data-slot=popover-content], .recharts-tooltip-wrapper > div"],
  ["sheet", "[data-slot=drawer-content], [data-slot=alert-dialog-content]"],
];

type Cast = { step: string; what: string; blur: number; strength: number; up: number };

/** The soft shadows of every box of a known step. Rings have no blur, so they do not count. */
function collectShadows(steps: [string, string][]): Cast[] {
  return steps.flatMap(([step, selector]) =>
    [...document.querySelectorAll(selector)]
      .filter((el) => el.getBoundingClientRect().height > 0)
      .map((el) => {
        const layers = getComputedStyle(el)
          .boxShadow.split(/,\s*(?![^(]*\))/)
          .map((layer) => {
            const [, y = 0, blur = 0, spread = 0] = [...layer.matchAll(/(-?[\d.]+)px/g)].map((m) => +m[1]);
            const canvas = document.createElement("canvas").getContext("2d")!;
            canvas.fillStyle = layer.replace(/\s*-?[\d.]+px/g, "").trim();
            canvas.fillRect(0, 0, 1, 1);
            return { blur, strength: canvas.getImageData(0, 0, 1, 1).data[3] / 255, up: blur + spread - y };
          })
          .filter(({ blur, strength }) => blur > 0 && strength > 0);
        const most = (key: "blur" | "strength" | "up") => Math.max(0, ...layers.map((layer) => layer[key]));
        return { step, what: el.getAttribute("data-slot") ?? "chart tooltip", blur: most("blur"), strength: most("strength"), up: most("up") };
      }),
  );
}

async function readView(context: BrowserContext, name: string) {
  const { on, press = [], size = PHONE, hover } = VIEWS[name];
  const page = await context.newPage();
  await page.setViewportSize(size);
  await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  for (const target of press) await target(page).click();
  if (hover) await page.locator(hover).first().hover();
  await page.addStyleTag({ content: "*{transition:none!important}" });
  // Charts and sheets are still moving before this.
  await page.waitForTimeout(1200);

  const casts: Record<string, Cast[]> = {};
  for (const theme of THEMES) {
    await page.evaluate(
      ([all, wanted]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(wanted as string);
      },
      [THEMES, theme] as const,
    );
    casts[theme] = await page.evaluate(collectShadows, STEPS);
    if (PICTURED.includes(name)) await shot(page, `${name}-${theme}`);
  }
  await page.close();
  return casts;
}

test("F-013 cards have the smallest shadow, menus a medium one, sheets and dialogs the strongest", async ({ context }) => {
  test.slow();
  const read: Record<string, Cast[]>[] = [];
  const names = Object.keys(VIEWS);
  for (let from = 0; from < names.length; from += 7) {
    read.push(...(await Promise.all(names.slice(from, from + 7).map((name) => readView(context, name)))));
  }

  for (const theme of THEMES) {
    const casts = read.flatMap((view) => view[theme]);
    const kinds = [...new Set(casts.map(({ what }) => what))].sort();
    expect(kinds, `${theme}: every kind of surface was seen`).toEqual(
      ["alert-dialog-content", "card", "chart tooltip", "drawer-content", "dropdown-menu-content", "popover-content", "select-content"],
    );

    const [card, menu, sheet] = STEPS.map(([step]) => {
      const looks = casts.filter((cast) => cast.step === step).map(({ what, blur, strength }) => ({ what, look: `${blur}px at ${strength.toFixed(2)}`, blur, strength }));
      const different = [...new Set(looks.map(({ what, look }) => `${what} ${look}`))];
      expect.soft(new Set(looks.map(({ look }) => look)).size, `${theme}: one shadow for every ${step}, got ${different.join("; ")}`).toBe(1);
      return {
        least: { blur: Math.min(...looks.map((l) => l.blur)), strength: Math.min(...looks.map((l) => l.strength)) },
        most: { blur: Math.max(...looks.map((l) => l.blur)), strength: Math.max(...looks.map((l) => l.strength)) },
      };
    });
    expect.soft(card.least.blur, `${theme}: cards have a shadow`).toBeGreaterThan(0);
    for (const key of ["blur", "strength"] as const) {
      expect.soft(menu.least[key], `${theme}: menus above cards in ${key}`).toBeGreaterThan(card.most[key]);
      expect.soft(sheet.least[key], `${theme}: sheets above menus in ${key}`).toBeGreaterThan(menu.most[key]);
    }

    // A sheet stands on the bottom edge, so a shadow that only falls down is off the screen.
    const hidden = casts.filter(({ what, up }) => what === "drawer-content" && up < 16).map(({ up }) => `${up}px above`);
    expect.soft([...new Set(hidden)],`${theme}: the shadow of a sheet shows above its top edge`).toEqual([]);
  }
});

/** The widest visible line around a box, from its borders and its hard ring. */
function edgeLine(el: Element): number {
  const seen = (colour: string) => {
    const canvas = document.createElement("canvas").getContext("2d")!;
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    return canvas.getImageData(0, 0, 1, 1).data[3] > 0;
  };
  const style = getComputedStyle(el);
  const border = seen(style.borderTopColor) ? parseFloat(style.borderTopWidth) : 0;
  const rings = style.boxShadow.split(/,\s*(?![^(]*\))/).map((layer) => {
    const [, , blur = 0, spread = 0] = [...layer.matchAll(/(-?[\d.]+)px/g)].map((m) => +m[1]);
    return blur === 0 && seen(layer.replace(/\s*-?[\d.]+px/g, "").trim()) ? spread : 0;
  });
  return Math.max(border, ...rings);
}

test("F-013 everything that floats above the page has a line around it", async ({ context }) => {
  const floating = STEPS.slice(1).map(([, selector]) => selector).join(", ");
  for (const name of ["deleterecipeconfirm", "addsheet", "thememenu", "goalshint"]) {
    const { on, press = [] } = VIEWS[name];
    const page = await context.newPage();
    await page.setViewportSize(PHONE);
    await page.goto(SCREENS[on as keyof typeof SCREENS], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    for (const target of press) await target(page).click();
    await page.addStyleTag({ content: "*{transition:none!important}" });
    await page.waitForTimeout(1200);
    for (const theme of THEMES) {
      await page.evaluate(
        ([all, wanted]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(wanted as string);
        },
        [THEMES, theme] as const,
      );
      const line = await page.locator(floating).filter({ visible: true }).last().evaluate(edgeLine);
      expect.soft(line, `${name} in ${theme}`).toBeGreaterThanOrEqual(1);
    }
    await page.close();
  }
});

test("F-013 no component sets a shadow outside the three steps", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file));
  const found = files.flatMap((file) =>
    [...readFileSync(`src/${file}`, "utf8").matchAll(/(?<![\w-])shadow-(?!(?:sm|md|lg|none)(?![\w-]))[^\s"'`]+/g)].map(
      ([name]) => `${file.replaceAll("\\", "/")} ${name}`,
    ),
  );
  expect(found).toEqual([]);
});
