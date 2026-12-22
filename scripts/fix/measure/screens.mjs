import { SEED_RECIPE_ID, SEED_WORKOUT_ID } from "../seed-data.mjs";

/** The review's screen names, as docs/fix/row-map.json uses them. */
export const SCREENS = {
  log: "/log",
  logmonth: "/log/month",
  foods: "/foods",
  recipes: "/recipes",
  recipe: `/recipes/${SEED_RECIPE_ID}`,
  goals: "/goals",
  progress: "/progress",
  trends: "/trends",
  train: "/train",
  workout: `/train/${SEED_WORKOUT_ID}`,
  exercise: "/exercise/bench_press",
  privacy: "/privacy",
  terms: "/terms",
  notfound: "/no-such-page",
};
