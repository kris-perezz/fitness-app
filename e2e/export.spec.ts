import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { test, expect } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";

type Row = Record<string, unknown>;

/** What the privacy page says the app keeps, and where it is stored. The keys sort each table's rows. */
const KEPT: Record<string, Record<string, string[]>> = {
  "food entries": { intake_entries: ["id"] },
  "foods and recipes you save": { foods: ["id"], recipes: ["id"], recipe_ingredients: ["id"] },
  "workouts and sets": { workouts: ["id"], workout_exercises: ["id"], workout_sets: ["id"], exercises: ["id"] },
  "weigh-ins": { weigh_ins: ["log_date"] },
  "your goals and settings": {
    nutrition_settings: ["user_id"],
    day_goals: ["log_date"],
    pinned_exercises: ["exercise_id"],
  },
  "health data, such as step counts": { daily_steps: ["log_date"], health_samples: ["metric", "measured_at"] },
};

/** Tables that also hold rows of other people or of everyone. */
const MADE_BY = ["foods", "exercises"];

test("F-179 the export holds every kind of data the privacy page names, complete and nobody else's", async ({ page }) => {
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key, TEST_EMAIL: email, TEST_PASSWORD: password } = process.env;
  const db = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: login, error: refused } = await db.auth.signInWithPassword({ email: email!, password: password! });
  expect(refused).toBeNull();

  const stored = async (table: string, keys: string[]) => {
    const rows: Row[] = [];
    for (let from = 0; ; from += 500) {
      let query = db.from(table).select("*").range(from, from + 499);
      for (const column of keys) query = query.order(column);
      if (MADE_BY.includes(table)) query = query.eq("created_by", login.user!.id);
      const { data, error } = await query;
      expect(error, `reading ${table}`).toBeNull();
      rows.push(...data!);
      if (data!.length < 500) return rows;
    }
  };

  await open(page, SCREENS.privacy);
  const words = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  expect(words).toContain("Your email address");
  for (const kind of Object.keys(KEPT)) expect(words, "the privacy page names it").toContain(kind);

  await open(page, SCREENS.goals);
  const saved = page.waitForEvent("download");
  await page.locator("main").getByRole("button", { name: "Export my data" }).click();
  const file = JSON.parse(readFileSync(await (await saved).path(), "utf8"));

  // Compared without printing it: anyone can read the logs of GitHub.
  expect.soft(file.email === email, "the email address").toBe(true);
  for (const [kind, tables] of Object.entries(KEPT)) {
    for (const [table, keys] of Object.entries(tables)) {
      const id = (row: Row) => keys.map((column) => row[column]).join(" ");
      const kept = await stored(table, keys);
      expect(kept.length, `${table} has something to export`).toBeGreaterThan(0);
      const given: Row[] = file[table] ?? [];
      expect.soft(given.length, `${kind}: rows of ${table}`).toBe(kept.length);
      const exported = new Map(given.map((row) => [id(row), JSON.stringify(row)]));
      const wrong = kept.filter((row) => exported.get(id(row)) !== JSON.stringify(row));
      expect.soft(wrong.length, `${kind}: rows of ${table} that are missing or differ`).toBe(0);
    }
  }
});
