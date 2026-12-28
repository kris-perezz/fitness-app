/**
 * Lifting types and the small amount of arithmetic the log needs (S22-S28).
 *
 * There is deliberately no progression model here. The one idea worth taking
 * from RP Hypertrophy was that a set row arrives PRE-FILLED and gets confirmed;
 * what it is pre-filled with is last session's numbers, which is a query rather
 * than an algorithm. No formula, no coefficients, nothing to tune. The app
 * shows what happened and gets out of the way, and that restraint is the design.
 */

import { searchNamed } from "./search.ts";
import { toDisplay, type DisplayUnit } from "./weight.ts";

/**
 * A catalog row, as far as the CLIENT is concerned -- which is deliberately
 * less than the table holds.
 *
 * The session screen used to fetch `select("*")`, shipping every column of all
 * hundred exercises to the browser on every open. Five of them were read by
 * nothing: muscle_group (the picker shows primary_muscles now), is_unilateral
 * (open decision 4, still deferred), secondary_muscles (volume is counted in
 * the database, off the log, never here), and created_by / created_at, which
 * are bookkeeping the UI has no business seeing.
 *
 * They are gone from this type as well as from the query, so the compiler is
 * what stops the next person reading a field that is no longer fetched --
 * otherwise the two drift and you get `undefined` at runtime instead of an
 * error at build.
 */
export type Exercise = {
  id: string;
  name: string;
  aliases: string[];
  equipment: string | null;
  /** S29. Null means this is not a bodyweight movement. */
  bodyweight_fraction: number | null;
  /**
   * S49. Whether `load_lb` is the weight in ONE hand or on one side -- a
   * dumbbell, a plate-loaded arm -- rather than the whole movement. Nothing is
   * ever doubled from it; it exists so the field says which number to type.
   */
  load_is_per_side: boolean;
  /**
   * S32. What the lift trains directly. Also what the picker displays, since
   * it is the real classification rather than a second copy of it.
   */
  primary_muscles: string[];
};

/** Only the two that are implemented; the column pins the rest (decision 5). */
export type SetType = "straight" | "warmup" | "drop" | "myorep" | "top" | "backoff";

export type WorkoutSet = {
  id: string;
  workout_exercise_id: string;
  set_index: number;
  reps: number | null;
  /** Pounds (decision 1). Zero is real and means bodyweight only. */
  load_lb: number;
  /** S24. Null is "not recorded"; 0 is "taken to failure". Never collapse them. */
  rir: number | null;
  /**
   * S25, no longer reachable from the UI (S46). It existed so that pre-fill
   * would not inherit a set you never did; suggestions now come from your best
   * recent set or from the set you just did, so an absent set is simply absent.
   * The column stays, so bringing it back is a UI change and not a migration.
   */
  skipped: boolean;
  set_type: SetType;
};

/** An ordered slot in a session. Sets hang off this, never off the exercise. */
export type WorkoutSlot = {
  id: string;
  exercise_id: string;
  /** Denormalised at log time so recategorising an exercise cannot rewrite it. */
  name: string;
  /**
   * Still written, no longer read. primary_muscles below is the real answer and
   * this is a second copy of the same fact -- which is how a deadlift came to
   * display as "Back" while counting toward Glutes and Hamstrings. Kept because
   * the column is `not null` and dropping it is a migration nothing needs.
   */
  muscle_group: string;
  primary_muscles: string[];
  sort_order: number;
  sets: WorkoutSet[];
};

export type Workout = {
  id: string;
  log_date: string;
  started_at: string;
  ended_at: string | null;
  bodyweight_lb: number | null;
};

/** What a pre-filled row starts as, before anyone confirms it (S23). */
export type SetDraft = {
  reps: number | null;
  load_lb: number;
  set_type: SetType;
};

/**
 * S32. The volume vocabulary, and the only muscle names the database accepts --
 * `exercises_muscles_known` in 0013 pins the same sixteen, so adding one here
 * without a migration produces a constraint violation rather than a new group.
 *
 * Back is split into Lats / Upper back / Lower back because one Back group let
 * a month of nothing but pulldowns read as a fully trained back. Exercises
 * created before 0013 keep whatever `muscle_group` they were given, so "Back"
 * still exists in that column and is still displayed; it is simply no longer
 * offered.
 */
export const MUSCLE_GROUPS = [
  "Chest",
  "Lats",
  "Upper back",
  "Lower back",
  "Traps",
  // Three heads, not one lump beside one head. 0019 has the argument: front is
  // pressing and gets huge indirect volume, side and rear get almost none, and
  // splitting only rear made the other two uncountable.
  "Front delts",
  "Side delts",
  "Rear delts",
  "Biceps",
  "Triceps",
  "Forearms",
  "Quads",
  "Hamstrings",
  "Glutes",
  "Calves",
  // Adductors and Core last, after the leg chain rather than inside it. The
  // order is read top to bottom as push, pull, legs; adductors sat between
  // glutes and calves and broke that reading for a group almost nothing trains
  // directly. Core closes the list for the same reason.
  "Adductors",
  "Core",
] as const;

/**
 * S32. Working sets credited to one muscle for one day, straight off the
 * muscle_volume view. Fractional: a secondary muscle earns half a set, so 4.5
 * is a normal value and rounding it to 5 would quietly re-inflate exactly what
 * the 0.5 rule exists to deflate.
 */
export type MuscleVolume = { muscle: string; sets: number };


/**
 * How many months the train tab holds at once, and the buffer it keeps ahead of
 * you (S50).
 *
 * Fetching the whole log made paging instant but grew without limit -- fine at
 * 175 sessions, a liability at ten years. Six months is roughly what anyone
 * scrolls back through in one sitting, and the window extends BEFORE you reach
 * its edge, so the fetch happens while you are still looking at a month you
 * already have. Same idea as a search box querying on your third keystroke: the
 * work is real, it just never happens where you can see it.
 */
export const WINDOW_MONTHS = 6;

/** Extend once you are this close to the oldest month held. */
export const WINDOW_BUFFER_MONTHS = 2;

/** A YYYY-MM shifted by whole months, valid across a year boundary. */
export function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split("-").map(Number);
  const d = new Date(year, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export const EQUIPMENT = [
  "Barbell",
  "Dumbbell",
  "Machine",
  "Cable",
  "Bodyweight",
  "Other",
] as const;

/**
 * Can this lift honestly be logged with no external load? (S47)
 *
 * `load_lb = 0` means bodyweight, which is a real answer for a pull-up and a
 * nonsense one for a bench press. Either signal is enough: the seed set seeds
 * `bodyweight_fraction` for genuine bodyweight movements, and a user-created
 * exercise only carries `equipment`, so both are checked.
 */
export function allowsBodyweight(exercise: Exercise | null): boolean {
  if (!exercise) return false;
  return exercise.bodyweight_fraction != null || exercise.equipment === "Bodyweight";
}

/**
 * What to call the load field (S49). The convention is stated at the point of
 * entry so the same lift cannot be logged 140 one week and 70 the next -- which
 * is the failure that actually corrupts a series, and the one no amount of
 * arithmetic downstream can undo.
 */
export function loadLabel(exercise: Exercise | null, unit: DisplayUnit = "lb"): string {
  return exercise?.load_is_per_side ? `Load per side (${unit})` : `Load (${unit})`;
}

/** A stored pound load in the reader's unit: "135 lb", "61.2 kg". */
export function loadText(loadLb: number, unit: DisplayUnit = "lb"): string {
  return `${trim(toDisplay(loadLb, unit))} ${unit}`;
}

const LIMITS = { loadLb: 3000, reps: 200, rir: 10 };

/**
 * What is wrong with each field of a set, or null. The form and the server both
 * ask here, so the button never offers what the server would refuse.
 *
 * Reps and rir are whole numbers because their columns are integers. Null is
 * "not filled in", which is for the caller to judge; NaN is text that is not a
 * number.
 */
export function setFaults(
  set: { load_lb: number; reps: number | null; rir: number | null },
  unit: DisplayUnit = "lb",
): { load: string | null; reps: string | null; rir: string | null } {
  const whole = (n: number | null, min: number, max: number) =>
    n === null || (Number.isInteger(n) && n >= min && n <= max);
  // Rounded down, so the limit named in kg is itself accepted.
  const maxLoad = Math.floor(toDisplay(LIMITS.loadLb, unit)).toLocaleString("en-US");
  return {
    load:
      set.load_lb >= 0 && set.load_lb <= LIMITS.loadLb
        ? null
        : `Load must be a number from 0 to ${maxLoad} ${unit}`,
    reps: whole(set.reps, 1, LIMITS.reps)
      ? null
      : `Reps must be a whole number from 1 to ${LIMITS.reps}`,
    // Zero is a real value: taken to failure (S24).
    rir: whole(set.rir, 0, LIMITS.rir)
      ? null
      : `Reps left must be a whole number from 0 to ${LIMITS.rir}`,
  };
}

/** S27: the same ranking the food picker uses, because it is the same function. */
export function searchExercises(exercises: Exercise[], query: string): Exercise[] {
  return searchNamed(exercises, query);
}

/**
 * A set that counts. Warm-ups do not, and neither does one you did not do.
 *
 * Called a WORKING set, not a "hard set". Hard set is RP vocabulary and it
 * asserts proximity to failure -- something this app records in `rir` and
 * deliberately does not check here. Naming the function after a claim the query
 * does not make is how a definition quietly drifts from its name.
 */
export function isWorkingSet(set: WorkoutSet): boolean {
  // Same rule as the volume views (0036): a set with no reps was not done.
  return !set.skipped && set.set_type !== "warmup" && (set.reps ?? 0) > 0;
}

/**
 * How a confirmed set reads back. Bodyweight movements log `load_lb = 0`, which
 * is a real answer rather than a missing one, so it gets a word instead of "0 lb".
 */
export function setSummary(set: WorkoutSet, unit: DisplayUnit = "lb"): string {
  if (set.skipped) return "Skipped";
  const rir = set.rir === null ? "" : set.rir === 0 ? " · to failure" : ` · ${set.rir} RIR`;
  return `${loadReps(set.load_lb, set.reps, unit)}${rir}`;
}

/**
 * Estimated one-rep max, Brzycki: `load x 36 / (37 - reps)`.
 *
 * Brzycki over Epley because a single returns the load exactly -- 185 x 1 is a
 * 185 lb max, where Epley would call it 191.
 *
 * **It means nothing above about ten reps, and comparing across that line is
 * nonsense.** Unbounded, it rates a 140 x 30 squat at e720 against a genuine
 * 315 single. That is why it does not appear in the S45 suggestion at all, and
 * why every comparison here happens strictly inside one rep band.
 *
 * Reps are clamped at 36 because the denominator hits zero at 37 and turns
 * negative beyond, which would sort a genuine top set below a light one. That
 * guard is arithmetic; the banding above is the part that matters.
 */
function estimated1RM(loadLb: number, reps: number | null): number {
  const r = reps ?? 0;
  if (r <= 0) return 0;
  if (r === 1) return loadLb;
  return (loadLb * 36) / (37 - Math.min(r, 36));
}

/** Above this, a set is judged as a rep effort rather than as a projected max. */
export const REP_CAP = 10;

/** One colour per pinned lift on the progress chart. */
export const MAX_PINS = 4;

/** Past this, Brzycki is a guess large enough to flatten the chart, so the set is not plotted. */
export const PLOT_REP_LIMIT = 20;

/**
 * The three kinds of best, kept apart (S33).
 *
 * An estimated max and a measured single are different claims, and a twenty-rep
 * set is not a worse version of a heavy triple. Collapsing them into one number
 * is what makes an app congratulate you on a 140 lb squat.
 */
export type Bests = {
  /** Highest estimated 1RM among sets of 1-REP_CAP reps. */
  e1rm: number;
  /** Highest estimated 1RM among sets above REP_CAP, compared only to each other. */
  repBand: number;
  /** Heaviest actual single. Measured, not projected. */
  single: number;
};

export const NO_BESTS: Bests = { e1rm: 0, repBand: 0, single: 0 };

type PrKind = "single" | "e1rm" | "rep";

/** Fold a set into a running best. Warm-ups and skipped sets never count. */
export function foldBest(bests: Bests, set: WorkoutSet): Bests {
  if (!isWorkingSet(set)) return bests;
  const reps = set.reps ?? 0;
  if (reps <= 0) return bests;

  const e = estimated1RM(set.load_lb, set.reps);
  return {
    e1rm: reps <= REP_CAP ? Math.max(bests.e1rm, e) : bests.e1rm,
    repBand: reps > REP_CAP ? Math.max(bests.repBand, e) : bests.repBand,
    single: reps === 1 ? Math.max(bests.single, set.load_lb) : bests.single,
  };
}

/**
 * Did this set beat anything? (S33)
 *
 * Each band is compared only against its own history, so a set of twenty is
 * measured against your other sets of twenty and never against a heavy single.
 * A true single reports as a single even though it also moves the e1RM number:
 * "you lifted more than you have ever lifted" is a bigger fact than an estimate
 * going up, and it is the one worth saying.
 *
 * Returns null on a first-ever set of a lift. Everything beats nothing, and
 * announcing that is noise rather than news.
 */
export function prFor(set: WorkoutSet, bests: Bests): PrKind | null {
  if (!isWorkingSet(set)) return null;
  const reps = set.reps ?? 0;
  if (reps <= 0) return null;

  if (reps === 1 && bests.single > 0 && set.load_lb > bests.single) return "single";

  const e = estimated1RM(set.load_lb, set.reps);
  if (reps <= REP_CAP) return bests.e1rm > 0 && e > bests.e1rm ? "e1rm" : null;
  return bests.repBand > 0 && e > bests.repBand ? "rep" : null;
}

/** What to say when one lands. Short: it is read mid-session, standing up. */
export function prMessage(kind: PrKind, exerciseName: string): string {
  switch (kind) {
    case "single":
      return `Heaviest ${exerciseName} single yet`;
    case "e1rm":
      return `Strongest ${exerciseName} set yet`;
    case "rep":
      return `Best high-rep ${exerciseName} set yet`;
  }
}

/**
 * The last time an exercise was trained: its sets, and when. Lives here rather
 * than on the route that queries it -- a page file is a strange home for a type
 * two other modules need.
 */
export type LastSession = { sets: WorkoutSet[]; date: string };

/**
 * Everything a session screen knows about what came before, keyed by SLOT --
 * so the same lift twice in one session gets the same history in both places
 * without the caller re-mapping it.
 *
 * Fetched as a unit because it is displayed as a unit: the suggestion a set
 * form opens with and the bar a PR is measured against are the same question
 * asked twice, and neither of them gates logging a set.
 */
export type SlotHistory = {
  lastSessions: Record<string, LastSession>;
  bests: Record<string, Bests>;
};

export const NO_HISTORY: SlotHistory = { lastSessions: {}, bests: {} };

/**
 * The set to open with: the heaviest one, ties broken by more reps (S45).
 *
 * No estimated 1RM anywhere in this path, and that is deliberate. Converting a
 * set to a projected single is only meaningful up to about ten reps, and
 * bounding the comparison to fix that produced a worse bug: a session of
 * 25 x 15, 25 x 12, 25 x 10 collapsed to the only set under the bound and
 * suggested 25 x 10 -- the weakest of the three. Load with reps as the
 * tie-break needs no formula, no cap and no rep bands, and cannot rank a
 * 140 x 30 squat above a 315 single because it converts nothing.
 *
 * The estimate still belongs in PR detection (S33), where the comparison is
 * bounded to a rep range by design. It does not belong here.
 *
 * Warm-ups and skipped sets are never candidates: a warm-up is not what you
 * want offered as the opening set of today's work.
 */
function topSet(sets: WorkoutSet[]): WorkoutSet | null {
  const candidates = sets.filter(isWorkingSet);
  if (candidates.length === 0) return null;

  return candidates.reduce((best, set) => {
    if (set.load_lb !== best.load_lb) return set.load_lb > best.load_lb ? set : best;
    return (set.reps ?? 0) > (best.reps ?? 0) ? set : best;
  });
}

/** Where a suggested set came from, so the sheet can say so out loud. */
type Suggestion = {
  draft: SetDraft;
  /** "Set 2 today" or "Mon 25 Aug", shown on the Previous line. */
  from: string;
  detail: string;
};

/**
 * What to pre-fill the Add-set sheet with (S45).
 *
 * The rule changes with where you are in the exercise, because what is
 * informative changes:
 *
 *   - FIRST set of this exercise today -> last session's best set. You have no
 *     information about today yet, so the most useful anchor is your best
 *     recent effort at this lift.
 *   - SECOND set onward -> the set you just did. By then today's information
 *     beats last week's outright: you already know how the weight is moving.
 *
 * Returns null when there is nothing to suggest -- the first time you ever do a
 * lift opens an empty sheet, because a zero is a claim and a blank is not.
 */
export function suggestFor(
  setsToday: WorkoutSet[],
  lastSession: { sets: WorkoutSet[]; date: string } | null,
  unit: DisplayUnit = "lb",
): Suggestion | null {
  const prior = [...setsToday].reverse().find(isWorkingSet);
  if (prior) {
    return {
      draft: { reps: prior.reps, load_lb: prior.load_lb, set_type: "straight" },
      from: "Last set",
      detail: loadReps(prior.load_lb, prior.reps, unit),
    };
  }

  if (!lastSession) return null;
  const best = topSet(lastSession.sets);
  if (!best) return null;

  return {
    draft: { reps: best.reps, load_lb: best.load_lb, set_type: "straight" },
    from: shortDate(lastSession.date),
    detail: loadReps(best.load_lb, best.reps, unit),
  };
}

/** A day as a heading: "Today", "Yesterday", or its short date. */
export function dayTitle(date: string, today: string): string {
  if (date === today) return "Today";
  const yesterday = new Date(`${today}T12:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  const y = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
  return date === y ? "Yesterday" : shortDate(date);
}

/** "100 lb × 12", or "bodyweight × 12" where the load is a real zero (S29). */
function loadReps(loadLb: number, reps: number | null, unit: DisplayUnit = "lb"): string {
  const load = loadLb === 0 ? "bodyweight" : loadText(loadLb, unit);
  return `${load} × ${reps ?? 0}`;
}

/**
 * "Sun, Oct 18", or "Sun, Oct 18, 2025" outside the current year. Midday, so a
 * date-only string cannot drift a day on parse. A fixed locale, so the server
 * and the phone render the same text.
 */
export function shortDate(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

/** Trailing-zero-free pounds: 135 not 135.0, but 132.5 stays 132.5. */
export function trim(n: number): string {
  return String(Math.round(n * 10) / 10);
}

// ------------------------------------------------ one lift, over months (S80)

/**
 * A session's best working set for one exercise, as an estimated 1RM.
 *
 * TWO SERIES, NEVER ONE. S33 keeps 1-REP_CAP reps and everything above it in
 * separate bands because Brzycki means nothing past about ten reps -- a merged
 * line rates a 140 x 30 squat above a genuine 315 single, which is the exact
 * mistake this app refuses to make anywhere else. Null where a session had no
 * set in that band, so the chart draws a gap rather than a slope down to zero.
 */
export type LiftPoint = {
  date: string;
  e1rm: number | null;
  repBand: number | null;
  /** Most reps in one bodyweight set, which is what a pull-up is measured by. */
  reps: number | null;
};

/** What was actually lifted that day. The chart shows shape; these show facts. */
export type LiftSession = { date: string; sets: WorkoutSet[] };

/**
 * Below this the chart is a sentence instead (S79 rule 4). Four sessions,
 * because a beginner's lifts climb visibly without a chart and three points is
 * a straight line with an opinion.
 */
export const MIN_LIFT_SESSIONS = 4;

/**
 * One session's estimate swings with the rep scheme, so the line is the best
 * estimate over the trailing six weeks. After a longer break there is no best to
 * draw, so the lines of a lift stop and start again.
 */
export const TREND_DAYS = 42;

/**
 * Every session containing one exercise, folded into chart points and set lists.
 *
 * MERGED BY DATE, not by slot. The same lift twice in one session -- heavy, then
 * a back-off -- is deliberately two `workout_exercises` rows (0009), and
 * plotting them as two points would put two dots on one day and imply the
 * second was a decline.
 */
export function liftHistory(
  slots: { log_date: string; sets: WorkoutSet[] }[],
): { points: LiftPoint[]; sessions: LiftSession[] } {
  const byDate = new Map<string, WorkoutSet[]>();
  for (const slot of slots) {
    const list = byDate.get(slot.log_date) ?? [];
    list.push(...slot.sets.filter(isWorkingSet));
    byDate.set(slot.log_date, list);
  }

  const dates = [...byDate.keys()].sort();
  const points: LiftPoint[] = [];
  const sessions: LiftSession[] = [];

  for (const date of dates) {
    const sets = byDate.get(date) ?? [];
    let e1rm = 0;
    let repBand = 0;
    let bestReps = 0;
    for (const set of sets) {
      const reps = set.reps ?? 0;
      if (reps <= 0) continue;
      // Brzycki on a zero load is zero, so bodyweight work is charted by reps.
      if (set.load_lb === 0) {
        bestReps = Math.max(bestReps, reps);
        continue;
      }
      const e = estimated1RM(set.load_lb, set.reps);
      if (reps <= REP_CAP) e1rm = Math.max(e1rm, e);
      else if (reps <= PLOT_REP_LIMIT) repBand = Math.max(repBand, e);
    }
    // A session with only unfilled or zero-rep sets contributes no point at
    // all, rather than a zero -- it is a slot somebody opened and left.
    if (sets.length === 0) continue;
    points.push({
      date,
      e1rm: e1rm > 0 ? Math.round(e1rm) : null,
      repBand: repBand > 0 ? Math.round(repBand) : null,
      reps: bestReps > 0 ? bestReps : null,
    });
    sessions.push({ date, sets });
  }

  return { points, sessions: sessions.reverse() };
}

/** Does this exercise have any high-rep work at all? Decides the second series. */
export function hasRepBand(points: LiftPoint[]): boolean {
  return points.some((p) => p.repBand !== null);
}

/** Enough sessions to draw at all (S79 rule 4). Shared so both callers agree. */
export function enoughSessions(points: LiftPoint[]): boolean {
  return points.filter(hasLiftValue).length >= MIN_LIFT_SESSIONS;
}

export function hasLiftValue(p: LiftPoint): boolean {
  return p.e1rm !== null || p.repBand !== null || p.reps !== null;
}

/** Bodyweight only, ever: chart the reps, since there is no load to estimate from. */
export function repsOnly(points: LiftPoint[]): boolean {
  return points.some((p) => p.reps !== null) && points.every((p) => p.e1rm === null && p.repBand === null);
}
