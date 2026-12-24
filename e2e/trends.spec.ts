import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Locator, type Page } from "./test";
import { SEED_TODAY } from "../scripts/fix/seed-data.mjs";
import { shot } from "./shots";

// The account without data, because the other one has a full month.
test.use({ storageState: { cookies: [], origins: [] } });

let db: SupabaseClient;
let user_id: string;
let settings: object;

test.beforeAll(async () => {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMPTY_EMAIL, TEST_PASSWORD } = process.env;
  db = createClient(NEXT_PUBLIC_SUPABASE_URL!, NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: TEST_EMPTY_EMAIL!, password: TEST_PASSWORD! });
  if (error) throw error;
  user_id = data.user.id;
  const before = await db.from("nutrition_settings").select("*").eq("user_id", user_id).single();
  if (before.error) throw before.error;
  settings = before.data;
  // Goal lines are drawn only in strict mode.
  const strict = await db.from("nutrition_settings").update({ strict_mode: true, onboarded: true }).eq("user_id", user_id);
  if (strict.error) throw strict.error;
});

test.afterEach(async () => {
  for (const table of ["intake_entries", "day_goals"]) {
    const { error } = await db.from(table).delete().eq("user_id", user_id);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
});

test.afterAll(async () => {
  const { error } = await db.from("nutrition_settings").update(settings).eq("user_id", user_id);
  if (error) throw error;
});

const datesBack = (agos: number[]) =>
  agos.map((ago) => new Date(Date.parse(SEED_TODAY) - ago * 86_400_000).toISOString().slice(0, 10));

/** Logs lunch on the last days, stores a goal on some of them, and opens Trends as that account. */
async function openTrends(page: Page, days: number, goalsAgo: number[]) {
  const entries = await db.from("intake_entries").insert(datesBack([...Array(days).keys()]).map((log_date) => ({
    user_id, log_date, meal: "Lunch", name: "Test lunch", qty: 1, unit: "serving", estimate: true,
    kcal: 600, protein_g: 40, fat_g: 20, carb_g: 60,
  })));
  if (entries.error) throw entries.error;
  const goals = await db.from("day_goals").insert(datesBack(goalsAgo).map((log_date) => ({
    user_id, log_date, calorie_goal: 2000, protein_goal_g: 150, carb_goal_g: 200, fat_goal_g: 65,
  })));
  if (goals.error) throw goals.error;

  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(process.env.TEST_EMPTY_EMAIL!);
  await page.getByLabel("Password").fill(process.env.TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/log");
  await page.goto("/trends", { waitUntil: "networkidle" });
  await expect(page.getByText(`${days} of the last 30 days logged`)).toBeVisible();
}

/** How long the goal line is in px. A goal on a single day has a path without any length. */
const lineLength = (card: Locator) =>
  card.locator("path.recharts-line-curve").evaluateAll((paths) =>
    paths.reduce((sum, path) => sum + (path as SVGPathElement).getTotalLength(), 0),
  );

for (const { days, drawn } of [{ days: 4, drawn: false }, { days: 5, drawn: true }]) {
  test(`F-205 Trends with ${days} logged days explains the bar and the line only if they are drawn`, async ({ page }) => {
    await openTrends(page, days, [...Array(days).keys()]);
    await shot(page, `${days}-days`);
    for (const [title, average] of [["Daily calories", "600 cal"], ["Daily protein", "40 g"]]) {
      const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: title }) });
      await expect.soft(card.locator("svg.recharts-surface"), `${title}: chart`).toHaveCount(drawn ? 1 : 0);
      expect.soft((await lineLength(card)) > 1, `${title}: goal line`).toBe(drawn);
      const text = (await card.locator("p").allInnerTexts()).join(" · ");
      expect.soft(text, title).toContain(`Daily average ${average}`);
      expect.soft(text.includes("A few more logged days"), `${title}: asks for more days`).toBe(!drawn);
      expect.soft(text.includes("Dashed line is your goal"), `${title}: explains the line`).toBe(drawn);
      expect.soft(text.includes("Outlined bar is today so far"), `${title}: explains the bar`).toBe(drawn);
    }
  });
}

test("F-205 Trends does not explain a goal line when no two days in a row have a goal", async ({ page }) => {
  // Today always has one, from the settings.
  await openTrends(page, 5, [2, 4]);
  await shot(page, "goals-apart");
  for (const title of ["Daily calories", "Daily protein"]) {
    const card = page.locator("[data-slot=card]", { has: page.getByRole("heading", { name: title }) });
    await expect.soft(card.locator("svg.recharts-surface"), `${title}: chart`).toHaveCount(1);
    expect.soft(await lineLength(card), `${title}: goal line`).toBeLessThanOrEqual(1);
    const text = (await card.locator("p").allInnerTexts()).join(" · ");
    expect.soft(text, title).toContain("Outlined bar is today so far");
    expect.soft(text, title).not.toContain("Dashed line is your goal");
  }
});
