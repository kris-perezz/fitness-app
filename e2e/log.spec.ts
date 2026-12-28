import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { RING_RADIUS, RING_SIZE, RING_STROKE } from "../src/lib/ring";
import { shot } from "./shots";

// Its worker loads pages past `page.route`.
test.use({ serviceWorkers: "block" });

/** Opens a day with some of its figures changed on the way to the browser, so nothing is stored. */
async function openDay(page: Page, date: string, changes: [RegExp, string][] = []) {
  const path = `${SCREENS.log}?date=${date}`;
  await page.unrouteAll();
  await page.route(`**${path}`, async (route) => {
    const response = await route.fetch();
    const body = changes.reduce((text, [from, to]) => text.replace(from, to), await response.text());
    await route.fulfill({ response, body });
  });
  await page.goto(path, { waitUntil: "networkidle" });
  await page.locator("main:not([aria-busy])").waitFor();
}

const textSize = (page: Page, percent: number) =>
  page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);

const ringCard = (page: Page) => page.locator("main [data-slot=card]", { has: page.locator(`svg[viewBox="0 0 ${RING_SIZE} ${RING_SIZE}"]`) });

/** Lines of text in the middle of the ring whose letters reach the arc. */
function touchesArc(middle: Element, share: number) {
  const ring = middle.previousElementSibling!.getBoundingClientRect();
  const [x, y, inner] = [ring.left + ring.width / 2, ring.top + ring.height / 2, (ring.width / 2) * share];
  const faults: string[] = [];
  const texts = document.createTreeWalker(middle, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    if (node.parentElement!.closest(".sr-only")) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    // Capitals and digits are about 0.72 of the font size high.
    const half = parseFloat(getComputedStyle(node.parentElement!).fontSize) * 0.36;
    for (const line of range.getClientRects()) {
      const middleY = line.top + line.height / 2;
      const [dx, dy] = [Math.max(x - line.left, line.right - x), Math.max(Math.abs(middleY - half - y), Math.abs(middleY + half - y))];
      if (Math.hypot(dx, dy) > inner) faults.push(`${node.textContent} touches the arc`);
    }
  }
  return faults;
}

/** What each logged food says at its end, and whether that stands clear of the name on a line of its own. */
function rowEnds(rows: Element[]) {
  return rows.map((row) => {
    const [name, end] = ["item-content", "item-actions"].map((slot) => row.querySelector(`[data-slot=${slot}]`)!);
    const range = document.createRange();
    range.selectNodeContents(end);
    const box = range.getBoundingClientRect();
    const clear =
      box.left >= name.getBoundingClientRect().right &&
      box.right <= row.getBoundingClientRect().right &&
      box.height < 2 * parseFloat(getComputedStyle(end).fontSize);
    return { text: (end as HTMLElement).innerText, clear };
  });
}

for (const { kind, date, changes, ring, below } of [
  { kind: "a day in progress", date: "2026-12-22", changes: [], ring: /^[\d,]+ \/ 2,200 cal$/i, below: [/^[\d,]+ cal left$/] },
  {
    kind: "a day far over its goal",
    date: "2026-12-21",
    changes: [[/\\"kcal\\":610\b/g, '\\"kcal\\":12610']],
    ring: /^1\d,\d{3} \/ 2,200 cal$/i,
    below: [/^1\d,\d{3} cal over$/],
  },
  {
    kind: "the largest goal",
    date: "2026-12-22",
    changes: [[/\\"calorie_goal\\":2200\b/g, '\\"calorie_goal\\":20000']],
    ring: /^[\d,]+ \/ 20,000 cal$/i,
    below: [/^1\d,\d{3} cal left$/],
  },
  {
    kind: "strict mode off",
    date: "2026-12-22",
    changes: [[/\\"strictMode\\":true/g, '\\"strictMode\\":false']],
    ring: /^[\d,]+ cal eaten$/i,
    below: [],
  },
] as { kind: string; date: string; changes: [RegExp, string][]; ring: RegExp; below: RegExp[] }[]) {
  test(`F-099 the calorie ring and the logged foods say cal, ${kind}`, async ({ page }) => {
    await openDay(page, date, changes);
    const middle = ringCard(page).locator("svg + div");
    const lines = ringCard(page).locator("p");
    const rows = page.locator("main li button", { has: page.locator("[data-slot=item-actions]") });
    await expect(lines, "lines below the ring").toHaveCount(below.length);
    for (const [width, percent] of [[390, 100], [320, 100], [390, 200], [320, 200], [1024, 100]]) {
      const state = `${percent}% text at ${width} px`;
      await page.setViewportSize({ width, height: 844 });
      await textSize(page, percent);
      await page.waitForTimeout(300);
      expect.soft((await middle.innerText()).replace(/\s+/g, " ").trim(), `${state}: in the ring`).toMatch(ring);
      for (const [i, words] of below.entries()) {
        expect.soft(await lines.nth(i).innerText(), `${state}: below the ring`).toMatch(words);
      }
      const share = (RING_RADIUS - RING_STROKE / 2) / (RING_SIZE / 2);
      expect.soft(await middle.evaluate(touchesArc, share), `${state}: in the ring`).toEqual([]);
      const ends = await rows.evaluateAll(rowEnds);
      expect.soft(ends.length, `${state}: logged foods`).toBeGreaterThan(3);
      expect.soft(ends.filter(({ text }) => !/^[\d,]+ cal$/.test(text)), `${state}: foods without a unit`).toEqual([]);
      expect.soft(ends.filter(({ clear }) => !clear), `${state}: figures that run into something`).toEqual([]);
      const name = `${kind.replaceAll(" ", "-")}-${percent}-${width}`;
      await shot(page, name, middle);
      if (kind === "a day in progress") await shot(page, `foods-${percent}-${width}`, rows.nth(2));
    }
  });
}

test("F-111 the calorie ring draws no arc on a day without calories", async ({ page }) => {
  const kcal = (value: number): [RegExp, string][] => [[/\\"kcal\\":[\d.]+/g, `\\"kcal\\":${value}`]];
  for (const { kind, date, changes, figure, arcs } of [
    { kind: "nothing logged", date: "2026-12-09", changes: [], figure: "0", arcs: 0 },
    { kind: "only foods without calories", date: "2026-12-22", changes: kcal(0), figure: "0", arcs: 0 },
    { kind: "a few calories", date: "2026-12-22", changes: kcal(1), figure: /^[1-9]$/, arcs: 1 },
    { kind: "an ordinary day", date: "2026-12-22", changes: [], figure: /^[\d,]{3,}$/, arcs: 1 },
  ] as { kind: string; date: string; changes: [RegExp, string][]; figure: string | RegExp; arcs: number }[]) {
    await openDay(page, date, changes);
    const card = ringCard(page);
    await expect(card.locator("svg + div > span").first(), `${kind}: figure`).toHaveText(figure);
    await shot(page, `ring-${kind.replaceAll(" ", "-")}`, card.locator("svg"));
    // The first circle is the empty track.
    await expect.soft(card.locator("svg circle"), kind).toHaveCount(1 + arcs);
  }
});

test("F-167 Describe says that an AI estimates and that it can be wrong", async ({ page }) => {
  await openDay(page, "2026-12-22");
  await page.getByRole("button", { name: /^Add food to/ }).first().click();
  const sheet = page.getByRole("dialog", { name: /^Add to/ });
  await sheet.getByRole("button", { name: "Describe" }).click();
  await expect(sheet.getByRole("heading", { name: "Describe a food" })).toBeVisible();
  const said = sheet.getByText(/\bAI\b/);
  for (const [width, height] of [[390, 844], [360, 640], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(600);
    await shot(page, `describe-${width}`);
    await expect.soft(said, `${width} px`).toBeInViewport({ ratio: 1, timeout: 1000 });
    await expect.soft(said, `${width} px`).toHaveText(/\bwrong\b/, { timeout: 1000 });
  }
});

test("F-120 the word Today stands in the middle of the top of Food", async ({ page }) => {
  await openDay(page, "2026-12-22");
  for (const [width, percent] of [[412, 100], [390, 100], [360, 100], [320, 100], [390, 150], [1024, 100], [1440, 100]]) {
    const state = `${percent}% text at ${width} px`;
    await page.setViewportSize({ width, height: 844 });
    await textSize(page, percent);
    await page.waitForTimeout(300);
    const { word, between, column } = await page.locator("main > header").evaluate((header) => {
      const range = document.createRange();
      const texts = document.createTreeWalker(header.querySelector("h1")!, NodeFilter.SHOW_TEXT);
      range.selectNodeContents(texts.nextNode()!);
      const middleOf = (from: { left: number }, to: { right: number }) => (from.left + to.right) / 2;
      const arrow = (name: string) => header.querySelector(`[aria-label="${name}"]`)!.getBoundingClientRect();
      const text = range.getBoundingClientRect();
      const day = document.querySelector("main [data-slot=card]")!.getBoundingClientRect();
      return {
        word: middleOf(text, text),
        between: middleOf(arrow("Previous day"), arrow("Next day")),
        column: middleOf(day, day),
      };
    });
    expect.soft(Math.abs(word - between), `${state}: off the middle of the arrows`).toBeLessThanOrEqual(2);
    expect.soft(Math.abs(word - column), `${state}: off the middle of the ring's card`).toBeLessThanOrEqual(2);
    await shot(page, `today-${percent}-${width}`);
  }
});
