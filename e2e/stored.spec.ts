import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "./test";
import { SCREENS } from "../scripts/fix/measure/screens.mjs";
import { SEED_RECIPE_ID, SEED_TODAY, SEED_WORKOUT_ID } from "../scripts/fix/seed-data.mjs";
import { open } from "./press";
import { shot } from "./shots";

test.use({ isMobile: true, hasTouch: true });

let db: SupabaseClient;
let user_id: string;

test.beforeAll(async () => {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMAIL, TEST_PASSWORD } = process.env;
  db = createClient(NEXT_PUBLIC_SUPABASE_URL!, NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: TEST_EMAIL!, password: TEST_PASSWORD! });
  if (error) throw error;
  user_id = data.user.id;
});

/** Every table these actions write to, parents first, with the column that names a row. */
const TABLES = {
  nutrition_settings: "user_id",
  day_goals: "log_date",
  foods: "id",
  recipes: "id",
  recipe_ingredients: "id",
  intake_entries: "id",
  workouts: "id",
  workout_exercises: "id",
  workout_sets: "id",
  weigh_ins: "log_date",
} as const;
type Table = keyof typeof TABLES;
type Row = Record<string, unknown>;
type Stored = Record<Table, Map<string, Row>>;

async function readAll(): Promise<Stored> {
  const tables = await Promise.all(
    Object.entries(TABLES).map(async ([table, key]) => {
      // Of the foods, those of other accounts can be read as well.
      const query = db.from(table).select("*");
      const { data, error } = await (table === "foods" ? query.eq("created_by", user_id) : query);
      if (error) throw error;
      // One answer holds at most a thousand rows, so more would be missed without a word.
      expect(data.length, `${table}: rows in one answer`).toBeLessThan(1000);
      return [table, new Map((data as Row[]).map((row) => [String(row[key]), row]))];
    }),
  );
  return Object.fromEntries(tables);
}

type Change = { table: Table; was: Row | null; is: Row | null; columns: string[] };

function changesBetween(before: Stored, after: Stored): Change[] {
  return (Object.keys(TABLES) as Table[]).flatMap((table) =>
    [...new Set([...before[table].keys(), ...after[table].keys()])].flatMap((key) => {
      const [was, is] = [before[table].get(key) ?? null, after[table].get(key) ?? null];
      const columns = Object.keys(was ?? is!).filter(
        (column) => column !== "updated_at" && JSON.stringify(was?.[column]) !== JSON.stringify(is?.[column]),
      );
      return columns.length > 0 ? [{ table, was, is, columns }] : [];
    }),
  );
}

let before: Stored;
const changes = async () => changesBetween(before, await readAll());
/** The changes in short: which tables, and whether a row is new, gone or different. */
const summary = async () =>
  (await changes()).map(({ table, was, is }) => `${table}: ${was === null ? "new" : is === null ? "gone" : "changed"}`).sort();

test.beforeEach(async () => {
  before = await readAll();
});

test.afterEach(async ({ page }) => {
  // Leaving the page sends a delete that still waits, which has to be over before the rows are put back.
  await page.goto("about:blank");
  await page.waitForTimeout(500);
  const left = await changes();
  for (const table of (Object.keys(TABLES) as Table[]).toReversed()) {
    const added = left.filter((change) => change.table === table && change.was === null).map(({ is }) => is![TABLES[table]]);
    if (added.length === 0) continue;
    const { error } = await db.from(table).delete().in(TABLES[table], added);
    if (error) throw error;
  }
  for (const table of Object.keys(TABLES) as Table[]) {
    const lost = left.filter((change) => change.table === table && change.was !== null).map(({ was }) => was!);
    if (lost.length === 0) continue;
    const { error } = await db.from(table).upsert(lost);
    if (error) throw error;
  }
  expect(await summary(), "put back").toEqual([]);
});

const dialog = (page: Page) => page.getByRole("dialog");
const main = (page: Page) => page.locator("main:not([aria-busy])");
const message = (page: Page, text: string) => page.locator("[data-sonner-toast]").filter({ hasText: text });
const undo = (page: Page) => page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" });
/** Long enough for a sheet to have slid in or out, and for a press at the same place to count again. */
const settle = (page: Page) => page.waitForTimeout(700);

const confirm = (page: Page, name: string) =>
  page.getByRole("alertdialog").getByRole("button", { name, exact: true }).click();

const failSaves = (page: Page, status?: number) =>
  page.route("**/*", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    return status ? route.fulfill({ status, contentType: "text/plain", body: "Internal Server Error" }) : route.abort();
  });

/** As a phone does when another app is opened, and when this one is opened again. */
const look = (page: Page, state: "hidden" | "visible") =>
  page.evaluate((to) => {
    Object.defineProperty(document, "visibilityState", { value: to, configurable: true });
    Object.defineProperty(document, "hidden", { value: to === "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

const entryRow = (page: Page, name: string) => page.locator("main li button.text-left").filter({ hasText: name });
const firstLift = (page: Page) => page.locator("main [data-slot=card]", { has: page.getByRole("heading", { level: 2 }) }).first();

async function openEntry(page: Page, name: string, date = SEED_TODAY) {
  await open(page, `${SCREENS.log}?date=${date}`);
  await entryRow(page, name).first().click();
  await settle(page);
}

async function openSet(page: Page, number: number) {
  await open(page, SCREENS.workout);
  await firstLift(page).getByRole("button", { name: `Edit set ${number}` }).click();
  await settle(page);
}

/** What waits behind Undo: how to delete one, and where it stands on the screen. */
const DELETES = {
  "an entry": {
    table: "intake_entries",
    path: SCREENS.log,
    remove: async (page: Page) => {
      await openEntry(page, "Butter");
      await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    },
    row: (page: Page) => entryRow(page, "Butter"),
  },
  "a weigh-in": {
    table: "weigh_ins",
    path: SCREENS.progress,
    remove: async (page: Page) => {
      await open(page, SCREENS.progress);
      await page.getByRole("button", { name: /^Edit Yesterday/ }).click();
      await settle(page);
      await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    },
    row: (page: Page) => page.getByRole("button", { name: /^Edit Yesterday/ }),
  },
  "a set": {
    table: "workout_sets",
    path: SCREENS.workout,
    remove: async (page: Page) => {
      await openSet(page, 4);
      await page.locator("main form").getByRole("button", { name: "Delete this set" }).click();
    },
    row: (page: Page) => firstLift(page).getByRole("button", { name: "Edit set 4" }),
  },
} as const;

for (const [name, { table, path, remove, row }] of Object.entries(DELETES)) {
  const picture = name.replaceAll(" ", "-");

  test(`F-185 ${name} that was deleted is as it was after Undo`, async ({ page }) => {
    await remove(page);
    await expect(row(page), "deleted").toHaveCount(0);
    await undo(page).click();
    await expect(row(page), "after Undo").toHaveCount(1);
    // Longer than a delete waits.
    await page.waitForTimeout(6000);
    expect(await summary(), "what is stored").toEqual([]);
    await open(page, path);
    await expect(row(page), "after a reload").toHaveCount(1);
  });

  test(`F-185 ${name} that was deleted is gone for good, and nothing else with it`, async ({ page }) => {
    await remove(page);
    await page.mouse.move(0, 0);
    await expect(undo(page)).toHaveCount(0, { timeout: 12_000 });
    await expect.poll(summary, "what is stored").toEqual([`${table}: gone`]);
    await open(page, path);
    await expect(row(page), "after a reload").toHaveCount(0);
  });

  test(`F-185 ${name} whose delete failed comes back and says why`, async ({ page }) => {
    await failSaves(page);
    await remove(page);
    await expect(row(page), "deleted").toHaveCount(0);
    await page.mouse.move(0, 0);
    await expect(message(page, "No connection. Try again.")).toBeVisible({ timeout: 12_000 });
    await expect(row(page), "after the failure").toHaveCount(1);
    expect(await summary(), "what is stored").toEqual([]);
  });

  test(`F-185 ${name} deleted before the app was left is not offered back once it is gone`, async ({ page }) => {
    await remove(page);
    await expect(undo(page)).toBeVisible();
    await look(page, "hidden");
    await expect.poll(summary, "sent when the app is left").toEqual([`${table}: gone`]);
    await look(page, "visible");
    await settle(page);
    await shot(page, `${picture}-back-in-the-app`);
    const offered = await undo(page).isVisible();
    if (offered) await undo(page).click();
    await settle(page);
    await shot(page, `${picture}-after-undo`);
    expect.soft(offered, "Undo is offered for what is gone").toBe(false);
    await expect.soft(row(page), "shown although it is gone").toHaveCount(0, { timeout: 1000 });
  });
}

const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name }).filter({ visible: true }).click();

/** To another tab and back, well within the time a delete waits. */
const LEAVE: Record<keyof typeof DELETES, { away: (page: Page) => Promise<void>; back: (page: Page) => Promise<unknown> }> = {
  "an entry": { away: (page) => tab(page, "Progress"), back: (page) => tab(page, "Food") },
  "a weigh-in": { away: (page) => tab(page, "Food"), back: (page) => tab(page, "Progress") },
  // Train opens the list of workouts, so the way back to one is the phone's Back.
  "a set": { away: (page) => tab(page, "Progress"), back: (page) => page.goBack() },
};

for (const [name, { table, path, remove, row }] of Object.entries(DELETES)) {
  const picture = name.replaceAll(" ", "-");
  const { away, back } = LEAVE[name as keyof typeof DELETES];
  const at = (page: Page) => page.waitForURL((url) => url.pathname === new URL(path, url).pathname);

  async function removeAndLeave(page: Page) {
    await remove(page);
    await expect(row(page), "deleted").toHaveCount(0);
    await away(page);
    await page.waitForURL((url) => url.pathname !== new URL(path, url).pathname);
    await main(page).waitFor();
  }
  async function comeBack(page: Page) {
    await back(page);
    await at(page);
    await main(page).waitFor();
    await settle(page);
  }

  test(`F-282 ${name} that was deleted stays away after a change of tab`, async ({ page }) => {
    await removeAndLeave(page);
    await comeBack(page);
    await expect(undo(page), "the delete still waits").toBeVisible();
    await shot(page, `${picture}-back-while-it-waits`);
    await expect.soft(row(page), "while the delete waits").toHaveCount(0, { timeout: 1000 });
    await page.mouse.move(0, 0);
    await expect(undo(page)).toHaveCount(0, { timeout: 12_000 });
    await expect.poll(summary, "what is stored").toEqual([`${table}: gone`]);
    await settle(page);
    await shot(page, `${picture}-once-it-is-gone`);
    await expect.soft(row(page), "once it is gone").toHaveCount(0, { timeout: 1000 });
  });

  test(`F-282 Undo after a change of tab brings ${name} back on the screen that is open`, async ({ page }) => {
    await removeAndLeave(page);
    await comeBack(page);
    await expect.soft(row(page), "while the delete waits").toHaveCount(0, { timeout: 1000 });
    await undo(page).click();
    await expect(row(page), "after Undo").toHaveCount(1);
    // Longer than a delete waits.
    await page.waitForTimeout(6000);
    expect(await summary(), "what is stored").toEqual([]);
    await expect(row(page), "later").toHaveCount(1);
  });

  test(`F-282 ${name} whose delete failed after a change of tab comes back and says why`, async ({ page }) => {
    await failSaves(page);
    await removeAndLeave(page);
    await comeBack(page);
    await expect.soft(row(page), "while the delete waits").toHaveCount(0, { timeout: 1000 });
    await page.mouse.move(0, 0);
    await expect(message(page, "No connection. Try again.")).toBeVisible({ timeout: 12_000 });
    await expect(row(page), "after the failure").toHaveCount(1);
    expect(await summary(), "what is stored").toEqual([]);
  });

  test(`F-282 ${name} whose delete was sent from another tab is gone on the way back`, async ({ page }) => {
    await removeAndLeave(page);
    await page.mouse.move(0, 0);
    await expect(undo(page)).toHaveCount(0, { timeout: 12_000 });
    await expect.poll(summary, "what is stored").toEqual([`${table}: gone`]);
    await comeBack(page);
    await expect(row(page)).toHaveCount(0);
  });
}

test("F-282 a new weigh-in for a deleted day is not deleted by the old delete after a change of tab", async ({ page }) => {
  const { remove, row } = DELETES["a weigh-in"];
  await remove(page);
  await LEAVE["a weigh-in"].away(page);
  await page.waitForURL(/\/log/);
  await main(page).waitFor();
  await LEAVE["a weigh-in"].back(page);
  await page.waitForURL(/\/progress/);
  await main(page).waitFor();
  await page.getByRole("button", { name: /December 21st, 2026/ }).click();
  await settle(page);
  await dialog(page).getByLabel(/^Weight in/).fill("161.3");
  await dialog(page).getByRole("button", { name: /^(Weigh in|Save)$/ }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page), "on the screen").toContainText("161.3");
  await page.mouse.move(0, 0);
  // Longer than a delete waits.
  await page.waitForTimeout(7000);
  const all = await changes();
  expect(all.map(({ table, is }) => [table, is && Number(is.weight_lb)])).toEqual([["weigh_ins", 161.3]]);
  await expect(row(page), "later").toContainText("161.3");
});

const press = (page: Page, name: string | RegExp) => main(page).getByRole("button", { name, exact: true }).first().click();

test("F-185 another amount changes the figures of that entry in proportion, and nothing else", async ({ page }) => {
  await openEntry(page, "Butter");
  await dialog(page).getByRole("button", { name: "Edit amount" }).click();
  await settle(page);
  await dialog(page).getByLabel(/^Amount in/).fill("1.5");
  await dialog(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  const [change, ...others] = await changes();
  expect(others).toEqual([]);
  const { was, is } = change as { was: Row; is: Row };
  expect([was.qty, is.qty]).toEqual([0.5, 1.5]);
  for (const figure of ["kcal", "protein_g", "fat_g", "carb_g", "fiber_g", "sodium_mg"]) {
    expect.soft(Number(is[figure]), figure).toBeCloseTo(Number(was[figure]) * 3, 3);
  }
  for (const kept of ["name", "unit", "meal", "log_date", "food_id", "estimate", "created_at"]) {
    expect.soft(is[kept], kept).toEqual(was[kept]);
  }
});

test("F-185 another meal changes only the meal of that entry", async ({ page }) => {
  await openEntry(page, "Butter");
  await dialog(page).getByRole("radio", { name: "Snacks" }).click();
  await expect(message(page, "Moved to Snacks")).toBeVisible();
  const all = await changes();
  expect(all.map(({ table, is, columns }) => [table, columns, is!.meal])).toEqual([["intake_entries", ["meal"], "Snacks"]]);
});

test("F-185 an entry saved as a food makes that food, and links the entry to it", async ({ page }) => {
  await openEntry(page, "Restaurant ramen", "2026-12-18");
  await dialog(page).getByRole("button", { name: "Save as food" }).click();
  await expect(message(page, "Saved Restaurant ramen to your foods")).toBeVisible();
  const all = await changes();
  const food = all.find(({ table }) => table === "foods")!.is!;
  const entry = all.find(({ table }) => table === "intake_entries")!;
  expect(all).toHaveLength(2);
  expect(food).toMatchObject({ name: "Restaurant ramen", kcal: 920, protein_g: 38, fat_g: 41, carb_g: 98, sodium_mg: 2150, source: "manual" });
  expect(entry.columns).toEqual(["food_id"]);
  expect(entry.is!.food_id).toBe(food.id);
});

test("F-185 a corrected food leaves what was logged alone", async ({ page }) => {
  await open(page, SCREENS.foods);
  await page.getByRole("button", { name: "Corner cafe grilled" }).click();
  await settle(page);
  await dialog(page).getByLabel("Calories", { exact: true }).fill("640");
  await dialog(page).getByRole("button", { name: "Save changes" }).click();
  await expect(dialog(page)).toHaveCount(0);
  const [change, ...others] = await changes();
  expect(others).toEqual([]);
  expect(change.table).toBe("foods");
  expect(Number(change.is!.kcal)).toBe(640);
});

test("F-185 another amount of an ingredient changes the recipe and its food, and leaves what was logged alone", async ({ page }) => {
  await open(page, SCREENS.recipe);
  const amount = page.getByLabel(/^Amount of /).first();
  await amount.fill("900");
  await amount.press("Enter");
  await expect.poll(summary).toEqual(["foods: changed", "recipe_ingredients: changed"]);
  const all = await changes();
  expect(all.find(({ table }) => table === "recipe_ingredients")!.columns).toEqual(["qty"]);
  const food = all.find(({ table }) => table === "foods")!;
  expect(food.is!.id).toBe(`recipe_${SEED_RECIPE_ID}`);
  expect(Number(food.is!.protein_g), "protein of a serving").toBeGreaterThan(Number(food.was!.protein_g));
});

test("F-185 a removed ingredient takes nothing else out of the recipe", async ({ page }) => {
  await open(page, SCREENS.recipe);
  await press(page, /^Remove /);
  await confirm(page, "Remove");
  await expect.poll(summary).toEqual(["foods: changed", "recipe_ingredients: gone"]);
});

test("F-185 a deleted recipe goes with its ingredients, and its food and what was logged stay", async ({ page }) => {
  await open(page, SCREENS.recipe);
  await press(page, "Delete recipe");
  await confirm(page, "Delete");
  await expect(page).toHaveURL(/\/recipes$/);
  const lines = [...before.recipe_ingredients.values()].filter(({ recipe_id }) => recipe_id === SEED_RECIPE_ID);
  expect(lines.length).toBeGreaterThan(0);
  expect(await summary()).toEqual([...lines.map(() => "recipe_ingredients: gone"), "recipes: gone"]);
});

test("F-185 a changed set stores what was typed, and nothing else", async ({ page }) => {
  await openSet(page, 2);
  const form = page.locator("main form");
  await form.getByLabel(/^Load/).fill("102.5");
  await form.getByLabel("Reps", { exact: true }).fill("4");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form).toHaveCount(0);
  const all = await changes();
  expect(all.map(({ table, columns }) => [table, columns.toSorted()])).toEqual([["workout_sets", ["load_lb", "reps"]]]);
  expect([Number(all[0].is!.load_lb), all[0].is!.reps]).toEqual([102.5, 4]);
});

test("F-185 a set deleted from the middle moves the later ones up", async ({ page }) => {
  await openSet(page, 2);
  await page.locator("main form").getByRole("button", { name: "Delete this set" }).click();
  await look(page, "hidden");
  await expect.poll(summary).toEqual(["workout_sets: changed", "workout_sets: changed", "workout_sets: gone"]);
  const moved = (await changes()).filter(({ is }) => is !== null);
  expect(moved.map(({ columns }) => columns)).toEqual([["set_index"], ["set_index"]]);
  expect(moved.map(({ is }) => is!.set_index).toSorted()).toEqual([1, 2]);
});

test("F-185 a removed lift goes with its own sets only", async ({ page }) => {
  await open(page, SCREENS.workout);
  await press(page, /^Remove /);
  await confirm(page, "Remove");
  await expect.poll(summary).toEqual(["workout_exercises: gone", ...Array(4).fill("workout_sets: gone")]);
});

test("F-185 a deleted session goes with its own lifts and sets only", async ({ page }) => {
  await open(page, SCREENS.workout);
  await press(page, "Delete session");
  await confirm(page, "Delete");
  await expect(page).toHaveURL(/\/train$/);
  const lifts = [...before.workout_exercises.values()].filter(({ workout_id }) => workout_id === SEED_WORKOUT_ID);
  const sets = [...before.workout_sets.values()].filter((set) => lifts.some(({ id }) => id === set.workout_exercise_id));
  expect(sets.length).toBeGreaterThan(0);
  expect(await summary()).toEqual([
    ...lifts.map(() => "workout_exercises: gone"),
    ...sets.map(() => "workout_sets: gone"),
    "workouts: gone",
  ]);
});

test("F-185 a corrected weigh-in keeps its note", async ({ page }) => {
  await open(page, SCREENS.progress);
  const noted = [...before.weigh_ins.values()].find(({ note }) => note !== null)!;
  await page.getByRole("button", { name: /December 5th, 2026/ }).click();
  await settle(page);
  await dialog(page).getByLabel(/^Weight in/).fill("161.3");
  await dialog(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  const all = await changes();
  expect(all.map(({ table, columns }) => [table, columns])).toEqual([["weigh_ins", ["weight_lb"]]]);
  expect(all[0].is).toMatchObject({ log_date: noted.log_date, note: noted.note, weight_lb: 161.3 });
});

test("F-185 new goals count for today and leave the goals of earlier days alone", async ({ page }) => {
  await open(page, SCREENS.goals);
  await page.getByLabel("Daily calories").fill("2345");
  await page.getByLabel("Daily calories").blur();
  await press(page, "Save");
  await expect(message(page, "Goals saved")).toBeVisible();
  const all = await changes();
  expect(all.map(({ table }) => table)).toEqual(["nutrition_settings", "day_goals"]);
  for (const { is } of all) expect(Number(is!.calorie_goal)).toBe(2345);
  expect(all[1].is!.log_date).toBe(SEED_TODAY);
});

type Send = {
  /** Up to the press that sends it. */
  send: (page: Page) => Promise<void>;
  /** What must be the same after the failure as before it. */
  kept: (page: Page) => Promise<unknown>;
  /** Opens the screen, and types whatever is to be sent. */
  start: (page: Page) => Promise<void>;
};

/** Those that e2e/failed.spec.ts does not try. */
const SENDS: Record<string, Send> = {
  "saving an entry as a food": {
    start: (page) => openEntry(page, "Restaurant ramen", "2026-12-18"),
    send: (page) => dialog(page).getByRole("button", { name: "Save as food" }).click(),
    kept: (page) => dialog(page).getByRole("heading", { level: 2 }).last().innerText(),
  },
  "changing the amount of an ingredient": {
    start: (page) => open(page, SCREENS.recipe),
    send: async (page) => {
      await page.getByLabel(/^Amount of /).first().fill("900");
      await page.getByLabel(/^Amount of /).first().press("Enter");
    },
    // The stored amount comes back, because it is the one that counts.
    kept: (page) => page.getByLabel(/^Amount of /).first().inputValue(),
  },
  "removing an ingredient": {
    start: (page) => open(page, SCREENS.recipe),
    send: async (page) => {
      await press(page, /^Remove /);
      await confirm(page, "Remove");
    },
    kept: (page) => page.getByLabel(/^Amount of /).count(),
  },
  "changing a set": {
    start: async (page) => {
      await openSet(page, 2);
      await page.locator("main form").getByLabel("Reps", { exact: true }).fill("4");
    },
    send: (page) => page.locator("main form").getByRole("button", { name: "Save", exact: true }).click(),
    kept: (page) => page.locator("main form").getByLabel("Reps", { exact: true }).inputValue(),
  },
  "removing a lift": {
    start: (page) => open(page, SCREENS.workout),
    send: async (page) => {
      await press(page, /^Remove /);
      await confirm(page, "Remove");
    },
    kept: (page) => page.locator("main h2").allInnerTexts(),
  },
  "deleting a session": {
    start: (page) => open(page, SCREENS.workout),
    send: async (page) => {
      await press(page, "Delete session");
      await confirm(page, "Delete");
    },
    kept: async (page) => [page.url(), await page.locator("main h2").allInnerTexts()],
  },
  "finishing a session": {
    start: async (page) => {
      const { data, error } = await db.from("workouts").insert({ user_id, log_date: SEED_TODAY }).select("id").single();
      if (error) throw error;
      await open(page, `/train/${data.id}`);
    },
    send: (page) => press(page, "Finish session"),
    kept: async (page) => page.url(),
  },
};

for (const [name, { start, send, kept }] of Object.entries(SENDS)) {
  test(`F-185 ${name} says why it failed and keeps what was there`, async ({ page }) => {
    await start(page);
    const stored = await summary();
    const was = await kept(page);
    for (const [text, status] of [["No connection. Try again.", undefined], ["Something went wrong. Try again.", 500]] as const) {
      await page.unroute("**/*");
      await failSaves(page, status);
      await send(page);
      await expect.soft(message(page, text), text).toBeVisible({ timeout: 3000 });
      await settle(page);
      expect.soft(await kept(page), `${text} what was there`).toEqual(was);
    }
    expect(await summary(), "what is stored").toEqual(stored);
  });
}
