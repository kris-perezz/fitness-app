import type { SetDraft, WorkoutSet } from "./training.ts";

type Numbers = SetDraft & { rir: number | null };

/** A new set as it was sent. The set itself can only be one of those past the first `after`. */
export type SentSet = Numbers & { after: number };

/** Sent with a set that may have arrived before. `others` counts the equal sets that are not it. */
export type SentAgain = { after: number; others: number };

export const isSameSet = (a: Numbers, b: Numbers) =>
  a.load_lb === b.load_lb && a.reps === b.reps && a.rir === b.rir && a.set_type === b.set_type;

/** Did an earlier try reach the server? `sets` are in the order they were done. */
export const hasArrived = (one: SentSet, others: number, sets: Numbers[]) =>
  sets.slice(one.after).filter((set) => isSameSet(set, one)).length > others;

/**
 * The sent sets the server does not hold. Asked of the sets themselves, because
 * a save can arrive and only its answer be lost.
 */
export function notSaved(sent: SentSet[], sets: WorkoutSet[]): SentSet[] {
  const counted = new Set<WorkoutSet>();
  return sent.filter((one) => {
    const arrived = sets.find((set, i) => i >= one.after && !counted.has(set) && isSameSet(set, one));
    if (arrived) counted.add(arrived);
    return !arrived;
  });
}
