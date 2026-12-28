import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "./test";
import { OVERLAYS } from "../scripts/fix/measure/overlays.mjs";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { SEED_RECIPE_ID, SEED_WORKOUT_ID } from "../scripts/fix/seed-data.mjs";
import { answerLabel, upload } from "./label";
import { open } from "./press";
import { shot } from "./shots";

test.use({ isMobile: true, hasTouch: true });

let db: SupabaseClient;
let user_id: string;

test.beforeAll(async () => {
  const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMAIL, TEST_PASSWORD } = process.env;
  const user = createClient(NEXT_PUBLIC_SUPABASE_URL!, NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await user.auth.signInWithPassword({ email: TEST_EMAIL!, password: TEST_PASSWORD! });
  if (error) throw error;
  user_id = data.user.id;
  // Users may not delete an exercise, not even the one a test has just made.
  db = createClient(NEXT_PUBLIC_SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
});

type Row = { id: string } & Record<string, unknown>;

/** What each table holds of this account, or of the one recipe or workout the test is on. */
const HELD = {
  intake_entries: ["user_id", () => user_id],
  recipes: ["user_id", () => user_id],
  foods: ["created_by", () => user_id],
  exercises: ["created_by", () => user_id],
  recipe_ingredients: ["recipe_id", () => SEED_RECIPE_ID],
  workout_exercises: ["workout_id", () => SEED_WORKOUT_ID],
} as const;
type Table = keyof typeof HELD;

async function rowsOf(table: Table): Promise<Row[]> {
  const [owner, id] = HELD[table];
  // The newest, because one answer holds at most a thousand.
  const { data, error } = await db.from(table).select("*").eq(owner, id()).order("created_at", { ascending: false }).limit(900);
  if (error) throw error;
  return data as Row[];
}

/** Runs the steps, which get the rows that came since, and deletes those afterwards. */
async function withNewRows(tables: Table[], steps: (added: (table: Table) => Promise<Row[]>) => Promise<void>) {
  const before = new Set<string>();
  for (const table of tables) for (const { id } of await rowsOf(table)) before.add(id);
  const added = async (table: Table) => (await rowsOf(table)).filter(({ id }) => !before.has(id));
  try {
    await steps(added);
  } finally {
    for (const table of tables) {
      const { error } = await db.from(table).delete().in("id", (await added(table)).map(({ id }) => id));
      if (error) throw error;
    }
  }
}

/** The server stores the next saves, but their answers never arrive. Later ones are saved as usual. */
async function loseAnswers(page: Page, count = 1) {
  let left = count;
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST" || left === 0) return route.fallback();
    left -= 1;
    await route.fetch();
    return route.abort();
  });
}

const sheet = (page: Page) => page.getByRole("dialog");
const pressIn = (page: Page, name: string) => sheet(page).getByRole("button", { name, exact: true }).click();
const failures = (page: Page) => page.locator("[data-sonner-toast]").filter({ hasText: "No connection. Try again." });

async function openSheet(page: Page, view: "addsheet" | "addingredient" | "exercisepicker" | "newrecipe") {
  for (const target of OVERLAYS[view].press) await target(page).click();
  await sheet(page).waitFor();
  await page.waitForTimeout(700);
}

async function pickFood(page: Page, name: string) {
  await sheet(page).getByPlaceholder("Search for a food").fill(name);
  await sheet(page).getByRole("listitem").getByRole("button").filter({ hasText: name }).first().click();
  await expect(sheet(page).locator("#qty, #ingredient_qty")).toBeFocused();
  // A second press at the same place is ignored for a moment.
  await page.waitForTimeout(600);
}

async function lost(page: Page, count = 1) {
  await expect(failures(page)).toHaveCount(count);
  await page.waitForTimeout(600);
}

const amount = (page: Page) => sheet(page).locator("#qty, #ingredient_qty");

async function addButter(page: Page, qty: string) {
  await openSheet(page, "addsheet");
  await pickFood(page, "Butter");
  await amount(page).fill(qty);
  await pressIn(page, "Add");
}

test("F-164 a food whose answer was lost is stored once when it is sent again", async ({ page }) => {
  await withNewRows(["intake_entries"], async (added) => {
    await open(page, SCREENS.log);
    await loseAnswers(page, 2);
    await addButter(page, "3");
    await lost(page);
    await pressIn(page, "Add");
    await lost(page, 2);
    await pressIn(page, "Add");
    await expect(page.getByText("Added to Breakfast")).toBeVisible();
    await open(page, SCREENS.log);
    await shot(page, "food", page.locator("main li").filter({ hasText: "3 tbsp" }).first());
    expect((await added("intake_entries")).map(({ qty }) => qty)).toEqual([3]);
  });
});

test("F-164 a food sent again with another amount, from a sheet opened again, is stored once with that amount", async ({ page }) => {
  await withNewRows(["intake_entries"], async (added) => {
    await open(page, SCREENS.log);
    await loseAnswers(page);
    await addButter(page, "3");
    await lost(page);
    await pressIn(page, "Close");
    await expect(sheet(page)).toHaveCount(0);
    await page.waitForTimeout(600);
    await addButter(page, "4");
    await expect(page.getByText("Added to Breakfast")).toBeVisible();
    expect((await added("intake_entries")).map(({ qty }) => qty)).toEqual([4]);
  });
});

test("F-164 the same food can be added twice on purpose", async ({ page }) => {
  await withNewRows(["intake_entries"], async (added) => {
    await open(page, SCREENS.log);
    await addButter(page, "3");
    await expect(page.getByText("Added to Breakfast")).toBeVisible();
    await pressIn(page, "Close");
    await expect(sheet(page)).toHaveCount(0);
    await page.waitForTimeout(600);
    await addButter(page, "3");
    await expect.poll(async () => (await added("intake_entries")).length).toBe(2);
  });
});

test("F-164 a food whose answer was lost can be added once more after it was seen on Food", async ({ page }) => {
  await withNewRows(["intake_entries"], async (added) => {
    await open(page, SCREENS.log);
    await loseAnswers(page);
    await addButter(page, "3");
    await lost(page);
    await pressIn(page, "Back");
    await page.waitForTimeout(600);
    // Food is loaded ahead of time, so it is only read anew after something was saved.
    await pickFood(page, "Basa Fillet");
    await pressIn(page, "Add");
    await expect(page.getByText("Added to Breakfast")).toBeVisible();
    await pressIn(page, "Close");
    await expect(sheet(page)).toHaveCount(0);
    await page.waitForTimeout(600);
    const tab = (name: string) =>
      page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name }).filter({ visible: true }).click();
    await tab("Progress");
    await expect(page).toHaveURL(/\/progress$/);
    await page.locator("main:not([aria-busy])").waitFor();
    await tab("Food");
    await expect(page.locator("main li").filter({ hasText: "Butter" }).filter({ hasText: "3 tbsp" })).toHaveCount(1);
    await addButter(page, "5");
    const butter = async () => (await added("intake_entries")).filter(({ name }) => name === "Butter");
    await expect.poll(async () => (await butter()).map(({ qty }) => qty).sort()).toEqual([3, 5]);
  });
});

test("F-164 a described food whose answer was lost is stored once when it is sent again", async ({ page }) => {
  await withNewRows(["intake_entries"], async (added) => {
    await open(page, SCREENS.log);
    await loseAnswers(page);
    await openSheet(page, "addsheet");
    await pressIn(page, "Describe");
    await sheet(page).getByLabel("Name", { exact: true }).fill("Made-up stew");
    const calories = sheet(page).getByLabel("Calories", { exact: true });
    await calories.fill("300");
    // Add is away while a field has the focus.
    await calories.blur();
    await page.waitForTimeout(600);
    await pressIn(page, "Add");
    await lost(page);
    await pressIn(page, "Add");
    await expect(page.getByText("Added to Breakfast")).toBeVisible();
    expect((await added("intake_entries")).map(({ name }) => name)).toEqual(["Made-up stew"]);
  });
});

test("F-164 a label whose answer was lost is stored once when it is sent again", async ({ page }) => {
  await withNewRows(["foods"], async (added) => {
    await open(page, SCREENS.log);
    await loseAnswers(page);
    await answerLabel(page);
    await openSheet(page, "addsheet");
    await pressIn(page, "Label");
    await upload(page, sheet(page), "tap");
    await expect(sheet(page).getByLabel("Name", { exact: true })).toHaveValue("Made-up crackers");
    await page.waitForTimeout(600);
    await pressIn(page, "Save food");
    await lost(page);
    await pressIn(page, "Save food");
    await expect(sheet(page).getByRole("heading", { name: "Made-up crackers" })).toBeVisible();
    expect((await added("foods")).map(({ name }) => name)).toEqual(["Made-up crackers"]);
  });
});

test("F-164 a new recipe whose answer was lost is stored once when it is sent again", async ({ page }) => {
  await withNewRows(["recipes"], async (added) => {
    await open(page, SCREENS.recipes);
    await loseAnswers(page);
    await openSheet(page, "newrecipe");
    await sheet(page).getByRole("textbox").fill("Made-up adobo");
    await pressIn(page, "Create");
    await lost(page);
    await pressIn(page, "Create");
    await expect(page).toHaveURL(/\/recipes\/[\w-]+$/);
    const recipes = await added("recipes");
    expect(recipes.map(({ name }) => name)).toEqual(["Made-up adobo"]);
    expect(page.url(), "the recipe that was opened").toContain(recipes[0].id);
  });
});

test("F-164 a copied recipe whose answer was lost is stored once, with its ingredients, when it is sent again", async ({ page }) => {
  await withNewRows(["recipes"], async (added) => {
    await open(page, SCREENS.recipe);
    await loseAnswers(page);
    const copy = page.locator("main").getByRole("button", { name: "Duplicate recipe" });
    await copy.click();
    await lost(page);
    await copy.click();
    await expect(page).not.toHaveURL(new RegExp(SEED_RECIPE_ID));
    const recipes = await added("recipes");
    expect(recipes).toHaveLength(1);
    expect(page.url(), "the recipe that was opened").toContain(recipes[0].id);
    const { data } = await db.from("recipe_ingredients").select("food_id").eq("recipe_id", recipes[0].id);
    expect(data, "its ingredients").toHaveLength((await rowsOf("recipe_ingredients")).length);
  });
});

test("F-164 an ingredient whose answer was lost is stored once when it is sent again", async ({ page }) => {
  await withNewRows(["recipe_ingredients"], async (added) => {
    await open(page, SCREENS.recipe);
    await loseAnswers(page);
    await openSheet(page, "addingredient");
    await pickFood(page, "Butter");
    await amount(page).fill("3");
    await pressIn(page, "Add ingredient");
    await lost(page);
    await amount(page).fill("4");
    await pressIn(page, "Add ingredient");
    await expect(sheet(page)).toHaveCount(0);
    expect((await added("recipe_ingredients")).map(({ qty }) => qty)).toEqual([4]);
  });
});

test("F-164 a lift whose answer was lost is in the workout once when it is picked again", async ({ page }) => {
  await withNewRows(["workout_exercises"], async (added) => {
    await open(page, SCREENS.workout);
    await loseAnswers(page);
    const pick = async () => {
      await openSheet(page, "exercisepicker");
      await sheet(page).getByPlaceholder("Search exercises").fill("leg press");
      await sheet(page).locator("li button").first().click();
      await expect(sheet(page)).toHaveCount(0);
    };
    await pick();
    await lost(page);
    await pick();
    const lifts = page.getByRole("button", { name: /^Remove leg press/i });
    await expect(lifts.first()).toBeVisible();
    await page.waitForTimeout(600);
    expect(await added("workout_exercises")).toHaveLength(1);

    // Now that it is on the screen, picking it means a second one.
    await pick();
    await expect(lifts).toHaveCount(2);
    await expect.poll(async () => (await added("workout_exercises")).length).toBe(2);
  });
});

test("F-164 a new exercise whose answer was lost is stored once when it is sent again", async ({ page }) => {
  await withNewRows(["workout_exercises", "exercises"], async (added) => {
    await open(page, SCREENS.workout);
    await loseAnswers(page);
    await openSheet(page, "exercisepicker");
    await pressIn(page, "Create an exercise");
    await sheet(page).getByLabel("Name", { exact: true }).fill("Made-up press");
    await sheet(page).getByRole("combobox").first().click();
    await page.getByRole("option", { name: "Chest", exact: true }).click();
    await page.waitForTimeout(600);
    await pressIn(page, "Create and add");
    await lost(page);
    await pressIn(page, "Create and add");
    await expect(page.getByRole("button", { name: /^Remove Made-up press/ })).toBeVisible();
    expect((await added("exercises")).map(({ name }) => name)).toEqual(["Made-up press"]);
    expect(await added("workout_exercises"), "in the workout").toHaveLength(1);
  });
});
