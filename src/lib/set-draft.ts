import { trim, type WorkoutSet, type WorkoutSlot } from "@/lib/training";
import { fromDisplay, toDisplay, type DisplayUnit } from "@/lib/weight";

/** Which form a draft belongs to, and what the server held when it was typed. */
export type DraftPlace = { workoutId: string; form: string; base: string };

export type TypedSet = {
  load: string;
  reps: string;
  rir: string;
  warmup: boolean;
  touched: Record<string, boolean>;
};

type StoredDraft = TypedSet & { form: string; base: string; unit: DisplayUnit };

const PREFIX = "set-draft:";

// For a browser that refuses storage: a failed save must still give its numbers back.
const memory = new Map<string, string>();

export const addForm = (slotId: string) => `${slotId}:add`;
export const editForm = (slotId: string, setId: string) => `${slotId}:${setId}`;

/** A set changed or added elsewhere gives another base, so an old draft cannot be saved over it. */
export const addBase = (sets: WorkoutSet[]) => String(sets.length);
export const editBase = (set: WorkoutSet) => JSON.stringify([set.reps, set.load_lb, set.rir, set.set_type]);

function read(workoutId: string): StoredDraft | null {
  const key = PREFIX + workoutId;
  try {
    const draft = JSON.parse(memory.get(key) ?? localStorage.getItem(key) ?? "null");
    return typeof draft?.load === "string" ? draft : null;
  } catch {
    return null;
  }
}

function forget(workoutId: string) {
  memory.delete(PREFIX + workoutId);
  try {
    localStorage.removeItem(PREFIX + workoutId);
  } catch {}
}

export function keepDraft({ workoutId, form, base }: DraftPlace, typed: TypedSet, unit: DisplayUnit) {
  const key = PREFIX + workoutId;
  const value = JSON.stringify({ ...typed, form, base, unit } satisfies StoredDraft);
  try {
    localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

export function draftFor({ workoutId, form, base }: DraftPlace, unit: DisplayUnit): TypedSet | null {
  const draft = read(workoutId);
  if (draft?.form !== form || draft.base !== base) return null;
  // The unit can be switched on Profile in between, and 100 lb must not come back as 100 kg.
  const converts = draft.unit !== unit && draft.load.trim() !== "" && Number.isFinite(Number(draft.load));
  return converts
    ? { ...draft, load: trim(toDisplay(fromDisplay(Number(draft.load), draft.unit), unit)) }
    : draft;
}

/** Only the draft of this very form: by now, another may have been started. */
export function dropDraft({ workoutId, form, base }: DraftPlace) {
  const draft = read(workoutId);
  if (draft?.form === form && draft.base === base) forget(workoutId);
}

/** The form to open again when a workout is shown. A draft that no longer fits its set is dropped. */
export function draftedForm(workoutId: string, slots: WorkoutSlot[]): string | null {
  const draft = read(workoutId);
  if (!draft) return null;
  const fits = slots.some(
    (slot) =>
      (draft.form === addForm(slot.id) && draft.base === addBase(slot.sets)) ||
      slot.sets.some((set) => draft.form === editForm(slot.id, set.id) && draft.base === editBase(set)),
  );
  if (fits) return draft.form;
  forget(workoutId);
  return null;
}

export const dropWorkoutDraft = forget;

/** The next person to use this phone must not find what was typed. */
export function dropAllDrafts() {
  memory.clear();
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch {}
}
