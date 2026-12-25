import type { SetDraft, WorkoutSet } from "./training.ts";

/** A new set as it was sent. The set itself can only be one of those past the first `after`. */
export type SentSet = SetDraft & { rir: number | null; after: number };

/**
 * The sent sets the server does not hold. Asked of the sets themselves, because
 * a save can arrive and only its answer be lost.
 */
export function notSaved(sent: SentSet[], sets: WorkoutSet[]): SentSet[] {
  const counted = new Set<WorkoutSet>();
  return sent.filter((one) => {
    const arrived = sets.find(
      (set, i) =>
        i >= one.after &&
        !counted.has(set) &&
        set.load_lb === one.load_lb &&
        set.reps === one.reps &&
        set.rir === one.rir &&
        set.set_type === one.set_type,
    );
    if (arrived) counted.add(arrived);
    return !arrived;
  });
}
