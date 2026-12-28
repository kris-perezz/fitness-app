import { createClient } from "@supabase/supabase-js";
import { test, expect, type Locator, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { open } from "./press";
import { shot } from "./shots";

/** Every sheet in which something new is made, and the button in it that leads to the form. */
const FORMS = [
  { name: "a food from a label in Save a food", file: "foodsave", view: "foodsave", step: "Label" },
  { name: "a food from a label in the add sheet", file: "addsheet", view: "addsheet", step: "Label" },
  { name: "a new recipe", file: "newrecipe", view: "newrecipe", step: null },
  { name: "a new exercise", file: "exercisepicker", view: "exercisepicker", step: "Create an exercise" },
] as const;

async function openForm(page: Page, { view, step }: (typeof FORMS)[number]): Promise<Locator> {
  const { on, press, area } = OVERLAYS[view];
  await open(page, SCREENS[on as keyof typeof SCREENS]);
  for (const target of press) await target(page).click();
  const sheet = area(page);
  await sheet.waitFor();
  await page.waitForTimeout(700);
  if (step) await sheet.getByRole("button", { name: step, exact: true }).click();
  await page.waitForTimeout(700);
  return sheet;
}

for (const form of FORMS) {
  test(`F-166 ${form.name} is marked as private before it is made`, async ({ page }) => {
    for (const [width, size] of [[390, "100%"], [320, "200%"], [1440, "100%"]] as const) {
      const state = `${width} px, ${size} text`;
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript((to) => document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = to)), size);
      const sheet = await openForm(page, form);
      await shot(page, `${form.file}-${width}`);
      const mark = sheet.getByText("Private", { exact: true });
      await expect.soft(mark, `${state}: in sight`).toBeInViewport({ ratio: 1, timeout: 1000 });
      const cut = await mark.evaluateAll((all) =>
        all.filter((el) => {
          const words = document.createRange();
          words.selectNodeContents(el);
          const [text, box] = [words.getBoundingClientRect(), el.getBoundingClientRect()];
          return text.left < box.left || text.right > box.right || text.top < box.top || text.bottom > box.bottom;
        }).length,
      );
      expect.soft(cut, `${state}: cut`).toBe(0);
    }
  });
}

test("F-166 another account cannot see the foods, recipes and exercises somebody made", async () => {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMAIL, TEST_EMPTY_EMAIL, TEST_PASSWORD } = process.env;
  const signIn = async (email: string) => {
    const db = createClient(NEXT_PUBLIC_SUPABASE_URL!, NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    const { data, error } = await db.auth.signInWithPassword({ email, password: TEST_PASSWORD! });
    if (error) throw error;
    return { db, id: data.user.id };
  };
  const maker = await signIn(TEST_EMAIL!);
  const other = await signIn(TEST_EMPTY_EMAIL!);
  const made = {
    foods: (db: typeof maker.db) => db.from("foods").select("id").eq("created_by", maker.id).not("source", "in", "(cnf,off)"),
    recipes: (db: typeof maker.db) => db.from("recipes").select("id").eq("user_id", maker.id),
    exercises: (db: typeof maker.db) => db.from("exercises").select("id").eq("created_by", maker.id),
  };
  for (const [table, rows] of Object.entries(made)) {
    const [own, seen] = [await rows(maker.db), await rows(other.db)];
    expect(own.error ?? seen.error, table).toBeNull();
    expect(own.data!.length, `${table} of the maker`).toBeGreaterThan(0);
    expect(seen.data, `${table} the other account sees`).toEqual([]);
  }
});
