"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authUser, createClient, plain } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { fetchOffProduct, isBarcode, searchOff, type OffSearchResult } from "@/lib/off";
import { fetchCnfFood, searchCnf, type CnfSearchResult } from "@/lib/cnf";
import type { LabelDraft } from "@/lib/label";
import { generatedFood, recipeFoodId, type RecipeDetails, type RecipeLine } from "@/lib/recipe";
import {
  sourceRank,
  type Food,
  type FoodSource,
  type IntakeEntry,
  MEALS,
  type Macros,
  type Meal,
} from "@/lib/food";
import { scaleMicros, toMicros, type Micros } from "@/lib/micros";
import {
  AMOUNT,
  DESCRIPTION_LENGTH,
  ENTRY,
  GOAL,
  GOAL_WEIGHT_LB,
  NAME_LENGTH,
  NUTRIENTS,
  lengthFault,
  rangeFault,
  refusal,
  tooMuch,
} from "@/lib/faults";
import { toDayGoal, type DayGoal } from "@/lib/goals";
import { BAD_ROW_ID, isRowId } from "@/lib/row-id";
import { serverToday } from "@/lib/server-time";

export type NewEntry = Macros & {
  /**
   * S38. Scaled at log time and stored on the row, like every other figure
   * here. Absent stays absent: a food with no iron figure writes no iron key,
   * so a day's total is over the entries that actually knew.
   */
  micros: Micros;
  sugar_g: number | null;
  log_date: string;
  meal: Meal;
  food_id: string | null;
  name: string;
  /** S100. Required rather than optional, so every call site says explicitly
   * whether this entry has one -- a catalog food logged by quantity has none. */
  description: string | null;
  qty: number;
  unit: string;
  estimate: boolean;
};

/**
 * The stored row is RETURNED, not just written. The log holds its window in the
 * browser so that changing day is a filter rather than a fetch, which means a
 * new entry has to arrive as data -- a revalidate alone would leave the screen
 * showing the day it was already showing, minus the food just added.
 *
 * The browser names the row, so that a save whose answer was lost can be sent again: `once` in lib/once.ts.
 */
export async function addEntry(
  entry: NewEntry,
  id: string,
): Promise<{ entry: IntakeEntry | null; error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { entry: null, error: "Not signed in" };

  const invalid = await validateEntry(entry);
  if (invalid) return { entry: null, error: invalid };
  if (!isRowId(id)) return { entry: null, error: BAD_ROW_ID };

  // Named fields only: the browser's object is not trusted to carry nothing else.
  const row = {
    id,
    user_id: user.id,
    log_date: entry.log_date,
    meal: entry.meal,
    food_id: entry.food_id,
    name: entry.name.trim(),
    description: entry.description?.trim() || null,
    qty: entry.qty,
    unit: entry.unit,
    estimate: entry.estimate === true,
    kcal: entry.kcal,
    protein_g: entry.protein_g,
    fat_g: entry.fat_g,
    carb_g: entry.carb_g,
    fiber_g: entry.fiber_g,
    sodium_mg: entry.sodium_mg,
    sugar_g: entry.sugar_g,
    micros: toMicros(entry.micros),
  };

  const { data, error } = await supabase
    .from("intake_entries")
    .upsert(row)
    .select(ENTRY_COLUMNS)
    .single();
  if (error) return { entry: null, error: plain(error) };

  await seedDayGoal(supabase, user.id, entry.log_date);

  revalidatePath("/log");
  return { entry: data as unknown as IntakeEntry, error: null };
}

/** In range, finite, and not null unless `nullable`. */
function inRange(n: unknown, min: number, max: number, nullable = false): boolean {
  if (n === null) return nullable;
  return typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function validateEntry(entry: NewEntry): Promise<string | null> {
  if (typeof entry.name !== "string" || !entry.name.trim()) return "Enter a name";
  const nameFault = lengthFault(entry.name, "Name", NAME_LENGTH);
  if (nameFault) return nameFault;
  if (!MEALS.includes(entry.meal)) return "Pick a meal";
  if (typeof entry.log_date !== "string" || !DATE.test(entry.log_date)) return "Pick a day";
  if (entry.log_date > (await serverToday())) return "That day hasn't happened yet";
  const amountFault = rangeFault(entry.qty, AMOUNT);
  if (amountFault) return amountFault;
  if (typeof entry.unit !== "string" || !entry.unit || entry.unit.length > 40) return "Pick a unit";
  if (entry.food_id !== null && typeof entry.food_id !== "string") return "Unknown food";
  if (entry.description != null) {
    if (typeof entry.description !== "string") return "Enter a description";
    const descriptionFault = lengthFault(entry.description, "Description", DESCRIPTION_LENGTH);
    if (descriptionFault) return descriptionFault;
  }
  for (const key of NUTRIENTS) {
    if (!inRange(entry[key], 0, ENTRY[key].max, key === "sodium_mg")) return refusal(ENTRY[key]);
  }
  if (!inRange(entry.sugar_g, 0, 5_000, true)) return "Sugar is out of range";
  return null;
}

/**
 * S60. The FIRST entry on a day locks in that day's goal, so a prescription
 * changed later never re-grades it -- an insert only, never an update: a day
 * that already has a row, because it already had an entry or because the
 * goal was saved on it directly (`saveGoals`), keeps what it has.
 *
 * Reads today's LIVE prescription rather than taking one as a parameter, so a
 * back-dated entry -- the log tab pages to any day up to today -- stores what
 * is on file now under that day. Today's numbers are all this feature knows
 * about a day that predates it, which is the honest starting point.
 *
 * Failure here is not failure of the entry that triggered it: the entry has
 * already been written, and a day left ungraded degrades to exactly the state
 * a user with no goals set is already in.
 */
async function seedDayGoal(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  logDate: string,
) {
  const { data: row } = await supabase
    .from("nutrition_settings")
    .select("*")
    .maybeSingle();
  // Sign-up defaults are nobody's decision (0035), so they grade nothing.
  if (!row || row.onboarded === false) return;
  const settings = {
    calorie_goal: row.calorie_goal,
    protein_goal_g: row.protein_goal_g,
    carb_goal_g: row.carb_goal_g,
    fat_goal_g: row.fat_goal_g,
  };

  const { error } = await supabase
    .from("day_goals")
    .upsert(
      { user_id: userId, log_date: logDate, ...settings },
      { onConflict: "user_id,log_date", ignoreDuplicates: true },
    );
  if (error) console.error("day_goals seed failed", plain(error));
}

/** What the log screen reads. `micros` and `sugar_g` are stored and not shown. */
const ENTRY_COLUMNS =
  "id, log_date, food_id, name, description, meal, qty, unit, estimate, kcal, protein_g, fat_g, carb_g, fiber_g, sodium_mg";

/**
 * Every entry between two days, for the window the log tab pages through.
 *
 * The mirror of `loadTrainingWindow`, and it exists for the same reason: the
 * day on screen is client state, so stepping to a day already held costs
 * nothing and only the edges of the window ever reach the network.
 */
export async function loadIntakeWindow(
  from: string,
  to: string,
): Promise<{ entries: IntakeEntry[]; dayGoals: DayGoal[]; error: string | null }> {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!day.test(from) || !day.test(to)) return { entries: [], dayGoals: [], error: "Bad date range" };

  const supabase = await createClient();
  // Together, not in sequence: the log tab grows both by the same stretch of
  // days at once, and chaining them would spend a second round trip to learn
  // dates the first one already named.
  const [{ data, error }, { data: goalRows, error: goalError }] = await Promise.all([
    supabase
      .from("intake_entries")
      .select(ENTRY_COLUMNS)
      .gte("log_date", from)
      .lte("log_date", to)
      .order("created_at", { ascending: true }),
    supabase
      .from("day_goals")
      .select("log_date, calorie_goal, protein_goal_g, carb_goal_g, fat_goal_g")
      .gte("log_date", from)
      .lte("log_date", to),
  ]);
  if (error) return { entries: [], dayGoals: [], error: plain(error) };

  return {
    entries: (data ?? []) as unknown as IntakeEntry[],
    // Silent on its own error: a day whose goal failed to load renders as a
    // day with no goal, which is a real and already-handled state rather than
    // a broken one.
    dayGoals: goalError ? [] : (goalRows ?? []).map(toDayGoal),
    error: null,
  };
}

/**
 * S103/S89. What the month calendar needs to know about a day: whether
 * anything is logged (S103's plain fill) and the four macro totals a day's
 * rings (S89) read against its `day_goals` row. One row serves both, since
 * `intake_days` already sums all of it.
 */
export type DayLog = {
  log_date: string;
  item_count: number;
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
};

function toDayLog(row: {
  log_date: unknown;
  item_count: unknown;
  kcal: unknown;
  protein_g: unknown;
  carb_g: unknown;
  fat_g: unknown;
}): DayLog {
  return {
    log_date: row.log_date as string,
    item_count: Number(row.item_count),
    kcal: Number(row.kcal),
    protein_g: Number(row.protein_g),
    carb_g: Number(row.carb_g),
    fat_g: Number(row.fat_g),
  };
}

/**
 * Every day between two months that has anything logged, for the window
 * `/log/month` pages through -- and, only when `includeGoals` is set, the
 * dated goal each of those days is read against (S89).
 *
 * The mirror of `loadTrainingWindow` and `loadIntakeWindow` above, for the
 * same reason: the month on screen is client state, so paging into a month
 * already held costs nothing and only the edges of the window ever reach the
 * network. `includeGoals` follows the page's own strict-mode gate -- calm's
 * plain filled dot (S103) never needs a goal, so it never asks for one.
 */
export async function loadIntakeDaysWindow(
  from: string,
  to: string,
  includeGoals: boolean,
): Promise<{ days: DayLog[]; dayGoals: DayGoal[]; error: string | null }> {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!day.test(from) || !day.test(to)) return { days: [], dayGoals: [], error: "Bad date range" };

  const supabase = await createClient();
  const [{ data, error }, goalsResult] = await Promise.all([
    supabase
      .from("intake_days")
      .select("log_date, item_count, kcal, protein_g, carb_g, fat_g")
      .gte("log_date", from)
      .lte("log_date", to),
    includeGoals
      ? supabase
          .from("day_goals")
          .select("log_date, calorie_goal, protein_goal_g, carb_goal_g, fat_goal_g")
          .gte("log_date", from)
          .lte("log_date", to)
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (error) return { days: [], dayGoals: [], error: plain(error) };

  return {
    days: (data ?? []).map(toDayLog),
    dayGoals: goalsResult.error ? [] : (goalsResult.data ?? []).map(toDayGoal),
    error: null,
  };
}

/**
 * S7's other half: correcting WHAT WAS EATEN rather than what the food is.
 *
 * Everything on the row scales by the ratio of the new amount to the old one --
 * macros, micros and sugar together -- so the entry stays the portion it always
 * was, at a different size. Nothing here reads the catalog: an entry keeps the
 * numbers it was logged with (S38), and a one-off with no food behind it can be
 * corrected the same way as anything else.
 */
export async function updateEntryQty(
  id: string,
  qty: number,
): Promise<{ entry: IntakeEntry | null; error: string | null }> {
  const amountFault = rangeFault(qty, AMOUNT);
  if (amountFault) return { entry: null, error: amountFault };

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("intake_entries")
    .select("qty, kcal, protein_g, fat_g, carb_g, fiber_g, sodium_mg, sugar_g, micros")
    .eq("id", id)
    .single();
  if (readError || !current) return { entry: null, error: readError ? plain(readError) : "Entry not found" };

  // An entry stored with no amount has no ratio to scale by, and dividing by it
  // would write NaN across the row.
  if (!current.qty || current.qty <= 0) return { entry: null, error: "Could not change that." };
  const factor = qty / current.qty;
  const macros = {
    kcal: current.kcal * factor,
    protein_g: current.protein_g * factor,
    fat_g: current.fat_g * factor,
    carb_g: current.carb_g * factor,
    fiber_g: current.fiber_g * factor,
    sodium_mg: current.sodium_mg * factor,
  };
  const over = tooMuch(macros);
  if (over) return { entry: null, error: over };

  const { data, error } = await supabase
    .from("intake_entries")
    .update({
      qty,
      ...macros,
      sugar_g: current.sugar_g === null ? null : current.sugar_g * factor,
      micros: scaleMicros(toMicros(current.micros), factor),
    })
    .eq("id", id)
    .select(ENTRY_COLUMNS)
    .single();
  if (error) return { entry: null, error: plain(error) };

  revalidatePath("/log");
  return { entry: data as unknown as IntakeEntry, error: null };
}

/** Logged under the wrong meal or day. Nothing else about the entry changes. */
export async function moveEntry(
  id: string,
  change: { meal?: Meal; date?: string },
): Promise<{ entry: IntakeEntry | null; error: string | null }> {
  const { meal, date } = change;
  if (meal !== undefined && !MEALS.includes(meal)) return { entry: null, error: "Pick a meal" };
  if (
    date !== undefined &&
    (!DATE.test(date) ||
      date < "2000-01-01" ||
      Number.isNaN(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      date > (await serverToday()))
  ) {
    return { entry: null, error: "Pick a valid day" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("intake_entries")
    .update({ ...(meal && { meal }), ...(date && { log_date: date }) })
    .eq("id", id)
    .select(ENTRY_COLUMNS)
    .single();
  if (error) return { entry: null, error: plain(error) };

  revalidatePath("/log");
  return { entry: data as unknown as IntakeEntry, error: null };
}

export async function deleteEntry(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("intake_entries").delete().eq("id", id);
  if (error) return { error: plain(error) };

  revalidatePath("/log");
  return { error: null };
}

export type Goals = {
  calorie_goal: number;
  protein_goal_g: number;
  carb_goal_g: number;
  fat_goal_g: number;
  /**
   * S60. Nullable, and the null means something specific: no goal on file. A
   * goal RATE of 0 is "maintain", which is a decision, not an absence -- so
   * these two must never be collapsed into a falsy check.
   */
  goal_weight_lb: number | null;
  /** Percent of body weight a week: negative loses, 0 maintains. */
  goal_rate_pct: number | null;
  /**
   * S69. What weights are SHOWN in. Storage stays pounds everywhere, so this
   * never changes a stored number -- deliberately not called `weight_unit`,
   * which already means something else on `foods` (S40).
   */
  display_weight_unit: "lb" | "kg";
  /**
   * S75. The whole of the tone feature: read at render time, written nowhere
   * else. Turning it off restores calm everywhere, including for days logged
   * while it was on (S77).
   */
  strict_mode: boolean;
  /** Left out when unchanged, so saving works before the column exists. */
  expenditure_enabled?: boolean;
};

export async function saveGoals(goals: Goals) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  for (const key of ["calorie_goal", "protein_goal_g", "carb_goal_g", "fat_goal_g"] as const) {
    if (!inRange(goals[key], 0, GOAL[key].max)) return { error: refusal(GOAL[key]) };
  }
  if (!inRange(goals.goal_weight_lb, GOAL_WEIGHT_LB.min, GOAL_WEIGHT_LB.max, true)) {
    return { error: "Goal weight is out of range" };
  }
  const pct = goals.goal_rate_pct;
  if (!inRange(pct, -1, 1, true) || (pct !== null && pct !== 0 && Math.abs(pct) < 0.25)) {
    return { error: "Rate must be 0.25% to 1% a week" };
  }
  if (goals.display_weight_unit !== "lb" && goals.display_weight_unit !== "kg") {
    return { error: "Pick lb or kg" };
  }

  const { error } = await supabase.from("nutrition_settings").upsert({
    user_id: user.id,
    calorie_goal: goals.calorie_goal,
    protein_goal_g: goals.protein_goal_g,
    carb_goal_g: goals.carb_goal_g,
    fat_goal_g: goals.fat_goal_g,
    goal_weight_lb: goals.goal_weight_lb,
    goal_rate_pct: goals.goal_rate_pct,
    display_weight_unit: goals.display_weight_unit,
    strict_mode: goals.strict_mode === true,
    ...(goals.expenditure_enabled === undefined
      ? {}
      : { expenditure_enabled: goals.strict_mode === true && goals.expenditure_enabled }),
    onboarded: true,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: plain(error) };

  // S60. Today's dated row is corrected along with the live prescription --
  // a typo fixed minutes after saving should not stick to today's food under
  // the wrong number. Every OTHER day's row is left exactly as it is: this is
  // the one write that is allowed to touch a day already on file, and only
  // because today IS "the current date" it is being saved as.
  const { error: dayError } = await supabase.from("day_goals").upsert(
    {
      user_id: user.id,
      log_date: await serverToday(),
      calorie_goal: goals.calorie_goal,
      protein_goal_g: goals.protein_goal_g,
      carb_goal_g: goals.carb_goal_g,
      fat_goal_g: goals.fat_goal_g,
    },
    { onConflict: "user_id,log_date" },
  );
  if (dayError) return { error: plain(dayError) };

  revalidatePath("/log");
  revalidatePath("/goals");
  // S69. The progress tab reads the unit and every weight on it changes.
  revalidatePath("/progress");
  // The trends charts draw a stepped goal line from day_goals (S83-S86).
  revalidatePath("/trends");
  return { error: null };
}

export type BarcodeResult =
  | { source: "catalog" | "remote"; food: Food; error: null }
  | { source: "miss"; food: null; error: null }
  | { source: "error"; food: null; error: string };

/** Local catalog first, Open Food Facts second. Never throws to the caller. */
export async function lookupBarcode(code: string): Promise<BarcodeResult> {
  const barcode = code.trim();
  if (!isBarcode(barcode)) return { source: "error", food: null, error: "Not a valid barcode" };

  const supabase = await createClient();
  const user = await authUser(supabase);

  // Plural now, not `.maybeSingle()`: since 0007 a barcode is unique per
  // creator rather than globally, so the same product can legitimately carry
  // one row per person. Which of them to believe is what the hierarchy decides.
  const { data, error } = await supabase.from("foods").select("*").eq("barcode", barcode);
  if (error) return { source: "error", food: null, error: plain(error) };

  const rows = (data ?? []) as (Food & { created_by: string | null })[];
  const best = bestBarcodeMatch(rows, user?.id ?? null);
  if (best) return { source: "catalog", food: best, error: null };

  const remote = await fetchOffProduct(barcode);
  if (remote.status === "error") return { source: "error", food: null, error: remote.message };
  if (remote.status === "miss") return { source: "miss", food: null, error: null };
  return { source: "remote", food: remote.food, error: null };
}

/**
 * Your own row always wins -- a correction you made to this product is the
 * whole reason you made it. Failing that, the most trustworthy source wins, and
 * a tie goes to whichever row was written last on the grounds that it saw the
 * more recent package.
 */
function bestBarcodeMatch<T extends Food & { created_by: string | null; created_at?: string }>(
  rows: T[],
  userId: string | null,
): T | null {
  if (rows.length === 0) return null;
  return rows.reduce((best, row) => {
    const mine = (r: T) => (userId !== null && r.created_by === userId ? 1 : 0);
    if (mine(row) !== mine(best)) return mine(row) > mine(best) ? row : best;
    const rank = sourceRank(row.source) - sourceRank(best.source);
    if (rank !== 0) return rank > 0 ? row : best;
    return (row.created_at ?? "") > (best.created_at ?? "") ? row : best;
  });
}

export async function saveScannedFood(food: Food) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const barcode = food.barcode ?? null;

  // Anything already sitting on this id or on this barcode is a row the lookup
  // would have found and preferred -- yours if you have one, somebody else's
  // otherwise. Either way it is the row the entry is about to point at, so
  // leave it exactly as it is and report success. Re-scanning a known product
  // is not a conflict, and overwriting it would undo a correction (S7).
  //
  // The barcode arm is scoped to the caller because uniqueness is (0007): a row
  // belonging to someone else does not stop you from keeping your own.
  const match = supabase.from("foods").select("id");
  const { data: existing, error: existingError } = await (barcode
    ? match.eq("barcode", barcode).eq("created_by", user.id)
    : match.eq("id", food.id)
  ).maybeSingle();
  if (existingError) return { error: plain(existingError) };
  if (existing) return { error: null };

  // This row is shared with everyone (0029), so its numbers come from Open
  // Food Facts directly, never from the browser that asked for it.
  if (!barcode || !isBarcode(barcode)) return { error: "Not a valid barcode" };
  const remote = await fetchOffProduct(barcode);
  if (remote.status === "error") return { error: remote.message };
  if (remote.status === "miss") return { error: "That product isn't on Open Food Facts" };

  const { error } = await adminClient().from("foods").insert({
    ...remote.food,
    created_by: user.id,
  });
  // 23505: a concurrent scan inserted it first. Same outcome as finding it above.
  if (error && error.code !== "23505") return { error: plain(error) };

  revalidatePath("/log");
  revalidatePath("/foods");
  return { error: null };
}

// -------------------------------------------------- Canadian Nutrient File
// S91. The generic half of the catalog. OFF is barcode-indexed and therefore
// useless for a chicken breast; CNF is Health Canada's own composition data and
// has no barcodes at all, which is exactly the complementary shape.
//
// Two actions rather than one, because they are two different moments. Searching
// is free and reversible and happens while the user types; materialising writes
// a catalog row everybody else will see, and only happens once they have chosen.

export async function searchCnfFoods(query: string): Promise<CnfSearchResult> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  // Not a data-protection measure -- CNF is public. It stops an unauthenticated
  // caller using this endpoint as a free proxy for a 471 KB fetch.
  if (!user) return { status: "error", message: "Not signed in" };

  return searchCnf(query);
}

/**
 * S96. The same door as `searchCnfFoods`, onto Open Food Facts by name.
 *
 * The auth check is doing MORE work here than it does for CNF. That one guards
 * a public dataset against being proxied for free; this one guards a shared
 * ten-requests-a-minute budget that every signed-in user draws from, because
 * the rate limit is per IP and the IP is this server's.
 */
export async function searchOffFoods(query: string): Promise<OffSearchResult> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { status: "error", message: "Not signed in" };

  return searchOff(query);
}

/**
 * Turn a chosen CNF row into a catalog food and hand it back.
 *
 * THE CACHED ROW IS THE CURATED CATALOG. Every deliberate choice made here
 * accumulates into `foods`, which is what makes the seed migration (S88) a
 * promotion of things that earned their place rather than a guess made up
 * front. It also means the second person to eat this food does not pay the
 * round trip.
 *
 * `created_by` is the caller, matching every other write path -- but the id is
 * the CNF food code, so two people choosing the same food collide on the
 * primary key rather than forking. That is correct here and not a bug: unlike a
 * barcode row, there is nothing person-specific to preserve. CNF said what it
 * said, and a correction is a fork under S7 like any other.
 */
export async function addCnfFood(
  code: number,
  description: string,
): Promise<{ food: Food | null; error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { food: null, error: "Not signed in" };

  const id = `cnf_${code}`;

  // Already in the catalog: return it rather than re-fetching. This is the
  // second-person case and the re-log case, and it is the whole point of
  // caching. Its own row wins over anything CNF would say now, because a fork
  // or a correction may have happened since (S7).
  const { data: existing } = await supabase.from("foods").select("*").eq("id", id).maybeSingle();
  if (existing) return { food: existing as Food, error: null };

  const result = await fetchCnfFood(code, description);
  if (result.status === "error") return { food: null, error: result.message };
  if (result.status === "miss") {
    return { food: null, error: "Health Canada has no usable nutrition for that food." };
  }

  // Micros ride INSIDE the food now (S36), so there is nothing to add here
  // beyond the owner -- the special case this insert used to carry is gone.
  const { error } = await adminClient().from("foods").insert({
    ...result.food,
    created_by: user.id,
  });
  // 23505: somebody else chose the same food first. Same outcome as finding it.
  if (error && error.code !== "23505") return { food: null, error: plain(error) };

  revalidatePath("/log");
  revalidatePath("/foods");
  return { food: result.food, error: null };
}

// ------------------------------------------------------- described estimates
// S100. The provider lives entirely in lib/describe.ts, and this action exists
// for the same two reasons readLabel does: the key never reaches the browser,
// and an unauthenticated caller cannot spend it. Nothing is written -- the
// numbers land in a form the user was already filling in, and every one of them
// is editable before anything reaches the database.

// ------------------------------------------------------------ label photos
// S4/S5. The provider lives entirely in lib/label.ts; this action exists so the
// key never reaches the browser and so an unauthenticated caller cannot spend
// it. Extraction produces a DRAFT -- nothing is written until the user has
// looked at every field and confirmed it (readLabel does not touch the
// database at all).

/**
 * Write a confirmed label draft to the catalog and hand back the saved food, so
 * the caller can drop straight into the existing quantity step.
 *
 * `verified` is true here and only here: it means "transcribed from a label",
 * which is what puts this row above an Open Food Facts guess in the source
 * hierarchy. A barcode is carried through when the label was reached from a
 * scan that missed, so the next scan of the same product finds this row first.
 */
export async function saveLabelFood(
  draft: LabelDraft,
  barcode: string | null,
  rowId: string,
): Promise<{ food: Food | null; error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { food: null, error: "Not signed in" };

  // The serving was read off the panel and has no field, so nobody could repair it.
  const invalid = validateEdit({ ...draft, grams_per_unit: null });
  if (invalid) return { food: null, error: invalid };
  if (!isRowId(rowId)) return { food: null, error: BAD_ROW_ID };

  const food: Food = {
    ...draft,
    id: `label_${rowId}`,
    aliases: [],
    barcode,
    verified: true,
    source: "label",
  };

  const { error } = await supabase.from("foods").upsert({ ...food, created_by: user.id });
  if (error) return { food: null, error: plain(error) };

  revalidatePath("/log");
  revalidatePath("/foods");
  return { food, error: null };
}

/**
 * S99. Turn an entry you typed into a food you can log again.
 *
 * THE GAP THIS CLOSES IS TOTAL. A typed one-off is terminal: the entry detail
 * offers "Edit food" only where `food_id` is set, so a dish with no label to
 * photograph and no ingredients to list -- a restaurant sandwich, a cafe drink
 * -- has to be retyped and re-derived every single time it is eaten.
 *
 * The entry that seeded this keeps its own numbers and its own `estimate` flag.
 * It is linked to the new food, which is what stops a second tap saving a
 * second copy.
 *
 * The food holds ONE unit of what the entry holds `qty` of, or 100 g / 100 ml
 * when the entry was weighed. Nothing here guesses a gram weight.
 */
export async function saveEntryAsFood(
  entryId: string,
): Promise<{ food: Food | null; error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { food: null, error: "Not signed in" };

  // Scoped to the user as well as the id, matching updateRecipe and
  // deleteRecipe: a wrong id fails as "not found" rather than reaching for
  // somebody else's row and relying on RLS to say no.
  const { data, error } = await supabase
    .from("intake_entries")
    .select("*")
    .eq("id", entryId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return { food: null, error: plain(error) };
  if (!data) return { food: null, error: "Entry not found" };

  const entry = data as {
    name: string;
    qty: number;
    unit: string;
    food_id: string | null;
    kcal: number;
    protein_g: number;
    fat_g: number;
    carb_g: number;
    fiber_g: number;
    sodium_mg: number | null;
    sugar_g: number | null;
    micros: Micros | null;
  };

  // Already a catalog food. Not an error the user can act on, and offering the
  // button at all in that case is the caller's bug rather than theirs.
  if (entry.food_id !== null) {
    return { food: null, error: "That entry already came from a food." };
  }

  const name = entry.name.trim();
  if (!name) return { food: null, error: "That entry has no name to save." };
  if (!(entry.qty > 0)) return { food: null, error: "That entry has no amount to save." };

  const weighed = entry.unit === "g" || entry.unit === "ml";
  const per = (weighed ? 100 : 1) / entry.qty;
  const scale = (n: number) => Math.round(n * per * 10) / 10;
  const scaleOrNull = (n: number | null) => (n == null ? null : scale(n));

  const food: Food = {
    id: `manual_${crypto.randomUUID()}`,
    name,
    aliases: [],
    basis: weighed ? "per_100g" : "per_unit",
    unit: entry.unit,
    grams_per_unit: null,
    // On per_unit the measure is only meaningful alongside a gram weight, and
    // there is none. "g" is the column's default rather than a claim.
    weight_unit: entry.unit === "ml" ? "ml" : "g",
    kcal: Math.round(entry.kcal * per),
    protein_g: scale(entry.protein_g),
    fat_g: scale(entry.fat_g),
    carb_g: scale(entry.carb_g),
    fiber_g: scale(entry.fiber_g),
    sodium_mg: scaleOrNull(entry.sodium_mg),
    sugar_g: scaleOrNull(entry.sugar_g),
    // Absent stays absent (S36): a typed entry carries `{}` and copying that
    // is right, where filling in zeroes would invent a claim.
    micros: Object.fromEntries(
      Object.entries(entry.micros ?? {}).map(([k, v]) => [k, scale(v as number)]),
    ) as Micros,
    // Nobody transcribed a package here -- the numbers came out of the same
    // head that typed the name.
    verified: false,
    source: "manual",
    barcode: null,
  };

  const { error: insertError } = await supabase
    .from("foods")
    .insert({ ...food, created_by: user.id });
  if (insertError) return { food: null, error: plain(insertError) };

  const { error: linkError } = await supabase
    .from("intake_entries")
    .update({ food_id: food.id })
    .eq("id", entryId)
    .eq("user_id", user.id);
  if (linkError) console.error("saveEntryAsFood link failed", plain(linkError));

  revalidatePath("/log");
  return { food, error: null };
}

// ------------------------------------------------------------- corrections
// S7. Open Food Facts has the US Premier Protein shake at 230 mg sodium; the
// Canadian packet says 250. Fixing that is a forward-looking edit and only ever
// a forward-looking edit -- intake_entries denormalises macros at log time, so
// every portion already logged keeps exactly what it was logged with, and the
// UI says so rather than leaving the user to wonder.

/** The fields a person can correct. Basis and unit are not among them: changing
 * what the numbers are quoted against would silently rescale the food. */
export type FoodEdit = {
  name: string;
  grams_per_unit: number | null;
  /** What `grams_per_unit` is measured in (S40). Editable because it was
   * backfilled by inspection in 0008 and can therefore be wrong. */
  weight_unit: "g" | "ml";
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  fiber_g: number;
  sodium_mg: number | null;
};

/**
 * Update in place when the row is yours, fork it when it is not.
 *
 * Both paths end with a row you own carrying your numbers; the difference is
 * only whether anybody else was relying on the old one. The seed set has no
 * creator at all, so every correction to it forks.
 */
export async function updateFood(
  id: string,
  edit: FoodEdit,
): Promise<{ food: Food | null; error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { food: null, error: "Not signed in" };

  const invalid = validateEdit(edit);
  if (invalid) return { food: null, error: invalid };

  const { data, error } = await supabase.from("foods").select("*").eq("id", id).maybeSingle();
  if (error) return { food: null, error: plain(error) };
  if (!data) return { food: null, error: "Food not found" };

  const current = data as Food & { created_by: string | null };

  // A recipe's foods row is generated output -- editing it here would be undone
  // by the next save. The recipe itself is the thing to change (S19).
  if (current.source === "recipe") {
    return { food: null, error: "Edit the recipe instead -- saving it rewrites these numbers." };
  }

  const shared = current.source === "cnf" || current.source === "off";
  const numbersChanged = (["kcal", "protein_g", "carb_g", "fat_g", "fiber_g", "sodium_mg"] as const).some(
    // Number(): a numeric column can arrive from PostgREST as a string.
    (key) => edit[key] !== (current[key] == null ? null : Number(current[key])),
  );
  // A rename or a serving size is not a correction of the numbers, so it leaves
  // where they came from alone. A shared row still forks into `manual`, or the
  // copy would be readable by everyone (0029).
  const keepsProvenance = !numbersChanged && !shared;

  const source: FoodSource = keepsProvenance
    ? current.source
    : current.source === "label"
      ? "label"
      : "manual";

  // S97. What the row descended from, kept because `source` no longer says it.
  // A second correction must not rewrite this to `manual` and lose the original
  // ancestry, so an already-forked row carries its own answer forward. A label
  // row keeps its source and therefore needs no ancestry at all.
  const derivedFrom: FoodSource | null = keepsProvenance
    ? (current.derived_from ?? null)
    : source === "label"
      ? null
      : current.source === "manual"
        ? (current.derived_from ?? null)
        : current.source;

  const fields = {
    name: edit.name.trim(),
    grams_per_unit: edit.grams_per_unit,
    // On a per_100g basis the measure IS the unit (0008), so accepting a
    // conflicting value here would break that rule from the outside.
    weight_unit: current.basis === "per_100g" ? current.unit : edit.weight_unit,
    kcal: edit.kcal,
    protein_g: edit.protein_g,
    carb_g: edit.carb_g,
    fat_g: edit.fat_g,
    fiber_g: edit.fiber_g,
    sodium_mg: edit.sodium_mg,
    // A label row stays a label row: correcting a misread digit does not change
    // where the numbers came from. Anything else becomes `manual`, because
    // after this they are no longer the database's numbers -- they are yours,
    // and the hierarchy ranks them above Open Food Facts accordingly.
    source,
    // ...but where they STARTED still matters, and for a CNF row it is a
    // licence obligation rather than a nicety (S97, 0028).
    derived_from: derivedFrom,
    // Somebody has now checked these against a package, which is what the
    // column has meant since 0001.
    verified: numbersChanged ? true : current.verified,
  };

  // A Health Canada or Open Food Facts row is shared (0029) even when you were
  // the first to add it, so it forks like the seed set does.
  if (current.created_by === user.id && !shared) {
    const { data: updated, error: updateError } = await supabase
      .from("foods")
      .update(fields)
      .eq("id", id)
      .select("*")
      .single();
    if (updateError) return { food: null, error: plain(updateError) };

    await republishRecipesUsing(supabase, user.id, id, id);
    revalidatePath("/log");
    revalidatePath("/foods");
    return { food: updated as Food, error: null };
  }

  // Fork. The barcode comes along -- per-owner uniqueness (0007) is what makes
  // that legal -- so the next scan of this product finds your row first.
  const fork = {
    ...current,
    ...fields,
    id: `food_${crypto.randomUUID()}`,
    aliases: current.aliases,
    created_by: user.id,
    created_at: undefined,
    supersedes: current.id,
  };
  delete (fork as { created_at?: unknown }).created_at;

  const { data: inserted, error: insertError } = await supabase
    .from("foods")
    .insert(fork)
    .select("*")
    .single();
  if (insertError) return { food: null, error: plain(insertError) };

  await republishRecipesUsing(supabase, user.id, current.id, fork.id);
  revalidatePath("/log");
  revalidatePath("/foods");
  return { food: inserted as Food, error: null };
}

/**
 * Take a food off your shelf (0032).
 *
 * Past portions are not disturbed: an entry carries its own name, macros and
 * micros from the moment it was written, so the row going away costs it the
 * pointer and nothing else (S7/S19). What it does cost is every FUTURE log --
 * searching for the food will no longer find it -- which is the point.
 */
export async function deleteFood(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const { data, error } = await supabase
    .from("foods")
    .select("id, source, created_by")
    .eq("id", id)
    .maybeSingle();
  if (error) return { error: plain(error) };
  if (!data) return { error: "Food not found" };

  const food = data as { id: string; source: FoodSource; created_by: string | null };

  // The shared half of the catalog belongs to everybody (0029). RLS refuses
  // this too; saying so here means a readable message instead of a delete that
  // reports success having matched no rows.
  if (food.created_by !== user.id) {
    return { error: "That food is not yours to delete." };
  }
  if (food.source === "cnf" || food.source === "off") {
    return { error: "Shared foods can't be deleted." };
  }

  // A recipe's row is generated output, and the next save of the recipe would
  // put it straight back (S19). Once the recipe is gone the row is an orphan
  // nothing will ever regenerate, and clearing it out is exactly what the shelf
  // is for -- so the guard asks whether the recipe still exists rather than
  // refusing every `recipe` row the way `updateFood` does.
  if (food.source === "recipe") {
    const { data: recipes, error: recipeError } = await supabase
      .from("recipes")
      .select("id")
      .eq("user_id", user.id);
    if (recipeError) return { error: plain(recipeError) };
    if ((recipes ?? []).some((r) => recipeFoodId(r.id as string) === food.id)) {
      return { error: "Delete the recipe instead -- this row is its output." };
    }
  }

  const { error: deleteError } = await supabase.from("foods").delete().eq("id", id);
  if (deleteError) {
    // `recipe_ingredients.food_id` stays RESTRICT (0032): a recipe missing an
    // ingredient has no macros, so the ingredient has to come out first.
    if (deleteError.code === "23503") {
      return { error: "This food is an ingredient in a recipe. Remove it there first." };
    }
    return { error: plain(deleteError) };
  }

  revalidatePath("/foods");
  revalidatePath("/log");
  return { error: null };
}

function validateEdit(edit: FoodEdit): string | null {
  if (!edit.name.trim()) return "Name is required";
  const nameFault = lengthFault(edit.name, "Name", NAME_LENGTH);
  if (nameFault) return nameFault;
  if (edit.weight_unit !== "g" && edit.weight_unit !== "ml") return "Measure must be g or ml";
  const numbers: (number | null)[] = [
    edit.grams_per_unit,
    edit.kcal,
    edit.protein_g,
    edit.carb_g,
    edit.fat_g,
    edit.fiber_g,
    edit.sodium_mg,
  ];
  for (const n of numbers) {
    if (n === null) continue;
    if (!Number.isFinite(n) || n < 0) return "Every number has to be zero or more";
  }
  if (edit.grams_per_unit !== null && edit.grams_per_unit <= 0) {
    // Absent is fine (an unknown serving size is unknown); zero is a typo.
    return "Serving size must be greater than zero, or left blank";
  }
  return null;
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ------------------------------------------------------------------ recipes
// A recipe is a saved definition, editable indefinitely (S15). Saving it
// publishes an ordinary `foods` row so logging a portion needs no new logging
// code (S16). Editing regenerates that row for FUTURE logs only: past entries
// keep the macros `intake_entries` denormalised at log time, so nothing here
// ever writes back to `intake_entries` (S19, same rule as S7).

export type RecipeRow = {
  id: string;
  name: string;
  servings: number;
  cooked_weight_g: number | null;
  created_at: string;
  updated_at: string;
};

export type RecipeIngredientRow = {
  id: string;
  recipe_id: string;
  food_id: string;
  /** COUNT for per_unit foods, GRAMS for per_100g foods -- as `scale()` reads it. */
  qty: number;
  sort_order: number;
};

/**
 * Unlike the other actions this returns an id alongside `error`: the caller has
 * just created a row it has no other way to address, and the ingredient actions
 * all need it.
 */
export async function createRecipe(
  details: RecipeDetails,
  id: string,
): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in", id: null };

  const invalid = validateDetails(details);
  if (invalid) return { error: invalid, id: null };
  if (!isRowId(id)) return { error: BAD_ROW_ID, id: null };

  const { error } = await supabase
    .from("recipes")
    .upsert({
      id,
      user_id: user.id,
      name: details.name.trim(),
      servings: details.servings,
      cooked_weight_g: details.cooked_weight_g,
    });
  if (error) return { error: plain(error), id: null };

  revalidatePath("/recipes");
  return { error: null, id };
}

/** Name / servings / cooked weight only; ingredients have their own actions. */
export async function updateRecipe(id: string, details: RecipeDetails) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const invalid = validateDetails(details);
  if (invalid) return { error: invalid };

  // RLS already scopes this to the caller; the explicit user_id filter means a
  // wrong id fails as "not found" rather than silently updating nothing.
  const { error } = await supabase
    .from("recipes")
    .update({
      name: details.name.trim(),
      servings: details.servings,
      cooked_weight_g: details.cooked_weight_g,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: plain(error) };

  revalidatePath("/recipes");
  return { error: null };
}

/**
 * A new recipe with the same ingredients, so a variation starts from the dish
 * it is a variation of rather than from an empty pot. Nothing is shared
 * afterwards -- the copy is an ordinary recipe, and editing it leaves the
 * original alone.
 *
 * No `foods` row is published here. A copy nobody has opened yet is not a dish
 * anybody can log, and `saveRecipe` publishes one the moment it is.
 */
export async function duplicateRecipe(
  id: string,
  copyId: string,
): Promise<{ error: string | null; id: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in", id: null };
  if (!isRowId(copyId)) return { error: BAD_ROW_ID, id: null };

  const { data: source, error: sourceError } = await supabase
    .from("recipes")
    .select("name, servings, cooked_weight_g")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (sourceError) return { error: plain(sourceError), id: null };
  if (!source) return { error: "Recipe not found", id: null };

  const { data: ingredients, error: linesError } = await supabase
    .from("recipe_ingredients")
    .select("food_id, qty, sort_order")
    .eq("recipe_id", id)
    .order("sort_order", { ascending: true });
  if (linesError) return { error: plain(linesError), id: null };

  const { error: insertError } = await supabase
    .from("recipes")
    .upsert({
      id: copyId,
      user_id: user.id,
      name: copyName(source.name as string),
      servings: source.servings as number,
      cooked_weight_g: source.cooked_weight_g as number | null,
    });
  if (insertError) return { error: plain(insertError), id: null };

  // An earlier try whose answer was lost may have put them in already.
  const { error: clearError } = await supabase.from("recipe_ingredients").delete().eq("recipe_id", copyId);
  if (clearError) return { error: plain(clearError), id: null };

  const rows = (ingredients ?? []).map((row) => ({
    recipe_id: copyId,
    food_id: row.food_id as string,
    qty: row.qty as number,
    sort_order: row.sort_order as number,
  }));

  if (rows.length > 0) {
    const { error } = await supabase.from("recipe_ingredients").insert(rows);
    if (error) {
      // A copy with half its ingredients is worse than no copy: the user would
      // have to work out which ones are missing against the original.
      await supabase.from("recipes").delete().eq("id", copyId).eq("user_id", user.id);
      return { error: plain(error), id: null };
    }
  }

  revalidatePath("/recipes");
  return { error: null, id: copyId };
}

/**
 * Deletes the recipe and, by cascade, its ingredients. The generated `foods`
 * row is deliberately left behind: `intake_entries.food_id` points at it, and
 * past entries are not ours to disturb (S19).
 */
export async function deleteRecipe(id: string) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const { error } = await supabase.from("recipes").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: plain(error) };

  revalidatePath("/recipes");
  return { error: null };
}

export async function addRecipeIngredient(recipeId: string, foodId: string, qty: number, id: string) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };
  const amountFault = rangeFault(qty, AMOUNT);
  if (amountFault) return { error: amountFault };
  if (!isRowId(id)) return { error: BAD_ROW_ID };

  if (foodId === recipeFoodId(recipeId)) return { error: "A recipe can't include itself" };

  const owned = await ownsRecipe(supabase, recipeId, user.id);
  if (owned) return { error: owned };

  // Append to the end of the list: ingredients read in the order entered (S15).
  const { data: last, error: lastError } = await supabase
    .from("recipe_ingredients")
    .select("sort_order")
    .eq("recipe_id", recipeId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) return { error: plain(lastError) };

  const { error } = await supabase.from("recipe_ingredients").upsert({
    id,
    recipe_id: recipeId,
    food_id: foodId,
    qty,
    sort_order: last ? (last.sort_order as number) + 1 : 0,
  });
  if (error) return { error: plain(error) };

  return publishRecipe(supabase, recipeId, user.id);
}

export async function updateRecipeIngredient(id: string, qty: number) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };
  const amountFault = rangeFault(qty, AMOUNT);
  if (amountFault) return { error: amountFault };

  const { data, error } = await supabase
    .from("recipe_ingredients")
    .update({ qty })
    .eq("id", id)
    .select("recipe_id")
    .maybeSingle();
  if (error) return { error: plain(error) };
  if (!data) return { error: "Ingredient not found" };

  return publishRecipe(supabase, data.recipe_id as string, user.id);
}

export async function removeRecipeIngredient(id: string) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const { data, error } = await supabase
    .from("recipe_ingredients")
    .delete()
    .eq("id", id)
    .select("recipe_id")
    .maybeSingle();
  if (error) return { error: plain(error) };
  if (!data) return { error: "Ingredient not found" };

  return publishRecipe(supabase, data.recipe_id as string, user.id);
}

/**
 * Save: store the details, then publish the recipe's `foods` row from a fresh
 * server-side read of the ingredients (S16). The client sends an id and the
 * fields the user typed; the macros are computed here from trusted rows, never
 * accepted from the browser.
 */
export async function saveRecipe(id: string, details: RecipeDetails) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const detailsError = await updateRecipe(id, details);
  if (detailsError.error) return detailsError;

  const published = await publishRecipe(supabase, id, user.id);
  if (published.error) return published;
  if (!published.published) return { error: "Add at least one ingredient first" };
  return { error: null };
}

// ------------------------------------------------------------ recipe helpers

function validateDetails(details: RecipeDetails): string | null {
  if (!details.name.trim()) return "Name is required";
  const nameFault = lengthFault(details.name, "Name", NAME_LENGTH);
  if (nameFault) return nameFault;
  if (!Number.isFinite(details.servings) || details.servings <= 0) {
    return "Servings must be greater than zero";
  }
  if (
    details.cooked_weight_g != null &&
    (!Number.isFinite(details.cooked_weight_g) || details.cooked_weight_g <= 0)
  ) {
    // S17 makes the weight optional, so "absent" is fine -- "zero" is a typo.
    return "Cooked weight must be greater than zero, or left blank";
  }
  return null;
}

/**
 * "Adobo" -> "Adobo (copy)", "Adobo (copy)" -> "Adobo (copy 2)". Names are not
 * unique, so this is only about telling two rows apart in the list.
 */
function copyName(name: string): string {
  const base = name.trim();
  const existing = base.match(/^(.*) \(copy(?: (\d+))?\)$/);
  const suffix = existing ? ` (copy ${Number(existing[2] ?? 1) + 1})` : " (copy)";
  return (existing ? existing[1] : base).slice(0, NAME_LENGTH - suffix.length) + suffix;
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/** Null when the caller owns the recipe, an error string otherwise. */
async function ownsRecipe(
  supabase: ServerClient,
  recipeId: string,
  userId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("recipes")
    .select("id")
    .eq("id", recipeId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return plain(error);
  if (!data) return "Recipe not found";
  return null;
}

/**
 * Rebuild the recipe's `foods` row from a fresh server-side read of its details
 * and ingredients (S16), so what gets logged is always the recipe as it stands.
 * The macros are computed here from trusted rows, never accepted from the
 * browser. A recipe with no ingredients yet keeps whatever it last published.
 */
async function publishRecipe(
  supabase: ServerClient,
  recipeId: string,
  userId: string,
): Promise<{ error: string | null; published?: boolean }> {
  const [recipeResult, linesResult] = await Promise.all([
    supabase
      .from("recipes")
      .select("name, servings, cooked_weight_g")
      .eq("id", recipeId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("recipe_ingredients")
      .select("qty, food:foods(*)")
      .eq("recipe_id", recipeId)
      .order("sort_order", { ascending: true }),
  ]);
  if (recipeResult.error) return { error: plain(recipeResult.error) };
  if (!recipeResult.data) return { error: "Recipe not found" };
  if (linesResult.error) return { error: plain(linesResult.error) };

  const details = recipeResult.data as RecipeDetails;
  const lines: RecipeLine[] = (linesResult.data ?? [])
    .map((row) => ({ qty: row.qty as number, food: row.food as unknown as Food }))
    .filter((line) => line.food != null);

  await supabase
    .from("recipes")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", recipeId)
    .eq("user_id", userId);

  // The layout, so the open editor re-renders in this same response.
  revalidatePath("/recipes", "layout");
  if (lines.length === 0) return { error: null, published: false };

  const food = generatedFood(recipeId, { ...details, name: details.name.trim() }, lines);
  // Upsert onto the same row, so future logs pick up the new macros while
  // logged entries keep their own.
  const { error } = await supabase
    .from("foods")
    .upsert({ ...food, created_by: userId }, { onConflict: "id" });
  if (error) return { error: plain(error) };

  revalidatePath("/log");
  return { error: null, published: true };
}

/**
 * A corrected food reaches the recipes built on it. A correction that forked
 * the row moves this user's ingredients onto the fork first.
 */
async function republishRecipesUsing(
  supabase: ServerClient,
  userId: string,
  oldFoodId: string,
  newFoodId: string,
) {
  const { data: recipes } = await supabase.from("recipes").select("id").eq("user_id", userId);
  const ids = (recipes ?? []).map((r) => r.id as string);
  if (ids.length === 0) return;

  const { data: uses } = await supabase
    .from("recipe_ingredients")
    .select("recipe_id")
    .eq("food_id", oldFoodId)
    .in("recipe_id", ids);
  const affected = [...new Set((uses ?? []).map((u) => u.recipe_id as string))];
  if (affected.length === 0) return;

  if (newFoodId !== oldFoodId) {
    await supabase
      .from("recipe_ingredients")
      .update({ food_id: newFoodId })
      .eq("food_id", oldFoodId)
      .in("recipe_id", affected);
  }
  await Promise.all(affected.map((id) => publishRecipe(supabase, id, userId)));
}

// ------------------------------------------------------------------ account

export async function exportMyData(): Promise<{ error?: string; data?: Record<string, unknown> }> {
  const supabase = await createClient();
  // Asked of the auth server: the session's own copy can still hold an address that was changed.
  const { data: account } = await supabase.auth.getUser();
  const user = account.user;
  if (!user) return { error: "Sign in again" };

  // Paged because PostgREST caps a response at 1000 rows, and a year of entries is more.
  // Sorted by key, or a row could move between two pages and be missed.
  const rows = async (table: string, keys: string[], column?: string) => {
    const out: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      let query = supabase.from(table).select("*").range(from, from + 999);
      for (const key of keys) query = query.order(key);
      if (column) query = query.eq(column, user.id);
      const { data, error } = await query;
      if (error) return { data: null, error };
      out.push(...data);
      if (data.length < 1000) return { data: out, error: null };
    }
  };
  const mine = (table: string, key: string, column = "user_id") => rows(table, [key], column);
  const all = (table: string) => rows(table, ["id"]);
  // These tables come from no migration, so a database may be without them.
  const readings = async (table: string, keys: string[]) => {
    const read = await rows(table, keys, "user_id");
    return read.error?.code === "PGRST205" ? { data: [], error: null } : read;
  };
  const results = await Promise.all([
    mine("intake_entries", "id"),
    mine("foods", "id", "created_by"),
    all("recipes"),
    all("recipe_ingredients"),
    all("workouts"),
    all("workout_exercises"),
    all("workout_sets"),
    mine("exercises", "id", "created_by"),
    mine("weigh_ins", "log_date"),
    mine("nutrition_settings", "user_id"),
    mine("day_goals", "log_date"),
    mine("pinned_exercises", "exercise_id"),
    readings("daily_steps", ["log_date"]),
    readings("health_samples", ["metric", "measured_at"]),
  ]);
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: plain(failed.error) };

  const [intake_entries, foods, recipes, recipe_ingredients, workouts, workout_exercises, workout_sets, exercises, weigh_ins, nutrition_settings, day_goals, pinned_exercises, daily_steps, health_samples] =
    results.map((r) => r.data ?? []);
  return {
    data: {
      exported_at: new Date().toISOString(),
      email: user.email,
      intake_entries, foods, recipes, recipe_ingredients, workouts, workout_exercises,
      workout_sets, exercises, weigh_ins, nutrition_settings, day_goals, pinned_exercises,
      daily_steps, health_samples,
    },
  };
}

export async function deleteMyAccount(): Promise<{ error: string } | undefined> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: plain(error) };
  await supabase.auth.signOut();
  redirect("/login");
}
