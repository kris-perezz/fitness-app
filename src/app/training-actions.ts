"use server";

/**
 * Lifting actions (S22-S28). A separate module from `actions.ts` rather than an
 * addition to it: the food side is already 600 lines, the two domains share
 * nothing but the Supabase client, and "use server" files are the one place
 * where a big file is genuinely harder to read -- every export in here is a
 * network endpoint.
 */

import { revalidatePath } from "next/cache";
import { authUser, createClient, plain } from "@/lib/supabase/server";
import { clearOpenWorkoutCookie, setOpenWorkoutCookie } from "@/lib/open-workout-cookie";
import { setFaults, type Exercise, type SetType } from "@/lib/training";
import { hasArrived, type SentAgain } from "@/lib/sent-sets";
import { BAD_ROW_ID, isRowId } from "@/lib/row-id";
import { serverToday } from "@/lib/server-time";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * The session for a given day, created if it does not exist yet (S52).
 *
 * One action, not two. With at most one session per date there is exactly one
 * thing a date can refer to, so "start today" and "add last Tuesday" stopped
 * being different questions -- which is why the screen has one button.
 *
 * Today's session is created OPEN, because you are about to train. Any earlier
 * day is created already finished: "open" means "I am training right now",
 * which can only be one thing and can only be today (S51).
 */
export async function openWorkoutOn(
  date: string,
): Promise<{ id: string | null; error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { id: null, error: "Not signed in" };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { id: null, error: "Not a valid date" };

  const today = await serverToday();
  // A workout you have not done yet is a plan, and planning is out of scope
  // (open decision 2). The picker does not offer future dates; this is what
  // makes that a rule rather than a convention.
  if (date > today) return { id: null, error: "That day has not happened yet" };

  // Anything left open from an earlier day is over, whatever the button says.
  const stale = await closeStaleWorkout(supabase, user.id, today);
  if (stale) return { id: null, error: stale };

  const { data: existing, error: findError } = await supabase
    .from("workouts")
    .select("id")
    .eq("log_date", date)
    .maybeSingle();
  if (findError) return { id: null, error: plain(findError) };
  if (existing) {
    if (date === today) {
      await setOpenWorkoutCookie(existing.id as string);
      // The INSERT branch below already does this; this branch -- reopening
      // a day that already has a session -- did not, which is a real gap
      // even if it was not the cause of the slow reopen this was chasing
      // (that was the cookie's missing maxAge, see open-workout-cookie.ts).
      revalidatePath("/train", "layout");
    }
    return { id: existing.id as string, error: null };
  }

  const { data, error } = await supabase
    .from("workouts")
    .insert({
      user_id: user.id,
      log_date: date,
      ended_at: date === today ? null : new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) return { id: null, error: plain(error) };

  if (date === today) await setOpenWorkoutCookie(data.id as string);
  revalidatePath("/train", "layout");
  return { id: data.id as string, error: null };
}

/**
 * Close a session left open on an earlier day (S53).
 *
 * Forgetting to press Finish is the normal case, not an edge one -- the last
 * thing you do in a gym is leave. So a session whose date is not today is over
 * by definition, and this is called on viewing the train tab as well as before
 * opening any session, rather than waiting for the next deliberate action.
 *
 * Safe to call when there is nothing to close, and safe to call twice.
 */
export async function closeStaleWorkouts(): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const failed = await closeStaleWorkout(supabase, user.id, await serverToday());
  if (failed) return { error: failed };

  revalidatePath("/train", "layout");
  return { error: null };
}

export async function finishWorkout(id: string) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const failed = await closeWorkout(supabase, id, user.id);
  if (failed) return { error: failed };

  await clearOpenWorkoutCookie(id);
  revalidatePath("/train", "layout");
  return { error: null };
}

/**
 * Deletes an empty session outright rather than closing it. An abandoned
 * session with no sets in it is not history, it is litter -- and leaving it
 * closed-but-empty would clutter every future "what did I do last time" read.
 */
export async function discardWorkout(id: string) {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const { error } = await supabase.from("workouts").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: plain(error) };

  await clearOpenWorkoutCookie(id);
  revalidatePath("/train", "layout");
  return { error: null };
}

/**
 * Add an exercise slot.
 *
 * One statement (0014, add_workout_exercise) rather than five sequential round
 * trips -- getUser, ownership, catalog lookup, max(sort_order), insert -- each
 * of which was waiting on the one before it. RLS on `workouts` is what enforces
 * ownership inside the function, so the check is no longer a separate query
 * that could be forgotten.
 *
 * The name, muscle group and muscle lists are still copied onto the slot at
 * this moment and never read from `exercises` again, so recategorising a lift
 * cannot rewrite what past sessions say it was (S32 -- the same rule as S7 and
 * S19). They are copied inside the function, from the catalog, so the client
 * cannot assert what a lift trains.
 *
 * `seen` comes with a lift whose earlier try got no answer: the slots on the screen. The function names
 * its rows itself, so a slot of this lift that is not among them is how that try shows.
 */
export async function addWorkoutExercise(
  workoutId: string,
  exerciseId: string,
  seen?: string[],
): Promise<{ error: string | null }> {
  const supabase = await createClient();

  if (seen) {
    const { data: held, error: heldError } = await supabase
      .from("workout_exercises")
      .select("id")
      .eq("workout_id", workoutId)
      .eq("exercise_id", exerciseId);
    if (heldError) return { error: plain(heldError) };
    if (held.some(({ id }) => !seen.includes(id as string))) {
      revalidatePath("/train", "layout");
      return { error: null };
    }
  }

  const { error } = await supabase.rpc("add_workout_exercise", {
    p_workout_id: workoutId,
    p_exercise_id: exerciseId,
  });
  if (error) return { error: plain(error) };

  revalidatePath("/train", "layout");
  return { error: null };
}

export async function removeWorkoutExercise(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("workout_exercises").delete().eq("id", id);
  if (error) return { error: plain(error) };

  revalidatePath("/train", "layout");
  return { error: null };
}

export type SetInput = {
  set_index: number;
  reps: number | null;
  load_lb: number;
  rir: number | null;
  skipped: boolean;
  set_type: SetType;
};

/**
 * Confirm a set (S22). A row exists in `workout_sets` only once it has been
 * confirmed -- the pre-filled rows on screen are drafts in the browser, which
 * is why there is no `done` column here. "Not yet confirmed" and "confirmed"
 * are then the same distinction as "no row" and "row", with nothing to keep in
 * sync.
 */
/** `again` comes with a set whose earlier try may have been stored without an answer. */
export async function logSet(
  workoutExerciseId: string,
  input: SetInput,
  again?: SentAgain,
): Promise<{ error: string | null; already?: boolean }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { error: "Not signed in" };

  const invalid = validateSet(input);
  if (invalid) return { error: invalid };

  if (again) {
    const { data: held, error: heldError } = await supabase
      .from("workout_sets")
      .select("reps, load_lb, rir, set_type")
      .eq("workout_exercise_id", workoutExerciseId)
      .order("set_index")
      .order("created_at");
    if (heldError) return { error: plain(heldError) };
    if (hasArrived({ ...input, after: again.after }, again.others, held)) {
      revalidatePath("/train", "layout");
      return { error: null, already: true };
    }
  }

  // Numbered here, not from the client's count, which is stale whenever
  // another add or delete is still in flight.
  const { data: lastSet, error: readError } = await supabase
    .from("workout_sets")
    .select("set_index")
    .eq("workout_exercise_id", workoutExerciseId)
    .order("set_index", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (readError) return { error: plain(readError) };

  const { error } = await supabase.from("workout_sets").insert({
    workout_exercise_id: workoutExerciseId,
    reps: input.reps,
    load_lb: input.load_lb,
    rir: input.rir,
    skipped: input.skipped === true,
    set_type: input.set_type,
    set_index: lastSet ? lastSet.set_index + 1 : 0,
  });
  if (error) return { error: plain(error) };

  revalidatePath("/train", "layout");
  return { error: null };
}

export async function updateSet(id: string, input: Omit<SetInput, "set_index">) {
  const supabase = await createClient();
  const invalid = validateSet(input);
  if (invalid) return { error: invalid };

  const { error } = await supabase
    .from("workout_sets")
    .update({
      reps: input.reps,
      load_lb: input.load_lb,
      rir: input.rir,
      skipped: input.skipped === true,
      set_type: input.set_type,
    })
    .eq("id", id);
  if (error) return { error: plain(error) };

  revalidatePath("/train", "layout");
  return { error: null };
}

export async function deleteSet(id: string) {
  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("workout_sets")
    .delete()
    .eq("id", id)
    .select("workout_exercise_id")
    .maybeSingle();
  if (error) return { error: plain(error) };

  // Close the gap, so "Set 3" still means the third set.
  if (deleted) {
    const { data: rest } = await supabase
      .from("workout_sets")
      .select("id, set_index")
      .eq("workout_exercise_id", deleted.workout_exercise_id)
      .order("set_index")
      .order("created_at");
    await Promise.all(
      (rest ?? [])
        .map((set, i) => (set.set_index === i ? null : supabase.from("workout_sets").update({ set_index: i }).eq("id", set.id)))
        .filter((update) => update !== null),
    );
  }

  revalidatePath("/train", "layout");
  return { error: null };
}

/**
 * S28. Created from the picker, the way a food is, rather than on a screen of
 * its own -- an unknown lift is a dead end otherwise, and a dead end mid-session
 * is when people stop logging.
 */
export async function createExercise(input: {
  name: string;
  muscle_group: string;
  equipment: string | null;
}, rowId: string): Promise<{ exercise: Exercise | null; error: string | null }> {
  const supabase = await createClient();
  const user = await authUser(supabase);
  if (!user) return { exercise: null, error: "Not signed in" };

  const name = sentenceCase(input.name.trim());
  if (!name) return { exercise: null, error: "Name is required" };
  if (!input.muscle_group) return { exercise: null, error: "Muscle group is required" };
  if (!isRowId(rowId)) return { exercise: null, error: BAD_ROW_ID };

  const { data, error } = await supabase
    .from("exercises")
    .upsert({
      // Slug plus a short random tail: two people inventing "Machine row" must
      // not collide on the primary key, and the seed set already owns the tidy
      // slugs.
      id: `${slug(name)}_${rowId.slice(0, 8)}`,
      name,
      aliases: [],
      muscle_group: input.muscle_group,
      // S32. The one group chosen above IS the primary muscle -- without this a
      // custom exercise is loggable but counts toward nothing, which is the one
      // failure the volume view cannot show you. Secondaries are left empty
      // rather than guessed; a blank 0.5 column is honest, an invented one is
      // not. `exercises_muscles_known` rejects the row if this is ever empty.
      primary_muscles: [input.muscle_group],
      secondary_muscles: [],
      equipment: input.equipment,
      created_by: user.id,
    })
    .select("*")
    .single();
  if (error) return { exercise: null, error: plain(error) };

  revalidatePath("/train");
  return { exercise: data as Exercise, error: null };
}

// ------------------------------------------------------------------ helpers

/**
 * "Low To High Cable Fly" -> "Low to high cable fly", matching the catalog.
 * Words with two capitals in a row (RDL, EZ-bar) are left as typed.
 */
function sentenceCase(name: string): string {
  return name
    .split(/\s+/)
    .map((word, i) => {
      if (/[A-Z]{2}/.test(word)) return word;
      const lower = word.toLowerCase();
      return i === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
    })
    .join(" ");
}

function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "exercise"
  );
}

function validateSet(input: Omit<SetInput, "set_index">): string | null {
  const { load, reps, rir } = setFaults(input);
  return load ?? reps ?? rir;
}


/**
 * Closes a session, and deletes it instead if nothing was logged in it.
 *
 * `ended_at` is the timestamp of the LAST SET, not now. A session you forgot to
 * finish on Tuesday and closed on Thursday did not last two days, and recording
 * that it did would be a lie the app told itself. Falling back to `started_at`
 * covers a session with slots but no sets.
 */
async function closeWorkout(
  supabase: ServerClient,
  workoutId: string,
  userId: string,
): Promise<string | null> {
  const { data: slots, error: slotError } = await supabase
    .from("workout_exercises")
    .select("id")
    .eq("workout_id", workoutId);
  if (slotError) return plain(slotError);

  // An abandoned session with nothing in it is not history, it is litter -- and
  // leaving it closed-but-empty would clutter the calendar with a day that
  // claims a workout happened.
  if (!slots || slots.length === 0) {
    const { error } = await supabase
      .from("workouts")
      .delete()
      .eq("id", workoutId)
      .eq("user_id", userId);
    return error ? plain(error) : null;
  }

  const { data: last } = await supabase
    .from("workout_sets")
    .select("created_at")
    .in(
      "workout_exercise_id",
      slots.map((s) => s.id as string),
    )
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: workout } = await supabase
    .from("workouts")
    .select("started_at")
    .eq("id", workoutId)
    .maybeSingle();

  const endedAt =
    (last?.created_at as string | undefined) ??
    (workout?.started_at as string | undefined) ??
    new Date().toISOString();

  const { error } = await supabase
    .from("workouts")
    .update({ ended_at: endedAt })
    .eq("id", workoutId)
    .eq("user_id", userId);
  return error ? plain(error) : null;
}

/** Closes whatever is open on a day that is not today. Null when nothing was. */
async function closeStaleWorkout(
  supabase: ServerClient,
  userId: string,
  today: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("workouts")
    .select("id, log_date")
    .is("ended_at", null)
    .maybeSingle();
  if (error) return plain(error);
  if (!data || data.log_date === today) return null;

  const failed = await closeWorkout(supabase, data.id as string, userId);
  if (!failed) await clearOpenWorkoutCookie(data.id as string);
  return failed;
}

/**
 * S50. One more slice of history for the train tab, fetched in the background
 * as the calendar approaches the edge of what is already loaded.
 *
 * Inclusive of both months. Returns rows, not components: the caller merges
 * them into what it holds and keeps paging without a navigation, which is the
 * whole point -- a month change must never wait on a network call.
 *
 * No revalidatePath. Nothing was written, and re-rendering the route would
 * undo the reason this exists.
 */
export async function loadTrainingWindow(
  fromMonth: string,
  toMonth: string,
): Promise<{
  sessions: { id: string; date: string; exercises: string[]; setCount: number; volumeLb: number }[];
  volume: { date: string; muscle: string; sets: number }[];
  error: string | null;
}> {
  const empty = { sessions: [], volume: [] };
  if (!/^\d{4}-\d{2}$/.test(fromMonth) || !/^\d{4}-\d{2}$/.test(toMonth)) {
    return { ...empty, error: "Bad month range" };
  }

  const supabase = await createClient();
  const from = `${fromMonth}-01`;
  const to = lastDayOfMonth(toMonth);

  const [{ data: sessionRows, error: se }, { data: volumeRows, error: ve }] = await Promise.all([
    supabase
      .from("workout_summaries")
      .select("id, log_date, exercises, set_count, volume_lb")
      .gte("log_date", from)
      .lte("log_date", to)
      .order("log_date", { ascending: false }),
    supabase
      .from("muscle_volume")
      .select("log_date, muscle, sets")
      .gte("log_date", from)
      .lte("log_date", to),
  ]);
  if (se || ve) return { ...empty, error: plain((se ?? ve)!) };

  return {
    sessions: (sessionRows ?? []).map((row) => ({
      id: row.id as string,
      date: row.log_date as string,
      exercises: (row.exercises ?? []) as string[],
      setCount: Number(row.set_count),
      volumeLb: Number(row.volume_lb),
    })),
    volume: (volumeRows ?? []).map((row) => ({
      date: row.log_date as string,
      muscle: row.muscle as string,
      sets: Number(row.sets),
    })),
    error: null,
  };
}

/** Last calendar day of a YYYY-MM, via day 0 of the following month. */
function lastDayOfMonth(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10);
}
