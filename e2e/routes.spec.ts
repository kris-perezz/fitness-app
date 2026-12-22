import { test, expect } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const ROUTES = [
  "/log",
  "/log/month",
  "/foods",
  "/recipes",
  "/recipes/[id]",
  "/goals",
  "/progress",
  "/trends",
  "/train",
  "/train/[id]",
  "/exercise/[id]",
  "/privacy",
  "/terms",
  "/no-such-page",
];

const ids: Record<string, string> = { "/exercise/[id]": "bench_press" };
let db: SupabaseClient;

test.beforeAll(async () => {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMAIL, TEST_PASSWORD } = process.env;
  db = createClient(NEXT_PUBLIC_SUPABASE_URL!, NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: TEST_EMAIL!, password: TEST_PASSWORD! });
  if (error) throw error;
  const user_id = data.user.id;

  const recipe = await db.from("recipes").insert({ user_id, name: "Route check", servings: 2 }).select("id").single();
  if (recipe.error) throw recipe.error;
  ids["/recipes/[id]"] = recipe.data.id;

  // Long past and ended, so it is never the open session or today's.
  const workout = await db
    .from("workouts")
    .insert({ user_id, log_date: "2020-01-01", started_at: "2020-01-01T12:00:00Z", ended_at: "2020-01-01T13:00:00Z" })
    .select("id")
    .single();
  if (workout.error) throw workout.error;
  ids["/train/[id]"] = workout.data.id;
});

test.afterAll(async () => {
  if (ids["/recipes/[id]"]) await db.from("recipes").delete().eq("id", ids["/recipes/[id]"]);
  if (ids["/train/[id]"]) await db.from("workouts").delete().eq("id", ids["/train/[id]"]);
});

for (const route of ROUTES) {
  test.skip(`${route} loads without errors`, async ({ page }) => {
    const missing = route === "/no-such-page";
    const path = route.replace("[id]", ids[route] ?? "");
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && !(missing && r.url().endsWith(path))) problems.push(`${r.status()} ${r.url()}`);
    });

    const response = await page.goto(path);
    expect(response?.status()).toBe(missing ? 404 : 200);
    // The skeleton is a busy main; the page itself is not.
    await expect(page.locator("main:not([aria-busy])")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page.getByText("Couldn't load this page")).toBeHidden();
    expect(problems).toEqual([]);
  });
}
