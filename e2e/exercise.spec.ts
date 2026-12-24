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
async function addSessions(reps: number[]) {
  const add = async (table: string, rows: object[]) => {
    const { data, error } = await db.from(table).insert(rows).select("id");
    if (error) throw new Error(`${table}: ${error.message}`);
    return data.map(({ id }) => id as string);
  };
  const workouts = await add("workouts", DATES.map((log_date) => ({
    user_id, log_date, started_at: `${log_date}T18:00:00Z`, ended_at: `${log_date}T19:00:00Z`,
  })));
  added.push(...workouts);
  const lift = await db.from("exercises").select("name, muscle_group, primary_muscles, secondary_muscles").eq("id", LIFT).single();
  if (lift.error) throw lift.error;
  const slots = await add("workout_exercises", workouts.map((workout_id) => ({
    workout_id, exercise_id: LIFT, sort_order: 0, ...lift.data,
  })));
  await add("workout_sets", slots.map((workout_exercise_id, n) => ({
    workout_exercise_id, set_index: 0, set_type: "straight", load_lb: 100 + n * 5, reps: reps[n], rir: 2,
  })));
}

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
