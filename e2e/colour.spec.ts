import { readdirSync, readFileSync } from "node:fs";
import { test, expect, type Page } from "./test";
import { scanCode } from "../scripts/fix/measure/code.mjs";
import { contrastOf } from "../scripts/fix/measure/contrast.mjs";
import { collectShapes } from "../scripts/fix/measure/marks.mjs";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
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

async function open(page: Page, name: string, views = VIEWS) {
  const { on, press = [], hover } = views[name];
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

/** Every named theme colour as the sRGB value on screen, and the calendar's Calories dot and arcs. */
function readCalories(tokens: string[]) {
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const painted = (css: string) => {
    canvas.fillStyle = css;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data];
  };
  const theme = getComputedStyle(document.documentElement);
  const dot = getComputedStyle(document.querySelector("main .bg-macro-calories")!).backgroundColor;
  const arcs = [...document.querySelectorAll("[data-day] circle")].map((arc) => painted(getComputedStyle(arc).stroke));
  return {
    dot: painted(dot),
    arcs: arcs.filter((arc) => arc.join() === painted(dot).join()).length,
    others: tokens.map((token) => ({ token, color: painted(theme.getPropertyValue(token)) })),
  };
}

/** OKLab, where the distance between two colours follows how different they look. */
function oklab(color: number[]) {
  const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

test("F-014 the grab handle of a sheet follows the theme and shows at 3:1", async ({ page }) => {
  for (const helper of Object.values(paint)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  await page.goto(SCREENS.log, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
  for (const target of OVERLAYS.entrydrawer.press) await target(page).click();
  await OVERLAYS.entrydrawer.area(page).waitFor();
  await page.addStyleTag({ content: "*{transition:none!important}" });
  const selector = "[data-vaul-handle]";
  for (const theme of THEMES) {
    await page.evaluate(
      ([all, wanted]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(wanted as string);
      },
      [THEMES, theme] as const,
    );
    await shot(page, `entrydrawer-${theme}`);
    const fills = await page.locator(selector).evaluate((el) => {
      type Fill = { color: number[]; layers: number[][] };
      return (globalThis as unknown as { fillOf: (el: Element) => Fill[] }).fillOf(el);
    });
    const contrast = Math.max(0, ...fills.map((fill) => contrastOf(fill)));
    expect.soft(contrast, `${theme}: handle against the sheet`).toBeGreaterThanOrEqual(3);
    const mark: Painted = { selector, property: "backgroundColor", token: "--muted-foreground" };
    const read = await page.evaluate(readPainted, mark);
    expect.soft(read?.after, `${theme}: handle follows ${mark.token}`).not.toBe(read?.before);
  }
});

test("F-190 the Calories ring is orange, apart from the red of deleting and every other ring", async ({ page }) => {
  const apart = ["--destructive", "--warning", "--macro-protein", "--macro-carbs", "--macro-fat"];
  await open(page, "logmonth");
  for (const theme of THEMES) {
    await page.evaluate(
      ([all, wanted]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(wanted as string);
      },
      [THEMES, theme] as const,
    );
    await shot(page, `logmonth-${theme}`);
    const { dot, arcs, others } = await page.evaluate(readCalories, [...apart, "--card"]);
    const [lightness, a, b] = oklab(dot);
    const hue = (Math.atan2(b, a) * 180) / Math.PI;
    // Red ends below this range and amber starts above it.
    expect.soft(hue, `${theme}: hue`).toBeGreaterThan(38);
    expect.soft(hue, `${theme}: hue`).toBeLessThan(60);
    expect.soft(arcs, `${theme}: arcs in the legend's colour`).toBeGreaterThan(0);
    for (const { token, color } of others) {
      if (token === "--card") {
        const ratio = contrastOf({ color: [...dot.slice(0, 3), 1], layers: [[...color.slice(0, 3), 1]] });
        expect.soft(ratio, `${theme}: contrast with the card`).toBeGreaterThanOrEqual(3);
        continue;
      }
      const [l2, a2, b2] = oklab(color);
      expect.soft(Math.hypot(lightness - l2, a - a2, b - b2), `${theme}: distance from ${token}`).toBeGreaterThan(0.08);
    }
  }
});

/** Runs in the page with paint.mjs. How each bar of a chart is painted, from the first day to the last. */
function readBars(chart: Element) {
  const { rgba, behind } = globalThis as unknown as {
    rgba: (css: string) => number[];
    behind: (el: Element) => { layers: number[][]; opacity: number };
  };
  return [...chart.querySelectorAll(".recharts-bar-rectangle path")].map((bar) => {
    const cs = getComputedStyle(bar);
    const { layers } = behind(chart);
    const paint = (css: string, alpha: string) => {
      if (css === "none") return { color: [0, 0, 0, 0], layers };
      const [r, g, b, a] = rgba(css);
      return { color: [r, g, b, a * +alpha * behind(bar).opacity], layers };
    };
    return { fill: paint(cs.fill, cs.fillOpacity), edge: paint(cs.stroke, cs.strokeOpacity) };
  });
}

test("F-018 today's bar on Trends is outlined, as its caption says, in every theme", async ({ page }) => {
  for (const helper of Object.values(paint)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  await open(page, "trends");
  for (const theme of THEMES) {
    await page.evaluate(
      ([all, wanted]) => {
        document.documentElement.classList.remove(...all);
        document.documentElement.classList.add(wanted as string);
      },
      [THEMES, theme] as const,
    );
    await shot(page, `trends-${theme}`);
    for (const title of ["Daily calories", "Daily protein"]) {
      const what = `${theme}: ${title}`;
      const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: title }) });
      const notes = (await card.locator("p").allInnerTexts()).join(" · ");
      expect.soft(notes, what).toContain("Outlined bar is today so far");
      // The bars are light in one theme and dark in another.
      expect.soft(notes, what).not.toMatch(/light|dark|fade/i);

      const bars = await card.locator("[data-slot=chart]").evaluate(readBars);
      expect.soft(bars.length, `${what}: bars`).toBeGreaterThan(5);
      const today = bars[bars.length - 1];
      expect.soft(today.fill.color[3], `${what}: today is hollow`).toBe(0);
      expect.soft(contrastOf(today.edge), `${what}: today's outline against the card`).toBeGreaterThanOrEqual(3);
      const past = bars.slice(0, -1).filter(({ fill, edge }) => edge.color[3] > 0 || contrastOf(fill) < 3);
      expect.soft(past.length, `${what}: earlier days that are not solid`).toBe(0);
    }
  }
});

const DELETING: Record<string, View> = {
  recipe: { on: "recipe" },
  workout: { on: "workout" },
  setform: { on: "workout", press: [(page) => page.getByRole("button", { name: "Edit set 1" }).first()] },
  weighin: { on: "progress", press: OVERLAYS.weighin.press },
  entrydrawer: { on: "log", press: OVERLAYS.entrydrawer.press },
  editfood: { on: "foods", press: [(page) => page.getByRole("button", { name: /^Plain Greek yogurt/ }).first()] },
  goals: { on: "goals" },
};

/** Every button that deletes something, and the ones that are not in the theme's red. */
function readDeleting() {
  const probe = document.body.appendChild(document.createElement("i"));
  probe.style.color = "var(--destructive)";
  const red = getComputedStyle(probe).color;
  probe.remove();
  const name = (el: Element) => el.getAttribute("aria-label") ?? el.textContent!.trim();
  const all = [...document.querySelectorAll("button")].filter(
    (el) => el.offsetWidth > 0 && (/^(Delete|Remove)\b/.test(name(el)) || el.querySelector("svg.lucide-trash-2")),
  );
  const colour = (el: Element) => getComputedStyle(el.querySelector("svg") ?? el).color;
  return { names: all.map(name), other: all.filter((el) => colour(el) !== red).map(name) };
}

test("F-090 every button that deletes something is red, in every theme", async ({ context }) => {
  await Promise.all(
    Object.keys(DELETING).map(async (name) => {
      const page = await context.newPage();
      await open(page, name, DELETING);
      // Under the pointer the red is deeper.
      await page.mouse.move(0, 0);
      for (const theme of THEMES) {
        await page.evaluate(
          ([all, wanted]) => {
            document.documentElement.classList.remove(...all);
            document.documentElement.classList.add(wanted as string);
          },
          [THEMES, theme] as const,
        );
        const { names, other } = await page.evaluate(readDeleting);
        expect.soft(names.length, `${name} ${theme}: buttons that delete`).toBeGreaterThan(0);
        expect.soft(other, `${name} ${theme}: not red`).toEqual([]);
        const removing = name === "recipe" || name === "workout";
        const subject = page.locator("main").getByRole("button", { name: /^Remove / }).first();
        await shot(page, `${name}-${theme}`, removing ? subject : undefined);
      }
      await page.close();
    }),
  );
});

/** Every screen that belongs to a tab, and that tab. A missing page lights none. */
const TAB_OF: Partial<Record<keyof typeof SCREENS, string>> = {
  log: "Food",
  logmonth: "Food",
  foods: "Food",
  recipes: "Food",
  recipe: "Food",
  trends: "Food",
  train: "Train",
  workout: "Train",
  exercise: "Train",
  progress: "Progress",
  goals: "Profile",
  privacy: "Profile",
  terms: "Profile",
};

/** Runs in the page with paint.mjs. The filled shapes inside each tab, and its icon, each with what lies behind it. */
function readTabs(list: Element) {
  type Fill = { color: number[]; layers: number[][] };
  const { rgba, behind, fillOf } = globalThis as unknown as {
    rgba: (css: string) => number[];
    behind: (el: Element) => { layers: number[][]; opacity: number };
    fillOf: (el: Element) => Fill[];
  };
  return {
    height: list.getBoundingClientRect().height,
    tabs: [...list.querySelectorAll("a")].map((tab) => {
      const own = tab.getBoundingClientRect();
      const marks = [tab, ...tab.querySelectorAll("*")].flatMap((el) => {
        const box = el.getBoundingClientRect();
        const drawn = ["::before", "::after"].flatMap((part) => {
          const cs = getComputedStyle(el, part);
          if (cs.content === "none") return [];
          const area = parseFloat(cs.width) * parseFloat(cs.height);
          return [{ color: rgba(cs.backgroundColor), layers: behind(el).layers, area, inside: true }];
        });
        const inside = box.left >= own.left - 0.5 && box.right <= own.right + 0.5 && box.top >= own.top - 0.5 && box.bottom <= own.bottom + 0.5;
        return [...fillOf(el).map(({ color, layers }) => ({ color, layers, area: box.width * box.height, inside })), ...drawn];
      });
      const icon = tab.querySelector("svg")!;
      return {
        name: tab.textContent!.trim(),
        current: tab.getAttribute("aria-current") === "page",
        marks,
        icon: { color: rgba(getComputedStyle(icon).color), layers: behind(icon).layers },
      };
    }),
  };
}

for (const { where, width, height, text, list } of [
  { where: "the phone bar", width: 390, height: 844, text: 1, list: "nav-bar" },
  { where: "the phone bar at 200% text", width: 320, height: 640, text: 2, list: "nav-bar" },
  { where: "the desktop rail", width: 1024, height: 768, text: 1, list: "nav-rail" },
]) {
  test(`F-097 a filled shape marks the selected tab in ${where}, in every theme`, async ({ context }) => {
    await Promise.all(
      Object.entries(TAB_OF).map(async ([name, tab]) => {
        const page = await context.newPage();
        for (const helper of Object.values(paint)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
        await page.setViewportSize({ width, height });
        await open(page, name, { [name]: { on: name } });
        await page.evaluate((size) => void (document.documentElement.style.fontSize = size), `${text * 100}%`);
        for (const theme of THEMES) {
          const what = `${name} ${theme}`;
          await page.evaluate(
            ([all, wanted]) => {
              document.documentElement.classList.remove(...all);
              document.documentElement.classList.add(wanted as string);
            },
            [THEMES, theme] as const,
          );
          const read = await page.locator(`[data-slot=${list}]`).evaluate(readTabs);
          const clear = (mark: { color: number[]; layers: number[][]; area: number }) =>
            mark.area >= 300 * text * text && contrastOf(mark) >= 3;
          const marked = read.tabs.filter(({ marks }) => marks.some(clear)).map((one) => one.name);
          expect.soft(marked, `${what}: tabs with a clear mark`).toEqual([tab]);
          expect.soft(read.tabs.filter((one) => one.current).map((one) => one.name), `${what}: current page`).toEqual([tab]);
          const outside = read.tabs.filter(({ marks }) => marks.some((mark) => !mark.inside)).map((one) => one.name);
          expect.soft(outside, `${what}: marks that leave their tab`).toEqual([]);
          const faint = read.tabs.filter(({ icon }) => contrastOf(icon) < 3).map((one) => one.name);
          expect.soft(faint, `${what}: icons under 3:1`).toEqual([]);
          // The end of every page keeps room for a bar of this height.
          if (list === "nav-bar") expect.soft(read.height, `${what}: height of the bar`).toBeLessThanOrEqual(64 * text + 1.5);
          if (["log", "progress"].includes(name)) await shot(page, `${name}-${width}-${theme}`);
        }
        await page.close();
      }),
    );
  });
}

const wear = (page: Page, theme: string) =>
  page.evaluate(
    ([all, wanted]) => {
      document.documentElement.classList.remove(...all);
      document.documentElement.classList.add(wanted as string);
    },
    [THEMES, theme] as const,
  );

type Mark = { name: string; color: number[]; layers: number[][] };
const faint = (marks: Mark[]) => [
  ...new Set(marks.filter((mark) => contrastOf(mark) < 3).map((mark) => `${mark.name} ${contrastOf(mark).toFixed(2)}`)),
];

for (const view of ["log", "progress", "trends", "exercise"] as const) {
  test(`F-105 every mark of the charts on ${view} has 3:1, in every theme`, async ({ page }) => {
    for (const helper of [...Object.values(paint), ...Object.values(shown)]) {
      await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
    }
    await open(page, view, { [view]: { on: view } });
    for (const theme of THEMES) {
      await wear(page, theme);
      await shot(page, `${view}-${theme}`, page.locator("main svg:not(.lucide)").first());
      const marks: Mark[] = await page.locator("main").evaluate(collectShapes);
      expect.soft(marks.length, `${theme}: marks`).toBeGreaterThan(1);
      expect.soft(faint(marks), theme).toEqual([]);
    }
  });
}

/** Runs in the page with paint.mjs. Every circle of the rings in an area. The first of each radius is the empty track. */
function readRings(area: Element) {
  const { rgba, behind } = globalThis as unknown as {
    rgba: (css: string) => number[];
    behind: (el: Element) => { layers: number[][]; opacity: number };
  };
  return [...area.querySelectorAll("svg:has(> circle):not(.lucide)")].flatMap((svg) => {
    const seen = new Set<string>();
    return [...svg.querySelectorAll("circle")].map((circle) => {
      const cs = getComputedStyle(circle);
      const radius = circle.getAttribute("r")!;
      const track = !seen.has(radius);
      seen.add(radius);
      const outside = !!circle.closest("[data-outside]");
      const [r, g, b, a] = rgba(cs.stroke);
      const { layers, opacity } = behind(circle);
      const name = `${outside ? "other month" : "this month"} ${track ? "track" : "ring"} ${cs.stroke}`;
      return { name, track, outside, look: cs.stroke, width: parseFloat(cs.strokeWidth), color: [r, g, b, a * opacity], layers };
    });
  });
}

test("F-105 the empty part of a ring has 3:1 and is thinner than the filled part, in every theme", async ({ context }) => {
  await Promise.all(
    (["log", "logmonth"] as const).map(async (view) => {
      const page = await context.newPage();
      for (const helper of Object.values(paint)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
      await open(page, view, { [view]: { on: view } });
      for (const theme of THEMES) {
        const what = `${view} ${theme}`;
        await wear(page, theme);
        const rings = await page.locator("main").evaluate(readRings);
        const [tracks, filled] = [rings.filter((ring) => ring.track), rings.filter((ring) => !ring.track)];
        expect.soft(tracks.length, `${what}: tracks`).toBeGreaterThan(0);
        expect.soft(faint(tracks), `${what}: tracks`).toEqual([]);
        const [thickest, thinnest] = [Math.max(...tracks.map((r) => r.width)), Math.min(...filled.map((r) => r.width))];
        expect.soft(thickest / thinnest, `${what}: a track beside a filled ring`).toBeLessThanOrEqual(0.5);
        if (view === "logmonth") {
          await shot(page, `logmonth-${theme}`, page.locator("[data-slot=calendar]").first());
          const others = filled.filter((ring) => ring.outside);
          expect.soft(others.length, `${what}: rings of another month`).toBeGreaterThan(0);
          expect.soft(faint(others), `${what}: rings of another month`).toEqual([]);
          const own = new Set(filled.filter((ring) => !ring.outside).map((ring) => ring.look));
          expect.soft(others.filter((ring) => own.has(ring.look) && ring.color[3] === 1).length, `${what}: looks like this month`).toBe(0);
        }
      }
      await page.close();
    }),
  );
});

test("F-105 every ring of this month and its dot in the legend has 3:1, in every theme", async ({ page }) => {
  for (const helper of Object.values(paint)) await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  await open(page, "logmonth");
  for (const theme of THEMES) {
    await wear(page, theme);
    const rings = await page.locator("main").evaluate(readRings);
    const own = rings.filter((ring) => !ring.track && !ring.outside);
    expect.soft(new Set(own.map((ring) => ring.look)).size, `${theme}: colours of rings`).toBeGreaterThanOrEqual(4);
    expect.soft(faint(own), `${theme}: rings`).toEqual([]);
    const dots: Mark[] = [];
    for (const macro of ["calories", "protein", "carbs", "fat"]) {
      const fills = await page.locator(`main .bg-macro-${macro}`).evaluate((el) => {
        type Fill = { color: number[]; layers: number[][] };
        return (globalThis as unknown as { fillOf: (el: Element) => Fill[] }).fillOf(el);
      });
      dots.push(...fills.map((fill) => ({ name: macro, ...fill })));
    }
    expect.soft(dots.length, `${theme}: dots`).toBeGreaterThanOrEqual(4);
    expect.soft(faint(dots), `${theme}: dots`).toEqual([]);
    await shot(page, `month-${theme}`, page.locator("main .bg-macro-fat"));
  }
});

/** Runs in the page. Where the goal line crosses the bars of earlier days, in px of the window. */
function crossings(chart: Element) {
  const line = chart.querySelector<SVGPathElement>("path.recharts-line-curve")!;
  const matrix = line.getScreenCTM()!;
  const points = Array.from({ length: Math.ceil(line.getTotalLength()) + 1 }, (_, i) => line.getPointAtLength(i).matrixTransform(matrix));
  const bars = [...chart.querySelectorAll(".recharts-bar-rectangle path")].slice(0, -1).map((bar) => bar.getBoundingClientRect());
  return bars.flatMap(({ left, right, top }) => {
    const on = points.filter(({ x }) => x > left + 1 && x < right - 1).map(({ y }) => y);
    // A step inside the bar, or a bar that ends near the line, says nothing about crossing it.
    if (on.length < 2 || Math.max(...on) - Math.min(...on) > 0.5 || top > on[0] - 6) return [];
    return [{ from: left + 1, to: right - 1, y: on[0] }];
  });
}

/** Runs in the page. The colours of a picture from 4 px above to 4 px below each crossing, one list per column of pixels. */
async function columnsOf({ picture, places, scale }: { picture: string; places: ReturnType<typeof crossings>; scale: number }) {
  const image = new Image();
  image.src = `data:image/png;base64,${picture}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [image.width, image.height];
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return places.flatMap(({ from, to, y }) => {
    const [first, last] = [Math.ceil(from * scale), Math.floor(to * scale)];
    return Array.from({ length: last - first }, (_, i) => {
      const { data } = context.getImageData(first + i, Math.round((y - 4) * scale), 1, 8 * scale);
      return Array.from({ length: 8 * scale }, (_, row) => [...data.slice(row * 4, row * 4 + 3), 1]);
    });
  });
}

test.describe("in fine pixels", () => {
  const scale = 3;
  test.use({ deviceScaleFactor: scale });

  test("F-105 the goal line on Trends can be seen where it crosses the bars, in every theme", async ({ page }) => {
    await open(page, "trends");
    for (const theme of THEMES) {
      await wear(page, theme);
      for (const title of ["Daily calories", "Daily protein"]) {
        const what = `${theme}: ${title}`;
        const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: title }) });
        const chart = card.locator("[data-slot=chart]");
        await chart.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await shot(page, `crossing-${title.split(" ")[1]}-${theme}`);
        const places = await chart.evaluate(crossings);
        expect.soft(places.length, `${what}: bars that the line crosses`).toBeGreaterThan(1);
        const picture = (await page.screenshot()).toString("base64");
        const columns = await page.evaluate(columnsOf, { picture, places, scale });
        const seen = columns.filter((pixels) => {
          const line = pixels[pixels.length / 2];
          return Math.max(...pixels.map((color) => contrastOf({ color: line, layers: [color] }))) >= 3;
        });
        // Half of a dashed line is gaps, and the ends of a dash are blurred.
        expect.soft(seen.length / columns.length, `${what}: share of the crossings where a dash shows`).toBeGreaterThan(0.35);
      }
    }
  });
});

test("F-014 no component names a colour outside the theme", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file));
  const sources = Object.fromEntries(
    files.map((file) => [`src/${file.replaceAll("\\", "/")}`, readFileSync(`src/${file}`, "utf8")]),
  );
  const found = scanCode(sources)["COD-01"] as { where: string; what: string }[];
  expect(found.map(({ where, what }) => `${where} ${what}`)).toEqual([]);
});
