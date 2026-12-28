import { test, expect, type Locator, type Page } from "./test";
import { shot } from "./shots";

// A phone, so that nothing on the page can hover.
test.use({ hasTouch: true, isMobile: true });

const CHARTS = [
  { name: "weight", path: "/progress", title: "Last 3 months", says: "Weighed", unit: "lb", days: 50 },
  { name: "pinned lifts", path: "/progress", title: "Pinned lifts", says: "Barbell bench press", unit: "lb", days: 15 },
  { name: "a lift", path: "/exercise/bench_press", title: "Estimated 1RM", says: "Est. 1RM", unit: "lb", days: 10 },
  { name: "calories", path: "/trends", title: "Daily calories", says: "Calories", unit: "cal", days: 30 },
  { name: "protein", path: "/trends", title: "Daily protein", says: "Protein", unit: "g", days: 30 },
];

const DATE = /^\w{3}, \w{3} \d+/;

async function openChart(page: Page, path: string, title: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: title }) }).filter({ has: page.locator("svg.recharts-surface") });
  await expect(card).toHaveCount(1);
  await card.locator(".recharts-wrapper").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  return card;
}

/** Each dot or bar of a chart, or both ends of its first line: where it is on the screen and its value read off the axis. */
function marksOf(card: Element) {
  const values = [...card.querySelectorAll(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")]
    .map((tick) => Number(tick.textContent!.replaceAll(",", "")));
  const lines = [...card.querySelectorAll(".recharts-cartesian-grid-horizontal line")].map((line) => line.getBoundingClientRect().top);
  const [top, bottom] = [Math.min(...lines), Math.max(...lines)];
  const perPx = (Math.max(...values) - Math.min(...values)) / (bottom - top);
  const mark = (x: number, y: number) => ({ x, y, value: Math.min(...values) + (bottom - y) * perPx, near: Math.max(0.6, perPx * 1.5) });
  const dots = [...card.querySelectorAll('circle[fill="var(--color-weightLb)"], circle[fill="var(--color-e1rm)"]')];
  if (dots.length > 0) {
    return dots.map((dot) => {
      const box = dot.getBoundingClientRect();
      return mark(box.left + box.width / 2, box.top + box.height / 2);
    });
  }
  const bars = [...card.querySelectorAll(".recharts-bar-rectangle path")];
  if (bars.length > 0) {
    return bars.map((bar) => bar.getBoundingClientRect()).map((box) => mark(box.left + box.width / 2, box.top));
  }
  const line = card.querySelector<SVGPathElement>("path.recharts-line-curve")!;
  const place = line.getScreenCTM()!;
  return [0, line.getTotalLength()].map((length) => {
    const point = line.getPointAtLength(length).matrixTransform(place);
    return mark(point.x, point.y);
  });
}

const tipOf = (card: Locator) => card.locator(".recharts-tooltip-wrapper");

for (const { name, path, title, says, unit } of CHARTS) {
  test(`F-110 a tap on the chart of ${name} shows the figures of that day`, async ({ page }) => {
    const card = await openChart(page, path, title);
    const marks = await card.evaluate(marksOf);
    // Not the last bar, whose outline reaches past its value.
    for (const n of new Set([Math.floor(marks.length / 2), Math.max(marks.length - 2, 1), 0])) {
      const { x, y, value, near } = marks[n];
      await page.touchscreen.tap(x, y);
      if (n > 0) await shot(page, `${name.replaceAll(" ", "-")}-${n}`);
      await expect(tipOf(card), `mark ${n + 1}: figures`).toBeVisible();
      await page.waitForTimeout(100);
      const ring = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
      expect.soft(ring, `mark ${n + 1}: focus ring after a tap`).toBe("none");
      const text = await tipOf(card).innerText();
      expect.soft(text, `mark ${n + 1}: its day`).toMatch(DATE);
      const figure = new RegExp(`${says.replaceAll(".", "\\.")}\\s*([\\d,.]+) ${unit}`).exec(text)?.[1];
      expect.soft(figure, `mark ${n + 1}: "${text}" names ${says}`).toBeDefined();
      expect.soft(Math.abs(Number(figure?.replaceAll(",", "")) - value), `mark ${n + 1}: ${figure} against ${value} drawn`).toBeLessThan(near);
    }
  });

  test(`F-110 the arrow keys go through every day of the chart of ${name}`, async ({ page }) => {
    const { days } = CHARTS.find((chart) => chart.name === name)!;
    const card = await openChart(page, path, title);
    await card.locator("svg.recharts-surface").focus();
    await expect(tipOf(card), "figures once the chart has the focus").toBeVisible();
    const seen = [await tipOf(card).innerText()];
    for (let n = 0; n < 120; n += 1) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(40);
      const text = await tipOf(card).innerText();
      if (text === seen.at(-1)) break;
      seen.push(text);
    }
    const dates = seen.map((text) => DATE.exec(text)?.[0]);
    expect.soft(dates.filter((date) => !date), "stops without a date").toEqual([]);
    expect.soft(new Set(dates).size, "days, none of them twice").toBe(seen.length);
    expect.soft(seen.length, "days").toBeGreaterThanOrEqual(days);
    expect.soft(seen.filter((text) => !/\d (lb|cal|g)\b/.test(text) && !/Nothing logged|Weighed\s*No/.test(text)), "days without a figure").toEqual([]);
    if (path === "/trends") {
      expect.soft(seen.length, "days in the window").toBe(30);
      expect.soft(seen.find((text) => text.startsWith("Wed, Dec 9")), "a day without food").toContain("Nothing logged");
      expect.soft(seen.at(-2), "the goal of a day").toMatch(/Goal\s*[\d,]+ (cal|g)/);
    }
    await expect.soft(tipOf(card).getByRole("status"), "read out when it changes").toHaveCount(1);
  });
}

for (const { name, path, title } of CHARTS) {
  test(`F-110 the figures on the chart of ${name} stay inside the card, and scrolling does not open them`, async ({ page }) => {
    for (const [width, percent] of [[390, 100], [320, 100], [320, 200]]) {
      const state = `${name}, ${percent}% text at ${width} px`;
      await page.setViewportSize({ width, height: 844 });
      const card = await openChart(page, path, title);
      await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);
      await page.waitForTimeout(400);
      await card.locator(".recharts-wrapper").evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.waitForTimeout(200);
      const marks = await card.evaluate(marksOf);
      const { x, y } = marks[Math.floor(marks.length / 2)];
      const finger = await page.context().newCDPSession(page);
      await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (const moved of [20, 40, 60]) {
        await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - moved }] });
        await page.waitForTimeout(30);
      }
      await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await finger.detach();
      await page.waitForTimeout(400);
      await expect.soft(tipOf(card), `${state}: after a scroll`).toBeHidden({ timeout: 1000 });

      for (const n of new Set([0, Math.floor(marks.length / 2), marks.length - 1])) {
        const at = (await card.evaluate(marksOf))[n];
        await page.touchscreen.tap(at.x, at.y);
        await expect(tipOf(card), `${state}, mark ${n + 1}: figures`).toBeVisible();
        await page.waitForTimeout(100);
        const out = await card.evaluate((el) => {
          const inside = el.getBoundingClientRect();
          const tip = el.querySelector(".recharts-tooltip-wrapper")!;
          return [tip, ...tip.querySelectorAll("*")].flatMap((part) => {
            const box = part.getBoundingClientRect();
            const past = Math.round(Math.max(inside.left - box.left, box.right - inside.right, inside.top - box.top, box.bottom - inside.bottom));
            return past > 0 ? [`"${part.textContent}" by ${past} px`] : [];
          });
        });
        expect.soft(out, `${state}, mark ${n + 1}: past the card`).toEqual([]);
        if (percent === 200) await shot(page, `${name.replaceAll(" ", "-")}-large-${n}`, card);
      }
    }
  });
}
