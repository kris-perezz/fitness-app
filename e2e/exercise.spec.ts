import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect } from "./test";
import { shot } from "./shots";

/** A lift the test data does not use, so its page holds only the sessions added here. */
const LIFT = "leg_press";
/** Days in the long break of the test data. */
const DATES = ["2026-11-03", "2026-11-05", "2026-11-07", "2026-11-09"];

const added: string[] = [];
let db: SupabaseClient;
let user_id: string;

test.beforeAll(async () => {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMAIL, TEST_PASSWORD } = process.env;
  db = createClient(NEXT_PUBLIC_SUPABASE_URL!, NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: TEST_EMAIL!, password: TEST_PASSWORD! });
  if (error) throw error;
  user_id = data.user.id;
});

test.afterEach(async () => {
  const { error } = await db.from("workouts").delete().in("id", added.splice(0));
  if (error) throw error;
});

/** One session of the lift per date, each with a single set of that many reps. */
async function addSessions(reps: number[], load = (n: number) => 100 + n * 5, dates = DATES) {
  const add = async (table: string, rows: object[]) => {
    const { data, error } = await db.from(table).insert(rows).select("id");
    if (error) throw new Error(`${table}: ${error.message}`);
    return data.map(({ id }) => id as string);
  };
  const workouts = await add("workouts", dates.map((log_date) => ({
    user_id, log_date, started_at: `${log_date}T18:00:00Z`, ended_at: `${log_date}T19:00:00Z`,
  })));
  added.push(...workouts);
  const lift = await db.from("exercises").select("name, muscle_group, primary_muscles, secondary_muscles").eq("id", LIFT).single();
  if (lift.error) throw lift.error;
  const slots = await add("workout_exercises", workouts.map((workout_id) => ({
    workout_id, exercise_id: LIFT, sort_order: 0, ...lift.data,
  })));
  await add("workout_sets", slots.map((workout_exercise_id, n) => ({
    workout_exercise_id, set_index: 0, set_type: "straight", load_lb: load(n), reps: reps[n], rir: 2,
  })));
}

/** With the two pins of the test data, as many as the app allows. */
const MORE_PINS = ["romanian_deadlift", "overhead_press"];

test.describe("four pinned lifts", () => {
  const unpin = async () => {
    const { error } = await db.from("pinned_exercises").delete().eq("user_id", user_id).in("exercise_id", MORE_PINS);
    if (error) throw error;
  };
  test.beforeEach(async () => {
    await unpin();
    const { error } = await db.from("pinned_exercises").insert(MORE_PINS.map((exercise_id) => ({ user_id, exercise_id })));
    if (error) throw error;
  });
  test.afterEach(unpin);

  test("F-089 the lines of the pinned lifts differ by more than colour, and the names show how", async ({ page }) => {
    await page.goto("/progress", { waitUntil: "networkidle" });
    const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: "Pinned lifts" }) });
    await expect(card.locator("path.recharts-line-curve")).toHaveCount(4);
    for (const theme of ["light", "dark", "strawberry-matcha"]) {
      await page.evaluate((name) => {
        document.documentElement.classList.remove("light", "dark", "strawberry-matcha");
        document.documentElement.classList.add(name);
      }, theme);
      await shot(page, `lifts-${theme}`, card);
      const look = await card.evaluate((el) => {
        const drawnAs = (line: Element | null) => {
          if (!line) return null;
          const { stroke, strokeDasharray } = getComputedStyle(line);
          return { stroke, dashes: strokeDasharray.replaceAll("px", "") };
        };
        return {
          lines: [...el.querySelectorAll("path.recharts-line-curve")].map(drawnAs),
          names: [...el.querySelectorAll("li")].map((li) => drawnAs(li.querySelector("svg line"))),
          samples: [...el.querySelectorAll("li svg")].map((svg) => svg.getBoundingClientRect().width),
        };
      });
      const dashes = look.lines.map((line) => line!.dashes);
      expect.soft(new Set(dashes).size, `${theme}: different lines without colour, of ${dashes.join(" | ")}`).toBe(4);
      expect.soft(look.names, `${theme}: the line beside each name`).toEqual(look.lines);
      // A sample shorter than its pattern would look like another line.
      const cycles = dashes.map((d) => (d === "none" ? 0 : d.split(/[ ,]+/).reduce((sum, part) => sum + Number(part), 0)));
      expect.soft(look.samples.length, `${theme}: samples`).toBe(4);
      expect.soft(look.samples.filter((width, i) => width < cycles[i]), `${theme}: samples that are too short`).toEqual([]);
    }
  });
});

/** Each chart's title, the top figure of its axis, and the words at its top that leave the card's padding or meet. */
function chartTops(charts: Element[]) {
  return charts.map((chart) => {
    const card = chart.closest("[data-slot=card]")!;
    const title = card.querySelector("h2")!;
    const inside = card.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(card).paddingRight);
    const boxes = [...title.parentElement!.children].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return { text: el.textContent, box: range.getBoundingClientRect() };
    });
    const faults = boxes.flatMap(({ text, box }, i) => [
      ...(box.left < inside.left + pad - 1 || box.right > inside.right - pad + 1 ? [`"${text}" leaves its card`] : []),
      ...(boxes.slice(i + 1).some(({ box: other }) =>
        box.left < other.right - 1 && other.left < box.right - 1 && box.top < other.bottom - 1 && other.top < box.bottom - 1)
        ? [`"${text}" covers its neighbour`] : []),
    ]);
    const ticks = [...card.querySelectorAll(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")];
    return {
      title: title.textContent!,
      top: Math.max(...ticks.map((tick) => Number(tick.textContent!.replaceAll(",", "")))),
      faults,
    };
  });
}

/** What each line of a chart shows at both ends, read off its axis, and how far a reading may be out. */
function endsOfLines(card: Element) {
  const values = [...card.querySelectorAll(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")]
    .map((tick) => Number(tick.textContent!.replaceAll(",", "")));
  // The labels at both ends are moved to fit, so the places come from the lines.
  const ys = [...card.querySelectorAll(".recharts-cartesian-grid-horizontal line")].map((line) => Number(line.getAttribute("y1")));
  const top = { y: Math.min(...ys), value: Math.max(...values) };
  const bottom = { y: Math.max(...ys), value: Math.min(...values) };
  const perPx = (top.value - bottom.value) / (bottom.y - top.y);
  return [...card.querySelectorAll<SVGPathElement>("path.recharts-line-curve")].map((line) => {
    const at = (length: number) => bottom.value + (bottom.y - line.getPointAtLength(length).y) * perPx;
    return { first: at(0), last: at(line.getTotalLength()), near: Math.max(0.6, perPx) };
  });
}

test.describe("units of the charts", () => {
  const setUnit = async (display_weight_unit: "lb" | "kg") => {
    const { error } = await db.from("nutrition_settings").update({ display_weight_unit }).eq("user_id", user_id);
    if (error) throw error;
  };
  test.afterEach(() => setUnit("lb"));

  test("F-098 the title of every chart says the unit of its axis", async ({ page }) => {
    test.slow();
    const tops: Record<string, number[]> = { lb: [], kg: [] };
    for (const unit of ["lb", "kg"] as const) {
      await setUnit(unit);
      for (const [path, units] of [
        ["/progress", [unit, unit]],
        ["/exercise/bench_press", [unit]],
        ["/trends", ["cal", "g"]],
      ] as const) {
        for (const [width, percent] of [[390, 100], [320, 100], [320, 200], [1024, 100]]) {
          const state = `${path} in ${unit}, ${percent}% text at ${width} px`;
          await page.setViewportSize({ width, height: 844 });
          await page.goto(path, { waitUntil: "networkidle" });
          await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);
          const charts = page.locator("main .recharts-surface");
          await expect(charts, state).toHaveCount(units.length);
          await page.waitForTimeout(300);
          const seen = await charts.evaluateAll(chartTops);
          expect.soft(seen.map(({ title }) => /\((\w+)\)$/.exec(title)?.[1] ?? `none in "${title}"`), state).toEqual([...units]);
          expect.soft(seen.flatMap(({ faults }) => faults), `${state}: tops of the cards`).toEqual([]);
          if (width === 390 && path !== "/trends") tops[unit].push(...seen.map(({ top }) => top));
          for (const n of units.keys()) await shot(page, `${path.split("/")[1]}-${n + 1}-${unit}-${width}-${percent}`, charts.nth(n));
        }
      }
    }
    expect(tops.lb.length, "axes with a weight").toBe(3);
    expect.soft(tops.kg.every((top, i) => top > 0 && top < tops.lb[i]), `the axes follow the unit: ${JSON.stringify(tops)}`).toBe(true);
  });

  test("F-106 the pinned lifts say in words where each line starts and ends", async ({ page }) => {
    for (const unit of ["lb", "kg"] as const) {
      await setUnit(unit);
      await page.goto("/progress", { waitUntil: "networkidle" });
      const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: "Pinned lifts" }) });
      await expect(card.locator("path.recharts-line-curve")).toHaveCount(2);
      await shot(page, `lifts-${unit}`, card);
      const drawn = await card.evaluate(endsOfLines);
      const said = await card.getByRole("listitem").allTextContents();
      expect(said.length, `${unit}: lifts under the chart`).toBe(drawn.length);
      for (const [n, { first, last, near }] of drawn.entries()) {
        const words = new RegExp(
          `([\\d.]+) ${unit} on \\w{3}, \\w{3} \\d+, (?:(up|down) ([\\d.]+) ${unit} since|the same as on) \\w{3}, \\w{3} \\d+$`,
        ).exec(said[n]);
        expect.soft(words, `${unit}: "${said[n]}" says the value and the change`).not.toBeNull();
        if (!words) continue;
        const now = Number(words[1]);
        const change = Number(words[3] ?? 0) * (words[2] === "down" ? -1 : 1);
        expect.soft(Math.abs(now - last), `${unit}: ${now} against the end of the line, ${last}`).toBeLessThan(near);
        expect.soft(Math.abs(now - change - first), `${unit}: ${now - change} against its start, ${first}`).toBeLessThan(near);
        await expect.soft(card.getByRole("listitem").nth(n).getByText(`${words[1]} ${unit}`), `${unit}: on the screen`).toBeVisible();
      }
      await expect.soft(card.getByRole("application", { name: "Pinned lifts" }), `${unit}: name of the chart`).toHaveCount(1);
    }
  });

  test("F-098 a lift without a load is charted in reps, and its title says no weight", async ({ page }) => {
    await addSessions([5, 6, 7, 8], () => 0);
    await page.goto(`/exercise/${LIFT}`, { waitUntil: "networkidle" });
    const charts = page.locator("main .recharts-surface");
    await expect(charts).toHaveCount(1);
    const [{ title, top }] = await charts.evaluateAll(chartTops);
    expect(title).toBe("Best reps");
    expect(top, "top of the axis").toBeGreaterThanOrEqual(8);
    expect(top, "top of the axis").toBeLessThanOrEqual(20);
  });
});

/** Where each drawn line of a chart leaves room, as shares of its whole width. */
function breaksInLines(card: Element) {
  return [...card.querySelectorAll<SVGPathElement>("path.recharts-line-curve")].flatMap((line) => {
    const length = line.getTotalLength();
    if (getComputedStyle(line).stroke === "none" || length < 1) return [];
    const xs = Array.from({ length: Math.ceil(length) + 1 }, (_, n) => line.getPointAtLength(Math.min(n, length)).x);
    const width = xs[xs.length - 1] - xs[0];
    return [xs.slice(1).map((x, n) => (x - xs[n]) / width).filter((share) => share > 0.05)];
  });
}

for (const { path, title, lines } of [
  { path: "/progress", title: "Pinned lifts", lines: 2 },
  { path: "/exercise/bench_press", title: "Estimated 1RM", lines: 1 },
  { path: "/exercise/lateral_raise", title: "Estimated 1RM", lines: 1 },
]) {
  test(`F-107 no line on ${path} crosses the weeks without training`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: title }) });
    await expect(card.locator("svg.recharts-surface")).toBeVisible();
    await shot(page, path.split("/").pop()!, card);
    const breaks = await card.evaluate(breaksInLines);
    expect(breaks.length, "lines drawn").toBe(lines);
    for (const [n, shares] of breaks.entries()) {
      expect.soft(shares.length, `line ${n + 1}: breaks`).toBe(1);
      // 44 of the 104 days or so that the test data covers.
      expect.soft(shares[0], `line ${n + 1}: width of the break`).toBeGreaterThan(0.35);
      expect.soft(shares[0], `line ${n + 1}: width of the break`).toBeLessThan(0.5);
    }
  });
}

test("F-107 a line joins sessions six weeks apart, and a session on its own keeps a mark", async ({ page }) => {
  await addSessions([5, 5, 5, 5], undefined, ["2026-07-01", "2026-09-01", "2026-11-03", "2026-12-15"]);
  const pin = await db.from("pinned_exercises").insert({ user_id, exercise_id: LIFT });
  if (pin.error) throw pin.error;
  try {
    await page.goto("/progress", { waitUntil: "networkidle" });
    const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: "Pinned lifts" }) });
    await expect(card.locator("path.recharts-line-curve")).toHaveCount(3);
    await shot(page, "sessions-alone", card);
    const nth = await card.getByRole("listitem").evaluateAll(
      (items, href) => items.findIndex((item) => item.querySelector("a")!.getAttribute("href") === href),
      `/exercise/${LIFT}`,
    );
    const pieces = await card.locator("path.recharts-line-curve").nth(nth).evaluate((el) => {
      const line = el as SVGPathElement;
      const length = line.getTotalLength();
      const xs = Array.from({ length: Math.ceil(length) + 1 }, (_, n) => line.getPointAtLength(Math.min(n, length)).x);
      const starts = [0, ...xs.keys()].filter((n, i) => i === 0 || (n > 0 && xs[n] - xs[n - 1] > 10));
      return starts.map((from, i) => xs[(starts[i + 1] ?? xs.length) - 1] - xs[from]);
    });
    expect(pieces.length, `pieces of the line, ${pieces.join(" | ")} px wide`).toBe(3);
    for (const alone of pieces.slice(0, 2)) {
      expect.soft(alone, "width of a session on its own").toBeGreaterThan(3);
      expect.soft(alone, "width of a session on its own").toBeLessThan(12);
    }
    expect.soft(pieces[2], "width of the line that joins two sessions").toBeGreaterThan(40);
  } finally {
    const { error } = await db.from("pinned_exercises").delete().eq("user_id", user_id).eq("exercise_id", LIFT);
    if (error) throw error;
  }
});

test("F-107 long sets too far apart for a line are explained as separate dots", async ({ page }) => {
  await addSessions([15, 5, 5, 15], undefined, ["2026-09-01", "2026-11-03", "2026-11-05", "2026-11-09"]);
  await page.goto(`/exercise/${LIFT}`, { waitUntil: "networkidle" });
  const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: "Estimated 1RM" }) });
  await expect(card.locator("svg.recharts-surface")).toBeVisible();
  await shot(page, "long-sets-apart", card);
  await expect.soft(card.locator('circle[fill="var(--color-repBand)"]'), "dots of long sets").toHaveCount(2);
  const length = await card.locator('path[stroke="var(--color-repBand)"]').evaluateAll((paths) =>
    paths.reduce((sum, path) => sum + (path as SVGPathElement).getTotalLength(), 0),
  );
  expect.soft(length, "dashed line drawn").toBeLessThan(1);
  await expect.soft(card.getByText("The separate dots are sets of 11 to 20 reps")).toBeVisible();
  await expect.soft(card.getByText("The dashed line")).toHaveCount(0);
});

/** Parts of a set stand closer together than two sets of one line do. */
function gapsInHistory(rows: Element[]) {
  const boxOf = (node: Node, from: number, to: number) => {
    const range = document.createRange();
    range.setStart(node, from);
    range.setEnd(node, to);
    return range.getBoundingClientRect();
  };
  return rows.map((row) => {
    const texts = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    const sets: { name: string; box: DOMRect }[] = [];
    let dot = 0;
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const text = node.textContent!;
      for (const { 0: name, index } of text.matchAll(/(?:[\d.]+ (?:lb|kg)|bodyweight) × \d+(?: · (?:\d+ RIR|to failure))?|Skipped/g))
        sets.push({ name, box: boxOf(node, index, index + name.length) });
      const at = text.indexOf(" · ");
      if (at >= 0) dot = Math.max(dot, boxOf(node, at, at + 3).width);
    }
    const between = sets.slice(1).flatMap(({ box }, i) => {
      const before = sets[i].box;
      return box.top < before.bottom - 1 && box.left >= before.left ? [box.left - before.right] : [];
    });
    return { sets: sets.map(({ name }) => name), dot, between };
  });
}

test("F-117 the sets of a session stand apart in the history of a lift", async ({ page }) => {
  await page.goto("/exercise/bench_press", { waitUntil: "networkidle" });
  const rows = page.locator("main li [data-slot=item-description]");
  for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 200], [1024, 100]]) {
    const state = `${percent}% text at ${width} px`;
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);
    await page.waitForTimeout(300);
    const seen = await rows.evaluateAll(gapsInHistory);
    expect.soft(seen.length, `${state}: sessions`).toBeGreaterThan(5);
    expect.soft(Math.min(...seen.map(({ sets }) => sets.length)), `${state}: sets of a session`).toBeGreaterThan(1);
    const close = seen.flatMap(({ sets, dot, between }) => (between.every((gap) => gap >= dot * 1.5) ? [] : [sets.join(" | ")]));
    expect.soft(close, `${state}: sessions whose sets run together`).toEqual([]);
    const past = await rows.evaluateAll((all) => all.filter((row) => row.scrollWidth > row.clientWidth).length);
    expect.soft(past, `${state}: rows whose sets leave the card`).toBe(0);
    await shot(page, `history-${percent}-${width}`, rows.first());
  }
});

for (const { name, reps, dots, drawn } of [
  { name: "no long set", reps: [5, 5, 5, 5], dots: 0, drawn: false },
  { name: "one long set", reps: [5, 15, 5, 5], dots: 1, drawn: false },
  { name: "two long sets apart", reps: [5, 15, 5, 15], dots: 2, drawn: true },
]) {
  test(`F-209 a lift with ${name} explains the dashed line only if it is drawn`, async ({ page }) => {
    await addSessions(reps);
    await page.goto(`/exercise/${LIFT}`, { waitUntil: "networkidle" });
    const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: "Estimated 1RM" }) });
    await expect(card.locator("svg.recharts-surface")).toBeVisible();
    await shot(page, name.replaceAll(" ", "-"));

    await expect.soft(card.locator('circle[fill="var(--color-repBand)"]'), "dots of long sets").toHaveCount(dots);
    // One point has a path too, but one without any length.
    const length = await card.locator('path[stroke="var(--color-repBand)"]').evaluateAll((paths) =>
      paths.reduce((sum, path) => sum + (path as SVGPathElement).getTotalLength(), 0),
    );
    expect.soft(length > 1, "dashed line drawn").toBe(drawn);
    const text = (await card.locator("p").allInnerTexts()).join(" · ");
    expect.soft(text.includes("The dashed line is sets of 11 to 20 reps"), "dashed line explained").toBe(drawn);
    expect.soft(text.includes("The separate dot is a set of 11 to 20 reps"), "separate dot explained").toBe(dots === 1);
  });
}
