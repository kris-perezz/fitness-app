/**
 * What is wrong with something typed, in the words shown beside its field.
 *
 * The forms and the server actions read the same limits, so a button is never
 * on for a value the server then refuses.
 */

export type Range = { name: string; above?: number; min?: number; max?: number; unit?: string };

/** The figures an entry and a food both carry. */
export type Nutrient = "kcal" | "protein_g" | "carb_g" | "fat_g" | "fiber_g" | "sodium_mg";

/** What one logged entry can hold. */
export const ENTRY = {
  kcal: { name: "Calories", max: 20_000 },
  protein_g: { name: "Protein", max: 5_000, unit: " g" },
  carb_g: { name: "Carbs", max: 5_000, unit: " g" },
  fat_g: { name: "Fat", max: 5_000, unit: " g" },
  fiber_g: { name: "Fibre", max: 5_000, unit: " g" },
  sodium_mg: { name: "Sodium", max: 100_000, unit: " mg" },
} satisfies Record<Nutrient, Range>;

export const NUTRIENTS = Object.keys(ENTRY) as Nutrient[];

export const GOAL = {
  calorie_goal: { name: "Daily calories", max: 20_000 },
  protein_goal_g: { name: "Protein", max: 2_000, unit: " g" },
  carb_goal_g: { name: "Carbs", max: 2_000, unit: " g" },
  fat_goal_g: { name: "Fat", max: 2_000, unit: " g" },
};

export const GOAL_WEIGHT_LB = { min: 40, max: 1_500 };

export const AMOUNT: Range = { name: "Amount", above: 0, min: 0.001, max: 100_000 };

/** Weights are stored to one decimal, so anything smaller would become 0. */
export const WEIGH_IN: Range = { name: "Weight", above: 0, min: 0.1 };

export const NAME_LENGTH = 200;
export const DESCRIPTION_LENGTH = 2000;

const count = (n: number) => n.toLocaleString("en-US");

export function refusal({ name, above, min = 0, max, unit = "" }: Range): string {
  if (above !== undefined) return `${name} must be a number above ${count(above)}`;
  if (max === undefined) return `${name} must be a number, ${count(min)} or more`;
  return `${name} must be a number from ${count(min)} to ${count(max)}${unit}`;
}

/** Blank is no fault here: some fields may be, and the others say so once they are left. */
export function numberFault(text: string, range: Range): string | null {
  if (text.trim() === "") return null;
  return rangeFault(Number(text), range);
}

export function rangeFault(n: number, range: Range): string | null {
  const { name, above, min = 0, max = Infinity } = range;
  if (!Number.isFinite(n)) return refusal(range);
  if (above === undefined) return n >= min && n <= max ? null : refusal(range);
  if (n <= above) return refusal(range);
  if (n < min) return `${name} must be ${count(min)} or more`;
  return n > max ? `${name} must be ${count(max)} or less` : null;
}

/** True for a refused number that is only unfinished: 18 on the way to 180, or the point of .5. */
export function canBecomeRight(text: string, range: Range): boolean {
  const typed = text.trim();
  if (!/^(\d+\.?\d*|\.\d*)$/.test(typed) || numberFault(typed, range) === null) return false;
  // After a point more digits hardly raise a number; before one they raise it past any lower limit.
  if (typed.includes(".")) return numberFault(`${typed}999`, range) === null;
  return Number(typed) <= (range.max ?? Infinity);
}

export function lengthFault(text: string, name: string, max: number): string | null {
  return text.trim().length > max ? `${name} must be ${count(max)} characters or fewer` : null;
}

/** An amount can be fine by itself and still come to more than an entry holds. */
export function tooMuch(macros: Record<Nutrient, number | null>): string | null {
  const over = NUTRIENTS.find((key) => (macros[key] ?? 0) > ENTRY[key].max);
  if (!over) return null;
  const { name, max, unit }: Range = ENTRY[over];
  const what = over === "kcal" ? " cal" : `${unit} of ${name.toLowerCase()}`;
  return `Too much for one entry, which holds up to ${count(max ?? 0)}${what}`;
}
