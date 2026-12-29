// Invented data for the browser tests. Pure: the same user id and catalog give the same rows.
import { qtyLabel, scale, scaledMicros, scaledSugar } from "../../src/lib/food.ts";
import { generatedFood } from "../../src/lib/recipe.ts";

/** A Tuesday. Fixed, so a clock frozen on this day always shows the same screens. */
export const SEED_TODAY = "2026-12-22";
export const SEED_ZONE = "America/Edmonton";
/** Early afternoon in SEED_ZONE: lunch is logged and dinner is not, as the seed leaves today. */
export const SEED_NOW = `${SEED_TODAY}T20:00:00.000Z`;

const DAY_MS = 86_400_000;
const day = (ago) => new Date(Date.parse(SEED_TODAY) - ago * DAY_MS).toISOString().slice(0, 10);
const at = (date, time) => `${date}T${time}:00.000Z`;
const LONG_AGO = at(day(120), "12:00");

/** Fixed ids keep detail-page URLs the same after every seed. */
const uuid = (kind, n) => `${kind.toString(16).padStart(8, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const KIND = { recipe: 1, ingredient: 2, entry: 3, workout: 4, slot: 5, set: 6 };
/** The recipe with the longest ingredient list. */
export const SEED_RECIPE_ID = uuid(KIND.recipe, 0);

const CUSTOM_FOODS = [
  {
    id: "off_0000000000017",
    name: "Northfield Crunchy Oat & Honey Granola Bars",
    basis: "per_100g", unit: "g", weight_unit: "g", grams_per_unit: 42,
    kcal: 452.380952380952, protein_g: 7.14285714285714, fat_g: 16.6666666666667, carb_g: 69.047619047619,
    fiber_g: 4.76190476190476, sugar_g: 26.1904761904762, sodium_mg: 333.333333333333,
    micros: { iron_mg: 2.4 }, verified: false, source: "off", barcode: "0000000000017",
  },
  {
    id: "off_0000000000024",
    name: "Harbour Lane Sparkling Lemon Drink",
    basis: "per_100g", unit: "ml", weight_unit: "ml", grams_per_unit: 355,
    kcal: 18, protein_g: 0, fat_g: 0, carb_g: 4.5, fiber_g: 0, sugar_g: 4.4, sodium_mg: 8,
    micros: {}, verified: false, source: "off", barcode: "0000000000024",
  },
  {
    id: "seed_label_yogurt",
    name: "Plain Greek yogurt 2%",
    basis: "per_unit", unit: "serving (3/4 cup)", weight_unit: "g", grams_per_unit: 175,
    kcal: 130, protein_g: 17, fat_g: 3.5, carb_g: 7, fiber_g: 0, sugar_g: 6, sodium_mg: 65,
    micros: { calcium_mg: 200 }, verified: true, source: "label", barcode: null,
  },
  {
    id: "seed_manual_sandwich",
    name: "Corner cafe grilled vegetable and halloumi sandwich on sourdough",
    basis: "per_unit", unit: "sandwich", weight_unit: "g", grams_per_unit: null,
    kcal: 610, protein_g: 26, fat_g: 29, carb_g: 61, fiber_g: 6, sugar_g: null, sodium_mg: null,
    micros: {}, verified: false, source: "manual", barcode: null,
  },
];

const RECIPES = [
  {
    name: "Turkey and rice skillet", servings: 4, cooked_weight_g: 1320,
    lines: [["ground_turkey", 600], ["rice_jasmine", 500], ["veg_stirfry_kirkland", 400], ["oil_olive", 1]],
  },
  {
    name: "Overnight oats style yogurt bowl with banana and bran", servings: 2, cooked_weight_g: null,
    lines: [["seed_label_yogurt", 2], ["banana", 1], ["allbran_buds", 1]],
  },
  {
    name: "Miso chicken", servings: 3, cooked_weight_g: 640,
    lines: [["chicken_thigh_bs", 700], ["miso_paste", 3]],
  },
  { name: "Soup idea", servings: 6, cooked_weight_g: null, lines: [] },
];

const recipeFood = (n) => `recipe_${uuid(KIND.recipe, n)}`;

// [food id, quantity]: grams on a per-100 g food, a count on any other.
const MENU = {
  Breakfast: [
    [["egg_whole", 2], ["bread_big16", 2], ["butter", 0.5]],
    [["allbran_flakes", 1.5], ["milk_kirkland_1", 1], ["banana", 1]],
    [["seed_label_yogurt", 1.5], ["banana", 1]],
  ],
  Lunch: [
    [["chicken_breast_fresh", 180], ["rice_jasmine", 220], ["veg_stirfry_kirkland", 150]],
    [["seed_manual_sandwich", 1]],
    [[recipeFood(0), 1.25]],
    [["tuna_gv_light", 1], ["bread_big16", 2], ["cheese_cb_cheddar", 1]],
  ],
  Dinner: [
    [[recipeFood(0), 1.5], ["oj_tropicana", 1]],
    [["ground_beef_85", 200], ["rice_jasmine", 250]],
    [[recipeFood(2), 1.5], ["rice_jasmine", 200]],
    [["tilapia_kirkland", 220], ["veg_stirfry_kirkland", 200], ["oil_olive", 1]],
    [["chicken_thigh_bs", 200], ["rice_jasmine", 180], ["veg_spinach_nuggets_gv", 100]],
  ],
  Snacks: [
    [["whey_on_gold", 1], ["off_0000000000017", 42]],
    [["popcorn_orville", 1], ["off_0000000000024", 355]],
    [["whey_on_gold", 1.5]],
  ],
};
const MEAL_TIME = { Breakfast: "14:30", Lunch: "19:15", Dinner: "23:30", Snacks: "23:45" };
const FOOD_DAYS = 60;
const UNLOGGED_DAYS_AGO = new Set([13, 27, 41]);

const CUSTOM_EXERCISE = {
  id: "seed_single_arm_landmine_press",
  name: "Half-kneeling single-arm landmine press",
  aliases: [], muscle_group: "Shoulders", equipment: "Barbell",
  primary_muscles: ["Front delts"], secondary_muscles: ["Triceps"],
};

// [exercise id, starting load in lb, reps]
const SPLIT = [
  [["bench_press", 145, 6], ["seated_cable_row", 120, 10], [CUSTOM_EXERCISE.id, 45, 10], ["triceps_pushdown", 45, 12]],
  [["back_squat", 195, 5], ["romanian_deadlift", 165, 8], ["leg_extension", 90, 12], ["standing_calf_raise", 140, 12]],
  [["overhead_press", 85, 6], ["pull_up", 0, 7], ["lateral_raise", 15, 14], ["db_curl", 25, 10]],
];
// Days ago: 18 recent sessions, a break of over five weeks, then 12 older ones.
const RECENT = Array.from({ length: 18 }, (_, i) => 1 + Math.floor(i / 3) * 7 + (i % 3) * 2);
const OLDER = Array.from({ length: 12 }, (_, i) => 80 + Math.floor(i / 3) * 7 + (i % 3) * 2);
/** Yesterday's session; they are numbered oldest first. */
export const SEED_WORKOUT_ID = uuid(KIND.workout, RECENT.length + OLDER.length - 1);

const GOALS = { calorie_goal: 2200, protein_goal_g: 160, carb_goal_g: 230, fat_goal_g: 70 };
const EARLIER_GOALS = { calorie_goal: 2400, protein_goal_g: 150, carb_goal_g: 270, fat_goal_g: 78 };
const WEIGH_DAYS = 90;
const WOBBLE = [0, 0.8, -0.6, 1.1, -0.3, 0.4, -1];

const customIds = new Set([...CUSTOM_FOODS.map((f) => f.id), ...RECIPES.map((_, n) => recipeFood(n))]);
const usedFoods = [...Object.values(MENU).flat(2), ...RECIPES.flatMap((r) => r.lines)].map(([id]) => id);

/** Shared rows the seed reads and never writes. */
export const CATALOG_FOODS = [...new Set(usedFoods)].filter((id) => !customIds.has(id));
export const CATALOG_EXERCISES = SPLIT.flat().map(([id]) => id).filter((id) => id !== CUSTOM_EXERCISE.id);

function buildFood(user_id, catalog) {
  const foods = new Map([...catalog, ...CUSTOM_FOODS].map((f) => [f.id, f]));
  const recipes = [];
  const recipe_ingredients = [];
  const published = [];
  RECIPES.forEach(({ lines, ...details }, n) => {
    const id = uuid(KIND.recipe, n);
    const created_at = at(day(70 - n), "18:00");
    recipes.push({ id, user_id, ...details, created_at, updated_at: created_at });
    lines.forEach(([food_id, qty], i) =>
      recipe_ingredients.push({
        id: uuid(KIND.ingredient, n * 100 + i), recipe_id: id, food_id, qty, sort_order: i, created_at,
      }),
    );
    if (lines.length === 0) return;
    const food = generatedFood(id, details, lines.map(([food_id, qty]) => ({ food: foods.get(food_id), qty })));
    foods.set(food.id, food);
    published.push(food);
  });

  const intake_entries = [];
  const log = (row) => intake_entries.push({ id: uuid(KIND.entry, intake_entries.length), user_id, ...row });
  for (let ago = FOOD_DAYS - 1; ago >= 0; ago--) {
    if (UNLOGGED_DAYS_AGO.has(ago)) continue;
    const log_date = day(ago);
    for (const [meal, options] of Object.entries(MENU)) {
      if (ago === 0 && (meal === "Dinner" || meal === "Snacks")) continue;
      options[ago % options.length].forEach(([food_id, qty], i) => {
        const food = foods.get(food_id);
        log({
          log_date, meal, food_id, name: food.name, description: null, qty, unit: qtyLabel(food), estimate: false,
          ...scale(food, qty), sugar_g: scaledSugar(food, qty), micros: scaledMicros(food, qty),
          created_at: at(log_date, MEAL_TIME[meal]).replace(":00.000Z", `:0${i}.000Z`),
        });
      });
    }
    if (ago % 9 === 4) {
      log({
        log_date, meal: "Dinner", food_id: null, name: "Restaurant ramen",
        description: "Large bowl of tonkotsu ramen with two slices of pork, an egg and extra noodles",
        qty: 1, unit: "serving", estimate: true,
        kcal: 920, protein_g: 38, fat_g: 41, carb_g: 98, fiber_g: 5, sodium_mg: 2150, sugar_g: null, micros: {},
        created_at: at(log_date, "23:40"),
      });
    }
  }

  return {
    foods: [...CUSTOM_FOODS, ...published].map((f) => ({
      ...f, aliases: [], derived_from: null, created_by: user_id, created_at: LONG_AGO,
    })),
    recipes,
    recipe_ingredients,
    intake_entries,
    day_goals: [...new Set(intake_entries.map((e) => e.log_date))].map((log_date) => ({
      user_id, log_date, ...(log_date < day(30) ? EARLIER_GOALS : GOALS), created_at: at(log_date, "14:30"),
    })),
  };
}

function buildTraining(user_id, catalog) {
  const exercises = new Map([...catalog, CUSTOM_EXERCISE].map((e) => [e.id, e]));
  const workouts = [];
  const workout_exercises = [];
  const workout_sets = [];
  [...RECENT, ...OLDER].toSorted((a, b) => b - a).forEach((ago, n) => {
    const log_date = day(ago);
    const workout_id = uuid(KIND.workout, n);
    const started_at = at(log_date, "22:00");
    workouts.push({ id: workout_id, user_id, log_date, started_at, ended_at: at(log_date, "23:05"), created_at: started_at });
    // Loads restart lighter after the break.
    const step = Math.floor((n < OLDER.length ? n : n - 6) / 3);
    SPLIT[n % SPLIT.length].forEach(([exercise_id, base, reps], sort_order) => {
      const { name, muscle_group, primary_muscles, secondary_muscles } = exercises.get(exercise_id);
      const created_at = at(log_date, `22:${String(5 + sort_order * 14).padStart(2, "0")}`);
      const workout_exercise_id = uuid(KIND.slot, n * 10 + sort_order);
      workout_exercises.push({
        id: workout_exercise_id, workout_id, exercise_id, name, muscle_group, primary_muscles, secondary_muscles,
        sort_order, created_at,
      });
      const load = base === 0 ? 0 : base + step * (base >= 80 ? 5 : 2.5);
      const sets = [
        ...(sort_order === 0 ? [{ set_type: "warmup", load_lb: Math.round((load * 0.6) / 5) * 5, reps: 8, rir: null }] : []),
        { load_lb: load, reps, rir: 2 },
        { load_lb: load, reps, rir: 1 },
        // No recorded effort, a set to failure and a skipped set each render differently.
        { load_lb: load, reps: Math.max(reps - 1, 1), rir: n % 2 === 0 ? 0 : null, skipped: n % 10 === 7 && sort_order === 3 },
      ];
      sets.forEach((set, set_index) =>
        workout_sets.push({
          id: uuid(KIND.set, n * 1000 + sort_order * 10 + set_index),
          workout_exercise_id, set_index, set_type: "straight", skipped: false, ...set, created_at,
        }),
      );
    });
  });
  return {
    exercises: [{ ...CUSTOM_EXERCISE, created_by: user_id, created_at: LONG_AGO }],
    workouts,
    workout_exercises,
    workout_sets,
    pinned_exercises: ["bench_press", "back_squat"].map((exercise_id, i) => ({
      user_id, exercise_id, created_at: at(day(60 - i), "12:00"),
    })),
  };
}

function buildWeighIns(user_id) {
  const rows = [];
  // Every fifth morning is missed, and today is still open.
  for (let ago = WEIGH_DAYS; ago >= 1; ago--) {
    if (ago % 5 === 0) continue;
    const log_date = day(ago);
    // Within 10% of the 150 lb e2e/weigh.spec.ts types, or the app asks to confirm it.
    const weight = 160 + ago * 0.09 + WOBBLE[ago % WOBBLE.length];
    rows.push({
      user_id, log_date, weight_lb: Math.round(weight * 10) / 10,
      note: ago === 17 ? "Salty dinner the night before" : null, created_at: at(log_date, "14:00"),
    });
  }
  return rows;
}

const READING_HOURS = 1100;

/** What a phone sends by itself. More readings than the 1000 rows the API gives in one answer. */
function buildReadings(user_id) {
  const first = Date.parse(SEED_TODAY) - READING_HOURS * 3_600_000;
  return {
    daily_steps: Array.from({ length: 45 }, (_, i) => ({
      user_id, log_date: day(45 - i), steps: 6000 + ((i * 37) % 50) * 100, updated_at: at(day(45 - i), "23:50"),
    })),
    health_samples: Array.from({ length: READING_HOURS }, (_, i) => {
      const measured_at = new Date(first + i * 3_600_000).toISOString();
      return {
        user_id, metric: "step_count", measured_at, log_date: measured_at.slice(0, 10), units: "count",
        value: { qty: (i * 53) % 900 },
      };
    }),
  };
}

/** Rows per table, parents before children, so inserting in key order satisfies every reference. */
export function buildSeed(userId, { foods, exercises }) {
  return {
    nutrition_settings: [
      {
        user_id: userId, ...GOALS, goal_weight_lb: 150, goal_rate_pct: -0.5, display_weight_unit: "lb",
        strict_mode: true, expenditure_enabled: true, onboarded: true, updated_at: at(day(30), "14:00"),
      },
    ],
    ...buildFood(userId, foods),
    ...buildTraining(userId, exercises),
    weigh_ins: buildWeighIns(userId),
    ...buildReadings(userId),
  };
}

/** Settings as sign-up leaves them: column defaults and no targets chosen. */
export const newAccountSettings = (user_id) => ({
  user_id, calorie_goal: 2000, protein_goal_g: 150, carb_goal_g: 200, fat_goal_g: 65, goal_weight_lb: null,
  goal_rate_pct: null, display_weight_unit: "lb", strict_mode: false, expenditure_enabled: false, onboarded: false,
  updated_at: LONG_AGO,
});
