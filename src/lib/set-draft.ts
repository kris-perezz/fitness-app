import { forgetKept, keep, readKept } from "@/lib/kept";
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

const keyOf = (workoutId: string) => `set-draft:${workoutId}` as const;

export const addForm = (slotId: string) => `${slotId}:add`;
export const editForm = (slotId: string, setId: string) => `${slotId}:${setId}`;

/** A set changed or added elsewhere gives another base, so an old draft cannot be saved over it. */
export const addBase = (sets: WorkoutSet[]) => String(sets.length);
export const editBase = (set: WorkoutSet) => JSON.stringify([set.reps, set.load_lb, set.rir, set.set_type]);

/** At most one per form, the one typed in last at the end. */
function read(workoutId: string): StoredDraft[] {
  // An older version of the app kept a single draft here, not a list.
  const drafts = [readKept(keyOf(workoutId))].flat() as (StoredDraft | null)[];
  return drafts.filter((draft) => typeof draft?.load === "string") as StoredDraft[];
}

function write(workoutId: string, drafts: StoredDraft[]) {
  if (drafts.length > 0) keep(keyOf(workoutId), drafts);
  else forgetKept(keyOf(workoutId));
}

export function keepDraft({ workoutId, form, base }: DraftPlace, typed: TypedSet, unit: DisplayUnit) {
  const others = read(workoutId).filter((draft) => draft.form !== form);
  write(workoutId, [...others, { ...typed, form, base, unit }]);
}

export function draftFor({ workoutId, form, base }: DraftPlace, unit: DisplayUnit): TypedSet | null {
  const draft = read(workoutId).find((one) => one.form === form && one.base === base);
  if (!draft) return null;
  // The unit can be switched on Profile in between, and 100 lb must not come back as 100 kg.
  const converts = draft.unit !== unit && draft.load.trim() !== "" && Number.isFinite(Number(draft.load));
  return converts
    ? { ...draft, load: trim(toDisplay(fromDisplay(Number(draft.load), draft.unit), unit)) }
    : draft;
}

/** The base counts too: by now, the next set may have been started in the same form. */
export function dropDraft({ workoutId, form, base }: DraftPlace) {
  write(workoutId, read(workoutId).filter((draft) => draft.form !== form || draft.base !== base));
}

/** The form to open again when a workout is shown. Drafts that no longer fit their set are dropped. */
export function draftedForm(workoutId: string, slots: WorkoutSlot[]): string | null {
  const fitting = read(workoutId).filter((draft) =>
    slots.some(
      (slot) =>
        (draft.form === addForm(slot.id) && draft.base === addBase(slot.sets)) ||
        slot.sets.some((set) => draft.form === editForm(slot.id, set.id) && draft.base === editBase(set)),
    ),
  );
  write(workoutId, fitting);
  return fitting.at(-1)?.form ?? null;
}

export const dropWorkoutDrafts = (workoutId: string) => write(workoutId, []);
