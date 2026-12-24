import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { SEED_NOW } from "../scripts/fix/seed-data.mjs";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];
const VIEWS = ["foods", "recipes", "progress", "train", "exercise"] as const;
/** Lists show ten rows at first, and the test data has fewer on most screens. */
const EXTRA = 11;

const added: Record<"foods" | "recipes" | "workouts", string[]> = { foods: [], recipes: [], workouts: [] };
let db: SupabaseClient;

test.beforeAll(async () => {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMAIL, TEST_PASSWORD } = process.env;
  db = createClient(NEXT_PUBLIC_SUPABASE_URL!, NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: TEST_EMAIL!, password: TEST_PASSWORD! });
  if (error) throw error;
  const user_id = data.user.id;

  const add = async (table: string, rows: object[]) => {
    const { data, error } = await db.from(table).insert(rows).select("id");
    if (error) throw new Error(`${table}: ${error.message}`);
    const ids = data.map(({ id }) => id as string);
    if (table in added) added[table as keyof typeof added].push(...ids);
    return ids;
  };
  const extra = Array.from({ length: EXTRA }, (_, n) => n);

  await add("foods", extra.map((n) => ({
    id: `show_more_${n}`, name: `Shelf food ${n + 1}`, basis: "per_unit", unit: "piece", weight_unit: "g",
    kcal: 100, protein_g: 5, fat_g: 2, carb_g: 15, source: "manual", created_by: user_id,
  })));
  await add("recipes", extra.map((n) => ({ user_id, name: `Shelf recipe ${n + 1}`, servings: 2 })));

  // Train lists one month and a lift's page one row per day, so each session needs a free day of this month.
  const month = SEED_NOW.slice(0, 7);
  const today = Number(SEED_NOW.slice(8, 10));
  const taken = await db.from("workouts").select("log_date").gte("log_date", `${month}-01`);
  if (taken.error) throw taken.error;
  const busy = new Set(taken.data.map(({ log_date }) => log_date));
  const free = Array.from({ length: today - 1 }, (_, n) => `${month}-${String(n + 1).padStart(2, "0")}`)
    .filter((date) => !busy.has(date))
    .slice(0, EXTRA);
  const workouts = await add("workouts", free.map((log_date) => ({
    user_id, log_date, started_at: `${log_date}T18:00:00Z`, ended_at: `${log_date}T19:00:00Z`,
  })));
  const lift = await db.from("exercises").select("name, muscle_group, primary_muscles, secondary_muscles").eq("id", "bench_press").single();
  if (lift.error) throw lift.error;
  const slots = await add("workout_exercises", workouts.map((workout_id) => ({
    workout_id, exercise_id: "bench_press", sort_order: 0, ...lift.data,
  })));
  await add("workout_sets", slots.map((workout_exercise_id) => ({
    workout_exercise_id, set_index: 0, set_type: "straight", load_lb: 100, reps: 8, rir: 2,
  })));
});

test.afterAll(async () => {
  for (const [table, ids] of Object.entries(added)) {
    if (ids.length === 0) continue;
    const { error } = await db.from(table).delete().in("id", ids);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
});

/** The colour of each side that can be seen, next to the colours the theme has for a line and for focus. */
function sidesOf(button: Element) {
  const probe = document.body.appendChild(document.createElement("div"));
  const named = (token: string) => {
    probe.style.color = `var(${token})`;
    return getComputedStyle(probe).color;
  };
  const colours = { line: named("--border"), ring: named("--ring") };
  probe.remove();
  const style = getComputedStyle(button);
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const seen = (["top", "right", "bottom", "left"] as const).flatMap((side) => {
    const colour = style.getPropertyValue(`border-${side}-color`);
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    const drawn = parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 && canvas.getImageData(0, 0, 1, 1).data[3] > 0;
    return drawn ? [`${side} ${colour}`] : [];
  });
  return { ...colours, seen };
}

/**
 * Spreads from the middle of a picture over every pixel that is not the focus colour, and returns
 * where it reaches the edge. Pixels see round corners, which the boxes of the elements do not.
 */
async function leakFrom(png: string) {
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const { width, height } = image;
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const paint = canvas.getContext("2d", { willReadFrequently: true })!;
  const probe = document.body.appendChild(document.createElement("div"));
  const pixel = (token: string) => {
    probe.style.color = `var(${token})`;
    paint.fillStyle = getComputedStyle(probe).color;
    paint.fillRect(0, 0, 1, 1);
    return paint.getImageData(0, 0, 1, 1).data;
  };
  const [ring, card] = [pixel("--ring"), pixel("--card")];
  probe.remove();
  paint.drawImage(image, 0, 0);
  const { data } = paint.getImageData(0, 0, width, height);
  const far = (at: number, colour: Uint8ClampedArray) =>
    Math.hypot(...[0, 1, 2].map((channel) => data[at + channel] - colour[channel]));

  const seen = new Uint8Array(width * height);
  const next = [Math.floor(height / 2) * width + Math.floor(width / 2)];
  while (next.length > 0) {
    const at = next.pop()!;
    // Nearer to the focus colour than to the card, because the edge of a curve is a mix of both.
    if (seen[at] || far(at * 4, ring) < far(at * 4, card)) continue;
    seen[at] = 1;
    const [x, y] = [at % width, Math.floor(at / width)];
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return { x, y, width, height };
    next.push(at - 1, at + 1, at - width, at + width);
  }
  return null;
}

for (const view of VIEWS) {
  test(`F-032 Show more on ${view} has a line above it and none on its other sides`, async ({ page }) => {
    await page.goto(SCREENS[view], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    const more = page.getByRole("button", { name: /^Show \d+ more$/ });
    await expect(more).toBeVisible();
    await page.addStyleTag({ content: "*{transition:none!important}" });

    for (const theme of THEMES) {
      await page.evaluate(
        ([all, name]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(name as string);
        },
        [THEMES, theme] as const,
      );
      await shot(page, `${view}-${theme}`, more);
      const { line, seen } = await more.evaluate(sidesOf);
      expect.soft(seen, `${theme}: visible sides`).toEqual([`top ${line}`]);
    }

    // A key press first, or the browser would not show the focus.
    await page.keyboard.press("Tab");
    await more.focus();
    const { ring, seen } = await more.evaluate(sidesOf);
    expect(seen, "sides with keyboard focus").toEqual(["top", "right", "bottom", "left"].map((side) => `${side} ${ring}`));
  });

  test(`F-202 the last Show more on ${view} hands the focus to the first new row`, async ({ page }) => {
    await page.goto(SCREENS[view], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    const more = page.getByRole("button", { name: /^Show \d+ more$/ });
    await expect(more).toBeVisible();
    // Kept as an element, because the button it is found from goes away.
    const list = await more.evaluateHandle((button) => button.previousElementSibling!);
    const rows = () => list.evaluate((el) => el.children.length);

    let shown = 0;
    while (await more.isVisible()) {
      shown = await rows();
      await more.press("Enter");
      await expect.poll(rows).toBeGreaterThan(shown);
    }
    await shot(page, `${view}-last-press`);
    const focused = await list.evaluate((el) =>
      [...el.children].findIndex((row) => row.contains(document.activeElement)),
    );
    expect.soft(focused, "row with the focus").toBe(shown);
    const [top, bottom] = await list.evaluate((el, n) => {
      const box = el.children[n].getBoundingClientRect();
      return [box.top, box.bottom - innerHeight];
    }, shown);
    expect.soft(top, "first new row starts on screen").toBeGreaterThanOrEqual(0);
    expect.soft(bottom, "first new row ends on screen").toBeLessThanOrEqual(0);
  });

  test(`F-202 the outline around the row that gets the focus on ${view} has no gap`, async ({ page }) => {
    await page.goto(SCREENS[view], { waitUntil: "networkidle" });
    await page.locator("main:not([aria-busy])").waitFor();
    await page.addStyleTag({ content: "*{transition:none!important}" });
    const more = page.getByRole("button", { name: /^Show \d+ more$/ });
    await expect(more).toBeVisible();
    while (await more.isVisible()) await more.press("Enter");

    const focused = page.locator("main :focus");
    await expect(focused).toHaveCount(1);
    for (const theme of THEMES) {
      await page.evaluate(
        ([all, name]) => {
          document.documentElement.classList.remove(...all);
          document.documentElement.classList.add(name as string);
        },
        [THEMES, theme] as const,
      );
      await shot(page, `${view}-outline-${theme}`);
      const box = (await focused.boundingBox())!;
      const picture = await page.screenshot({
        clip: { x: box.x - 4, y: box.y - 4, width: box.width + 8, height: box.height + 8 },
      });
      const gap = await page.evaluate(leakFrom, picture.toString("base64"));
      expect.soft(gap, `${theme}: where the inside of the row reaches the outside`).toBeNull();
    }
  });
}
