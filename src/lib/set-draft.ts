import { forgetKept, keep, readKept } from "@/lib/kept";
import { isSameSet, notSaved, type SentAgain, type SentSet } from "@/lib/sent-sets";
import { trim, type WorkoutSet, type WorkoutSlot } from "@/lib/training";
import { fromDisplay, toDisplay, type DisplayUnit } from "@/lib/weight";

/**
 * Which form a draft belongs to. A set that is edited has one draft, which fits only while the
 * server holds `base`. New sets have one each, told apart by `id`, since several can be on their way.
 */
export type DraftPlace = { workoutId: string; form: string } & (
  | { base: string; id?: undefined }
  | { base?: undefined; id: string }
);

/** The same before a form for a new set has opened and got its id. */
export type FormPlace = { workoutId: string; form: string; base?: string };

export type TypedSet = {
  load: string;
  reps: string;
  rir: string;
  warmup: boolean;
  touched: Record<string, boolean>;
};

type StoredDraft = TypedSet & {
  form: string;
  base?: string;
  id?: string;
  unit: DisplayUnit;
  /** The last try. It stays while the numbers are changed, since they can be changed back. */
  sent?: SentSet;
  /** "saved" stays only as long as another sent set could be mistaken for it. */
  state?: "sending" | "failed" | "saved";
};

const keyOf = (workoutId: string) => `set-draft:${workoutId}` as const;

export const addForm = (slotId: string) => `${slotId}:add`;
export const editForm = (slotId: string, setId: string) => `${slotId}:${setId}`;

/** A set changed elsewhere gives another base, so an old draft cannot be saved over it. */
export const editBase = (set: WorkoutSet) => JSON.stringify([set.reps, set.load_lb, set.rir, set.set_type]);

let made = 0;
const newId = () => `${Date.now()}-${(made += 1)}`;

/** The form typed in last at the end, and the new sets of one form in the order they were started. */
function read(workoutId: string): StoredDraft[] {
  // An older version of the app kept a single draft here, not a list.
  const drafts = [readKept(keyOf(workoutId))].flat() as (StoredDraft | null)[];
  return drafts.filter((draft) => typeof draft?.load === "string") as StoredDraft[];
}

function write(workoutId: string, drafts: StoredDraft[]) {
  if (drafts.length > 0) keep(keyOf(workoutId), drafts);
  else forgetKept(keyOf(workoutId));
}

const isAt = (place: DraftPlace) => (draft: StoredDraft) =>
  draft.form === place.form && (place.id === undefined ? draft.base === place.base : draft.id === place.id);

/** Can be shown in a form: not on its way, and not saved. */
const isWaiting = (draft: StoredDraft) => draft.state === undefined || draft.state === "failed";

export function keepDraft(place: DraftPlace, typed: TypedSet, unit: DisplayUnit) {
  const { workoutId, form, base, id } = place;
  const drafts = read(workoutId);
  const others = drafts.filter((draft) => draft.form !== form);
  const draft: StoredDraft = { ...typed, form, base, id, unit };
  if (id === undefined) return write(workoutId, [...others, draft]);
  const same = drafts.filter((one) => one.form === form);
  const known = same.some(isAt(place));
  write(workoutId, [
    ...others,
    ...(known ? same.map((one) => (isAt(place)(one) ? { ...draft, sent: one.sent } : one)) : [...same, draft]),
  ]);
}

/** Moves the form to the end too, so that a set that failed is the one a reload opens. */
function change(place: DraftPlace, changes: Partial<StoredDraft>) {
  const drafts = read(place.workoutId).map((one) => (isAt(place)(one) ? { ...one, ...changes } : one));
  const ofForm = (draft: StoredDraft) => draft.form === place.form;
  write(place.workoutId, [...drafts.filter((one) => !ofForm(one)), ...drafts.filter(ofForm)]);
}

/** Returns what the server needs to recognise the set, if the same one was sent before. */
export function draftSent(place: DraftPlace, sent: SentSet): SentAgain | undefined {
  const drafts = read(place.workoutId);
  const before = drafts.find(isAt(place))?.sent;
  if (!before || !isSameSet(before, sent)) {
    change(place, { sent, state: "sending" });
    return undefined;
  }
  // Counted from the first try, or a copy that arrived since would pass for an older set.
  change(place, { sent: before, state: "sending" });
  // One still on its way counts too: a set stored twice can be deleted, a lost one is gone.
  const others = drafts.filter(
    (one) =>
      one.form === place.form &&
      !isAt(place)(one) &&
      (one.state === "saved" || one.state === "sending") &&
      one.sent &&
      isSameSet(one.sent, sent),
  );
  return { after: before.after, others: others.length };
}
export const draftFailed = (place: DraftPlace) => change(place, { state: "failed" });

function draftFor({ workoutId, form, base }: FormPlace, unit: DisplayUnit) {
  const draft = read(workoutId).find(
    (one) => one.form === form && isWaiting(one) && (base === undefined || one.base === base),
  );
  if (!draft) return null;
  // The unit can be switched on Profile in between, and 100 lb must not come back as 100 kg.
  const converts = draft.unit !== unit && draft.load.trim() !== "" && Number.isFinite(Number(draft.load));
  return converts
    ? { ...draft, load: trim(toDisplay(fromDisplay(Number(draft.load), draft.unit), unit)) }
    : draft;
}

/** A form for a new set takes over the draft it opens with, or starts one of its own. */
export function openDraft(place: FormPlace, unit: DisplayUnit): { kept: TypedSet | null; place: DraftPlace } {
  const { workoutId, form, base } = place;
  const kept = draftFor(place, unit);
  return {
    kept,
    place: base === undefined ? { workoutId, form, id: kept?.id ?? newId() } : { workoutId, form, base },
  };
}

/** Is there a new set waiting in this form, other than the one at `place`? */
export const othersWait = (place: DraftPlace) =>
  read(place.workoutId).some((draft) => draft.form === place.form && isWaiting(draft) && !isAt(place)(draft));

export function dropDraft(place: DraftPlace) {
  const drafts = read(place.workoutId);
  const ofForm = (draft: StoredDraft) => draft.form === place.form;
  const dropped = drafts.find(isAt(place));
  const mistakable = drafts.some(
    (draft) => ofForm(draft) && draft !== dropped && draft.sent && draft.state !== "saved",
  );
  if (dropped?.state === "sending" && mistakable) return change(place, { state: "saved" });
  write(
    place.workoutId,
    drafts.filter((draft) => draft !== dropped && (mistakable || !ofForm(draft) || draft.state !== "saved")),
  );
}

/** The new sets of a slot that the server does not hold yet. Half-typed ones always fit. */
function newSets(drafts: StoredDraft[], sets: WorkoutSet[]): StoredDraft[] {
  // The saved ones first, so that none of the others is taken for one of them.
  const tried = drafts
    .filter((draft) => draft.sent)
    .sort((a, b) => Number(b.state === "saved") - Number(a.state === "saved"));
  const missing = notSaved(tried.map((draft) => draft.sent!), sets);
  return drafts
    .filter((draft) =>
      draft.sent && draft.state
        ? draft.state !== "saved" && missing.includes(draft.sent)
        : // Without an id it is from an older version, which kept the number of sets instead.
          draft.id !== undefined || draft.base === String(sets.length),
    )
    .map(({ sent, state, ...draft }) => ({
      ...draft,
      base: undefined,
      id: draft.id ?? newId(),
      ...(sent && { sent: missing.includes(sent) ? { ...sent, after: sets.length } : sent }),
      ...(state && { state: "failed" as const }),
    }));
}

/** The drafts of sets the server does not hold, without those that no longer fit their set. */
function fittingDrafts(workoutId: string, slots: WorkoutSlot[]): StoredDraft[] {
  const drafts = read(workoutId);
  const forms = [...new Set(drafts.map((draft) => draft.form))];
  return forms.flatMap((form) => {
    const ofForm = drafts.filter((draft) => draft.form === form);
    const slot = slots.find((one) => form === addForm(one.id));
    if (slot) return newSets(ofForm, slot.sets);
    const sets = slots.flatMap((one) => one.sets.map((set) => ({ form: editForm(one.id, set.id), base: editBase(set) })));
    return ofForm.filter((draft) => sets.some((set) => set.form === form && set.base === draft.base));
  });
}

/** The form to open again when a workout is shown. */
export function draftedForm(workoutId: string, slots: WorkoutSlot[]): string | null {
  const fitting = fittingDrafts(workoutId, slots);
  write(workoutId, fitting);
  return fitting.at(-1)?.form ?? null;
}

/** A draft stays when its fields are emptied again, or put back to what the set already says. */
function holdsTyped({ load, reps, rir, warmup, touched, base, unit }: StoredDraft): boolean {
  if (base === undefined) {
    return Object.entries({ load, reps, rir }).some(([key, value]) => touched[key] && value.trim() !== "");
  }
  const [savedReps, savedLb, savedRir, savedType] = JSON.parse(base);
  const savedLoad = savedLb === 0 ? "" : trim(toDisplay(savedLb, unit));
  return (
    load !== savedLoad ||
    reps !== String(savedReps ?? "") ||
    rir !== String(savedRir ?? "") ||
    warmup !== (savedType === "warmup")
  );
}

/** The lifts with a typed set that is neither saved nor on its way. `saving` holds the edit forms being saved. */
export function liftsWithTyped(workoutId: string, slots: WorkoutSlot[], saving: string[]): string[] {
  const waiting = read(workoutId).filter((draft) => isWaiting(draft) && !saving.includes(draft.form));
  const typed = fittingDrafts(workoutId, slots).filter(
    (draft) =>
      holdsTyped(draft) &&
      waiting.some((one) => one.form === draft.form && (one.id === undefined || one.id === draft.id)),
  );
  return [
    ...new Set(slots.filter((slot) => typed.some(({ form }) => form.startsWith(`${slot.id}:`))).map((slot) => slot.name)),
  ];
}

export const dropWorkoutDrafts = (workoutId: string) => write(workoutId, []);
