"use client";

import {
  Fragment,
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Check, ChevronLeft, Dumbbell, Flame, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  dayTitle,
  NO_BESTS,
  allowsBodyweight,
  foldBest,
  isWorkingSet,
  loadLabel,
  loadText,
  shortDate,
  prFor,
  prMessage,
  setFaults,
  suggestFor,
  trim,
  type Exercise,
  type SetDraft,
  type Workout,
  type WorkoutSet,
  type WorkoutSlot,
} from "@/lib/training";
import { NO_HISTORY } from "@/lib/training";
import { fromDisplay, toDisplay, type DisplayUnit } from "@/lib/weight";
import type { Bests, LastSession, SlotHistory } from "@/lib/training";
import {
  addWorkoutExercise,
  deleteSet,
  discardWorkout,
  finishWorkout,
  logSet,
  removeWorkoutExercise,
  updateSet,
} from "@/app/training-actions";
import { reach } from "@/lib/reach";
import { useReturnFocusInline } from "@/lib/return-focus";
import {
  addForm,
  draftedForm,
  draftFailed,
  draftSent,
  dropDraft,
  dropWorkoutDrafts,
  editBase,
  editForm,
  keepDraft,
  liftsWithTyped,
  openDraft,
  othersWait,
  type DraftPlace,
  type FormPlace,
  type TypedSet,
} from "@/lib/set-draft";
import { deleteWithUndo } from "@/lib/undo";
import { stayWhileOffline, useScreenRouter } from "@/lib/offline";
import { refused, useChecked } from "@/components/checked-input";
import { afterPress } from "@/lib/after-press";
import { ExercisePicker } from "@/components/exercise-picker";
import { ScreenLink } from "@/components/screen-link";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Toggle } from "@/components/ui/toggle";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmAction } from "@/components/confirm-action";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import { useSwipe } from "@/lib/swipe";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { EVEN_COLUMNS, PAGE_SPLIT_STACKED, SURFACE, SURFACE_PAD } from "@/lib/ui";

/**
 * S22-S28, S43-S46. The gym screen.
 *
 * Button first, form second: an exercise shows the sets already logged, and
 * "Add set" opens a form underneath. Nothing sits on screen half-filled waiting
 * to be confirmed, which was the flaw in the first version -- a pre-filled row
 * plus a careless tap wrote a lift that never happened.
 *
 * What the form OPENS WITH is the suggestion (S45): last session's best set for
 * the opening set of a lift, and the set you just did for every set after it.
 * Shown muted until touched, so it reads as an offer rather than a claim.
 */
export function TrainScreen({
  workout,
  slots,
  history,
  exercises,
  today,
  unit,
  recentExerciseIds,
}: {
  workout: Workout;
  slots: WorkoutSlot[];
  /** Streamed, not awaited -- see `useStreamedHistory` below. */
  history: Promise<SlotHistory>;
  exercises: Exercise[];
  today: string;
  unit: DisplayUnit;
  recentExerciseIds: string[];
}) {
  const router = useScreenRouter();
  const { lastSessions, bests } = useStreamedHistory(history);
  const [picking, setPicking] = useState(false);
  // One set form open across the whole session: `${slotId}:add` or
  // `${slotId}:${setId}`. Two half-filled forms on one screen invite saving
  // the wrong one.
  const [openForm, setOpenForm] = useState<string | null>(null);

  // Once, when the workout is shown. In an effect, because the server cannot know what this browser kept.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenForm(draftedForm(workout.id, slots));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout.id]);

  // By form and out here, because a form can be left for another one and opened again while it saves.
  const [savingForms, setSavingForms] = useState<string[]>([]);
  // The lifts stay while the question fades out, so that its text does not change.
  const [asking, setAsking] = useState({ open: false, lifts: "" });

  const [pending, startTransition] = useTransition();
  // Lifts whose last try failed, perhaps only on the way back, so they may be in the session already.
  const unanswered = useRef(new Set<string>());

  // S26. A session left open from a previous day cannot absorb today's sets, so
  // it is closed where it stands rather than continued.
  const stale = workout.ended_at === null && workout.log_date !== today;
  const past = workout.log_date !== today;

  /**
   * Lifts picked but not yet confirmed by the server, by name.
   *
   * useOptimistic resets to [] on its own once the action settles and the new
   * props arrive, which is exactly the handover wanted: the placeholder is
   * replaced by the real slot rather than both being on screen at once.
   */
  const [addingNames, addOptimisticName] = useOptimistic<string[], string>(
    [],
    (current, name) => [...current, name],
  );

  /**
   * Slots being removed, hidden before the server has confirmed it. Same
   * reasoning as addingNames and the same self-clearing behaviour: confirming a
   * removal is a decision already made, so the row should not sit there through
   * a round trip looking like the tap missed.
   */
  const [removingIds, markRemoving] = useOptimistic<string[], string>(
    [],
    (current, id) => [...current, id],
  );

  function run(action: () => Promise<{ error: string | null }>, done?: () => void) {
    startTransition(async () => {
      const res = await action();
      if (res.error) {
        toast.error(res.error);
        return;
      }
      done?.();
      // No router.refresh() here. Every action in training-actions.ts calls
      // revalidatePath, and a Server Action that revalidates re-renders the
      // route and ships the new RSC payload in the SAME response -- refreshing
      // again was a second round trip and a second render of a page that had
      // just been rendered.
    });
  }

  const workingSets = slots.reduce((n, s) => n + s.sets.filter(isWorkingSet).length, 0);
  // Every row, warm-ups included. The header counts working sets because that
  // is what the session amounts to; a deletion warning has to count what is
  // actually destroyed, and the cascade takes warm-ups with everything else.
  const allSets = slots.reduce((n, s) => n + s.sets.length, 0);
  const volume = slots.reduce(
    (v, s) => v + s.sets.filter(isWorkingSet).reduce((t, x) => t + x.load_lb * (x.reps ?? 0), 0),
    0,
  );

  function finish() {
    // Already finished: Done only leaves, rather than re-finishing it.
    if (workout.ended_at) {
      // Before the drafts go: staying must not lose a half-typed set.
      if (stayWhileOffline()) return;
      dropWorkoutDrafts(workout.id);
      router.replace("/train?browse=1");
      return;
    }
    run(() => reach(finishWorkout(workout.id)), () => {
      dropWorkoutDrafts(workout.id);
      // The server deletes a session with no lifts rather than keeping it.
      toast.success(slots.length === 0 ? "Empty session discarded" : "Session finished");
      router.replace("/train");
    });
  }

  function askToFinish() {
    const lifts = liftsWithTyped(workout.id, slots, savingForms);
    // Offline, Done only says that it cannot leave, so nothing would be lost.
    if (lifts.length === 0 || (workout.ended_at && !navigator.onLine)) return finish();
    setAsking({ open: true, lifts: new Intl.ListFormat("en").format(lifts) });
  }

  // The back chevron as a gesture, and it carries ?browse=1 for the same reason
  // the chevron does: /train sends you straight back into an open session.
  const back = useSwipe({ onRight: () => router.replace("/train?browse=1") });

  return (
    <>
      <main className={cn(PAGE_SPLIT_STACKED, EVEN_COLUMNS, "touch-pan-y")} {...back}>
        <header className="flex items-center gap-1 py-1">
          {/* ?browse=1, because /train sends you back into an open session on
              sight (S26). A replace, so the phone's back button does not walk
              between the two in a loop. */}
          <Button
            size="icon-xl"
            variant="ghost"
            aria-label="All sessions"
            onClick={() => router.replace("/train?browse=1")}
          >
            <ChevronLeft className="size-5" />
          </Button>
          {/* Large text leaves no room for the figures beside the title. */}
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-1">
            <span className="text-sm font-medium">
              {past ? dayTitle(workout.log_date, today) : "Today's session"}
            </span>
            <span className="pr-1 text-xs tabular-nums text-muted-foreground">
              {workingSets} {workingSets === 1 ? "set" : "sets"}
              {volume > 0 && ` · ${Math.round(toDisplay(volume, unit)).toLocaleString()} ${unit}`}
            </span>
          </div>
        </header>

        {stale && (
          <Card className={cn(SURFACE, SURFACE_PAD, "lg:col-span-2")}>
            <p className="text-xs text-muted-foreground">
              Left open from {shortDate(workout.log_date)}. Finishing it keeps its sets on that
              day rather than rolling them into today.
            </p>
          </Card>
        )}

        {slots.length === 0 && (
          <Empty className="py-14 lg:col-span-2">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Dumbbell />
              </EmptyMedia>
              <EmptyTitle>Session is open</EmptyTitle>
              <EmptyDescription>
                Add the first lift. If you have done it before, its numbers come back with it.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {slots
          .filter((slot) => !removingIds.includes(slot.id))
          .map((slot) => (
          <SlotSection
            key={slot.id}
            slot={slot}
            last={lastSessions[slot.id] ?? null}
            bests={bests[slot.id] ?? NO_BESTS}
            // Looked up rather than denormalised onto the slot: these decide how
            // a form BEHAVES today, not what a past set meant, so they are the
            // things here that follow the catalog rather than freeze at log time.
            exercise={exercises.find((e) => e.id === slot.exercise_id) ?? null}
            unit={unit}
            workoutId={workout.id}
            onRemoving={markRemoving}
            openForm={openForm}
            onOpenForm={setOpenForm}
            savingForms={savingForms}
            onSavingForms={setSavingForms}
          />
        ))}

        {addingNames.map((name, i) => (
          <PendingSlot key={`${name}_${i}`} name={name} />
        ))}

        <Button
          variant="outline"
          // Always starts a row, or with an odd number of exercises it would hang beside the last one.
          className="mb-2 h-11 w-full text-base lg:col-start-1 lg:mb-0"
          onClick={() => setPicking(true)}
        >
          <Plus className="size-4" /> Add exercise
        </Button>

        <div className="flex w-full gap-3">
          <Button
            className="h-11 flex-1"
            disabled={pending}
            onClick={askToFinish}
          >
            {pending ? "Finishing" : workout.ended_at ? "Done" : "Finish session"}
          </Button>
          <ConfirmAction
            open={asking.open}
            onOpenChange={(open) => setAsking((now) => ({ ...now, open }))}
            title="Finish without the set you typed?"
            description={`What you typed for ${asking.lifts} is not saved, and will be lost.`}
            confirmLabel="Finish"
            onConfirm={finish}
          />
          {/* Offered whatever is in the session, not only while it is empty.
              It used to appear only for an empty one, which meant a single
              logged set made a session permanent: a mistyped date or a day
              opened by accident could never be removed. The wording carries
              the weight instead -- an empty session says nothing is lost, a
              full one counts out exactly what goes. */}
          <ConfirmAction
            title={allSets === 0 ? "Discard this session?" : "Delete this session?"}
            description={
              allSets === 0
                ? "Nothing has been logged in it yet, so nothing is lost -- the day simply goes back to being untrained."
                : `Its ${allSets} ${allSets === 1 ? "set" : "sets"} across ${slots.length} ${
                    slots.length === 1 ? "exercise" : "exercises"
                  } go with it. This cannot be undone.`
            }
            confirmLabel={allSets === 0 ? "Discard" : "Delete"}
            onConfirm={() => run(() => reach(discardWorkout(workout.id)), () => {
              dropWorkoutDrafts(workout.id);
              router.replace("/train");
            })}
            trigger={
              <Button
                size="icon-xl"
                variant="outline"
                tone="destructive"
                aria-label={allSets === 0 ? "Discard session" : "Delete session"}
                disabled={pending}
              >
                <Trash2 className="size-4" />
              </Button>
            }
          />
        </div>
      </main>

      <ExercisePicker
        open={picking}
        onOpenChange={setPicking}
        exercises={exercises}
        recentExerciseIds={recentExerciseIds}
        onPick={(exercise) => {
          // Closed and drawn before the round trip, not after it. Adding a lift
          // is a decision you have already made by the time you tap it; making
          // it wait on the network is what made the app feel slow even once
          // the query behind it was cheap.
          setPicking(false);
          startTransition(async () => {
            addOptimisticName(exercise.name);
            const seen = unanswered.current.has(exercise.id) ? slots.map((slot) => slot.id) : undefined;
            const res = await reach(addWorkoutExercise(workout.id, exercise.id, seen));
            // On failure the placeholder disappears with the transition.
            if (res.error) {
              unanswered.current.add(exercise.id);
              toast.error(res.error);
            } else unanswered.current.delete(exercise.id);
          });
        }}
      />
    </>
  );
}

/**
 * Last time's numbers and the all-time bests, resolved as they arrive rather
 * than before the screen renders.
 *
 * The server hands this down as an unresolved promise, so the three round
 * trips behind it are no longer in front of the first byte. Resolved in an
 * effect rather than with `use()` on purpose: `use()` suspends the component
 * that calls it, and the component that needs this is the one drawing the sets
 * you have already logged -- suspending it would put the whole session back
 * behind the wait this exists to remove.
 *
 * Until it lands, the screen renders with no history: the sets are all there,
 * the set form opens empty instead of pre-filled, and no PR badge shows. Each
 * of those is a suggestion about the past, and none of them stops you logging.
 */
function useStreamedHistory(history: Promise<SlotHistory>): SlotHistory {
  const [resolved, setResolved] = useState<SlotHistory | null>(null);

  useEffect(() => {
    let live = true;
    history.then(
      (value) => {
        if (live) setResolved(value);
      },
      // Swallowed rather than surfaced: the screen is already usable without
      // this, and a toast about missing suggestions mid-set is noise.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [history]);

  return resolved ?? NO_HISTORY;
}

/**
 * A lift that has been picked but not yet confirmed. Deliberately not a
 * skeleton: the name is already known, so showing it is more honest than
 * showing a grey box, and the spinner says the rest is on its way.
 */
function PendingSlot({ name }: { name: string }) {
  return (
    <Card className={cn(SURFACE, SURFACE_PAD)}>
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Spinner />
        {name}
      </div>
    </Card>
  );
}

/** One exercise: the sets already logged as a table, then the Add set control. */
function SlotSection({
  slot,
  last,
  bests,
  exercise,
  onRemoving,
  openForm,
  onOpenForm,
  savingForms,
  onSavingForms,
  unit,
  workoutId,
}: {
  slot: WorkoutSlot;
  last: LastSession | null;
  /** All-time bests for this lift, for S33. Never includes today's sets. */
  bests: Bests;
  /** The catalog row, for the two things that govern how the form behaves. */
  exercise: Exercise | null;
  /** Hide this slot now; the parent clears it when the action settles. */
  onRemoving: (slotId: string) => void;
  openForm: string | null;
  onOpenForm: Dispatch<SetStateAction<string | null>>;
  /** The forms of changed sets that are being saved. */
  savingForms: string[];
  onSavingForms: Dispatch<SetStateAction<string[]>>;
  unit: DisplayUnit;
  workoutId: string;
}) {
  const addKey = addForm(slot.id);
  const adding = openForm === addKey;
  const setAdding = (open: boolean) => onOpenForm(open ? addKey : adding ? null : openForm);
  const [pending, startTransition] = useTransition();

  /**
   * The set appears the instant you press the button, not when the server
   * answers. Logging a set is the one interaction that happens standing up with
   * a barbell waiting, and a gym is the worst network you will ever use it on;
   * a round trip before anything moves is felt every single time.
   *
   * The optimistic row is discarded automatically when the transition ends and
   * the refreshed server data arrives, so a failed write corrects itself rather
   * than leaving a set that was never saved.
   *
   * `hidden` is the other direction: sets deleted behind an Undo toast, gone
   * from the screen but not yet from the server.
   */
  const [hidden, setHidden] = useState<string[]>([]);
  const [sets, applyOptimistic] = useOptimistic(
    slot.sets.filter((set) => !hidden.includes(set.id)),
    (current: WorkoutSet[], action: { kind: "add"; set: WorkoutSet }) => [...current, action.set],
  );

  const suggestion = suggestFor(sets, last, unit);
  const editing = sets.find((set) => openForm === editForm(slot.id, set.id)) ?? null;
  const setEditing = (set: WorkoutSet | null) =>
    onOpenForm(set ? editForm(slot.id, set.id) : editing ? null : openForm);
  const markOpener = useReturnFocusInline(adding || editing !== null ? openForm : null);
  // Another number gives another form for a new set, which opens with the next set that waits.
  const [round, setRound] = useState(0);
  const nextForm = () => setRound((n) => n + 1);

  // One removal, reached from the X or from a swipe across the name strip.
  const removeLabel = `Remove ${slot.name}?`;
  const removeDescription =
    sets.length === 0
      ? "Nothing has been logged against it yet."
      : `Its ${sets.length} logged ${sets.length === 1 ? "set goes" : "sets go"} with it. This cannot be undone.`;
  function remove() {
    startTransition(async () => {
      onRemoving(slot.id);
      const res = await reach(removeWorkoutExercise(slot.id));
      // On failure the row comes back with the transition, which is the
      // honest outcome: it was not removed.
      if (res.error) toast.error(res.error);
    });
  }

  return (
    <Card className={SURFACE}>
      {/* The gesture is scoped to the name strip, not the whole card. A card
          you are mid-set in is under a thumb constantly, and swiping the sets
          table would put "remove the lift" one stray drag from a rep count. */}
      <SwipeToDelete
        title={removeLabel}
        description={removeDescription}
        confirmLabel="Remove"
        onConfirm={remove}
        disabled={pending}
      >
        <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3">
          <div className="min-w-0">
            {/* The name is the way into this lift's history (S80): "is bench
                moving" is asked while looking at bench, and the answer should not
                be on another tab. A link rather than a button because it is
                navigation, and it survives a long-press to open in a new tab. */}
            <h2 className="wrap-break-word text-sm font-semibold">
              <ScreenLink
                href={`/exercise/${slot.exercise_id}`}
                // Answers over the room around the name, so the header needs no extra height.
                className="relative inline-block min-w-12 underline-offset-4 after:absolute after:-inset-y-4 after:inset-x-0 hover:underline"
              >
                {slot.name}
              </ScreenLink>
            </h2>
            {/* What this lift actually trains, from the log's own classification
                rather than the older single-value column beside it. Two copies of
                one fact drift, and had: the deadlift displayed "Back" while
                counting toward Glutes and Hamstrings. */}
            <p className="text-xs text-muted-foreground">{slot.primary_muscles.join(" · ")}</p>
          </div>
          <ConfirmAction
            title={removeLabel}
            description={removeDescription}
            confirmLabel="Remove"
            onConfirm={remove}
            trigger={
              <Button
                size="icon-xl"
                variant="ghost"
                tone="destructive"
                aria-label={`Remove ${slot.name}`}
                disabled={pending}
              >
                <X className="size-4" />
              </Button>
            }
          />
        </div>
      </SwipeToDelete>

      {/* Rows of the same four measurements, which is what a table is for --
          and it keeps the columns aligned down the session the way the food
          list keeps calories aligned. */}
      {sets.length > 0 && (
        // Fixed layout, so every card's columns line up down the session. With large text a card is
        // too narrow for fixed columns, so each one gets the room its content needs.
        <div className="@container/sets">
        <Table className="@xs/sets:table-fixed @max-xs/sets:[&_:is(td,th)]:px-1 @max-xs/sets:[&_:is(td,th):nth-child(5)]:px-0 @max-xs/sets:[&_:is(td,th)]:whitespace-normal">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12 pl-5">#</TableHead>
              {/* In a wide card the spare room goes to Edit, so the figures of a set stay together. */}
              <TableHead className="@sm/sets:w-36">{exercise?.load_is_per_side ? "Load / side" : "Load"}</TableHead>
              <TableHead className="w-16">Reps</TableHead>
              <TableHead className="w-14">
                <abbr title="Reps in reserve" className="no-underline">RIR</abbr>
              </TableHead>
              <TableHead className="w-16 pr-3 @sm/sets:w-auto">
                <span className="sr-only">Edit</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sets.map((set) => (
              <Fragment key={set.id}>
              <TableRow data-state={editing?.id === set.id ? "selected" : undefined}>
                <TableCell className="pl-5 tabular-nums text-muted-foreground">
                  {set.set_index + 1}
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap items-center gap-1">
                    <span className="tabular-nums">
                      {set.load_lb === 0 ? "BW" : loadText(set.load_lb, unit)}
                    </span>
                    {/* A warm-up counts for nothing in volume (S32) but stays in
                        history, so the row has to say which it is -- the light
                        load that would otherwise hint at it is exactly what a
                        warm-up shares with a bad day. */}
                    {set.set_type === "warmup" && (
                      <Badge variant="secondary" className="px-2 text-xs @max-xs/sets:h-auto @max-xs/sets:rounded-none @max-xs/sets:bg-transparent @max-xs/sets:px-0 @max-xs/sets:whitespace-normal">
                        Warm-up
                      </Badge>
                    )}
                  </span>
                </TableCell>
                <TableCell className="tabular-nums">{set.reps ?? "—"}</TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {set.rir ?? "—"}
                </TableCell>
                <TableCell className="pr-3 text-right">
                  {/* 44px, not the 28px an icon-sm gives: this is the app's own
                      floor, stated in bottom-nav.tsx, and it sits on every set. */}
                  <Button
                    id={editForm(slot.id, set.id)}
                    size="icon-xl"
                    variant="ghost"
                    className="size-[min(--spacing(11),16cqw)] text-muted-foreground"
                    aria-label={`Edit set ${set.set_index + 1}`}
                    disabled={set.id.startsWith("pending-")}
                    onClick={(e) => {
                      markOpener(e);
                      setEditing(set);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                </TableCell>
              </TableRow>
              {editing?.id === set.id && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="whitespace-normal px-5 pb-3 pt-2">
                    <SetForm
                      unit={unit}
                      key={editing.id}
                      place={{ workoutId, form: editForm(slot.id, editing.id), base: editBase(editing) }}
                      title={`Set ${editing.set_index + 1}`}
                      suggestion={null}
                      initial={{ reps: editing.reps, load_lb: editing.load_lb, set_type: editing.set_type }}
                      initialRir={editing.rir}
                      exercise={exercise}
                      confirmLabel="Save"
                      onCancel={() => setEditing(null)}
                      saving={savingForms.includes(editForm(slot.id, editing.id))}
                      onSubmit={(draft, rir, place) => {
                        onSavingForms((forms) => [...forms, place.form]);
                        startTransition(async () => {
                          const res = await reach(updateSet(editing.id, {
                            ...draft,
                            rir,
                            skipped: editing.skipped,
                          }));
                          onSavingForms((forms) => forms.filter((form) => form !== place.form));
                          if (res.error) {
                            toast.error(res.error);
                            return;
                          }
                          dropDraft(place);
                          // Another form may have been opened while this one was saving.
                          onOpenForm((open) => (open === place.form ? null : open));
                        });
                      }}
                      onDelete={() => {
                        const id = editing.id;
                        setEditing(null);
                        deleteWithUndo({
                          message: `Deleted set ${editing.set_index + 1}`,
                          hide: () => setHidden((prev) => [...prev, id]),
                          restore: () => setHidden((prev) => prev.filter((h) => h !== id)),
                          commit: () => reach(deleteSet(id)),
                        });
                      }}
                    />
                  </TableCell>
                </TableRow>
              )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
        </div>
      )}


      {/* Button first, form second (S46). Collapsible carries the aria-expanded
          wiring and the height animation; the trigger hides while open because
          the form has its own confirm and cancel. */}
      <Collapsible
        open={adding}
        onOpenChange={setAdding}
      >
        <div className={adding ? "hidden" : "px-5 pb-4 pt-2"}>
          <CollapsibleTrigger asChild>
            <Button id={addKey} variant="outline" className="h-11 w-full" onClick={markOpener}>
              <Plus className="size-4" /> Add set
            </Button>
          </CollapsibleTrigger>
        </div>

        <CollapsibleContent>
          <div className="px-5 pb-4 pt-1">
            <SetForm
              unit={unit}
              // Not the set count, which changes when an earlier set fails
              // while the next one is being typed here.
              key={round}
              place={{ workoutId, form: addKey }}
              title={`Set ${sets.length + 1}`}
              suggestion={suggestion}
              initial={suggestion?.draft ?? { reps: null, load_lb: 0, set_type: "straight" }}
              initialRir={null}
              exercise={exercise}
              confirmLabel="Add set"
              onCancel={() => setAdding(false)}
              onSubmit={(draft, rir, place) => {
                // Collapse back to the button before the write, not after it.
                // Left open, it would jump straight to the NEXT set's form
                // instead of coming to rest, which is the half-filled form the
                // design note above rules out.
                setAdding(false);
                nextForm();
                const again = draftSent(place, { ...draft, rir, after: slot.sets.length });
                startTransition(async () => {
                  const setIndex = sets.length;
                  applyOptimistic({
                    kind: "add",
                    set: {
                      // A temporary id: this row exists only until the server
                      // answers and the refreshed data replaces it.
                      id: `pending-${setIndex}`,
                      workout_exercise_id: slot.id,
                      set_index: setIndex,
                      ...draft,
                      rir,
                      skipped: false,
                    },
                  });
                  const res = await reach(logSet(slot.id, {
                    set_index: setIndex,
                    ...draft,
                    rir,
                    skipped: false,
                  }, again));
                  if (res.error) {
                    toast.error(res.error);
                    draftFailed(place);
                    // The next set may be half typed in this form, and must not be swapped under the thumb.
                    if (!othersWait(place)) nextForm();
                    setAdding(true);
                    return;
                  }
                  dropDraft(place);
                  if (res.already) toast.success("That set was already saved");
                  // An earlier set that failed while this one was being typed gets its turn now.
                  if (othersWait(place)) onOpenForm((open) => open ?? addKey);

                  // S33. Said at the moment it happens, not buried in a stats
                  // tab -- a best you find out about a week later is a fact,
                  // and a best you are told about mid-session is a reason to
                  // keep showing up. Compared against sets ALREADY LOGGED TODAY
                  // as well, or a second PR in the same session would go unsaid.
                  const beforeToday = sets.reduce(foldBest, bests);
                  const pr = prFor(
                    { ...draft, rir, skipped: false, id: "", workout_exercise_id: slot.id, set_index: setIndex },
                    beforeToday,
                  );
                  if (pr) toast.success(prMessage(pr, slot.name));
                });
              }}
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

/**
 * Load, then reps, then RIR (S43) -- the order the information arrives in: you
 * choose the weight, find out what you got, and only then judge what was left.
 *
 * A suggested value is a REAL value shown muted, not a placeholder. Submitting
 * without touching anything logs the suggestion, which is the point of opening
 * with one; the text goes solid as soon as you edit that field, so the screen
 * distinguishes "offered" from "yours" without a word of explanation.
 */
function SetForm({
  title,
  suggestion,
  initial,
  initialRir,
  exercise,
  confirmLabel,
  saving = false,
  onSubmit,
  onCancel,
  onDelete,
  unit,
  place: formPlace,
}: {
  unit: DisplayUnit;
  /** Where what is typed here is kept, so that a reload or a closed tab does not lose it. */
  place: FormPlace;
  title: string;
  suggestion: { from: string; detail: string } | null;
  initial: SetDraft;
  initialRir: number | null;
  exercise: Exercise | null;
  confirmLabel: string;
  saving?: boolean;
  onSubmit: (draft: SetDraft, rir: number | null, place: DraftPlace) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  // Typed in the reader's unit and stored in pounds. Untouched, the stored
  // pounds go back exactly, so editing reps never nudges a kg-shown load.
  const shownLoad = initial.load_lb === 0 ? "" : trim(toDisplay(initial.load_lb, unit));
  // Safe to read while rendering: a form is only ever opened in the browser.
  const [{ kept, place: opened }] = useState(() => openDraft(formPlace, unit));
  // The base of a set that is edited can still change while its form is open.
  const place: DraftPlace = formPlace.base === undefined ? opened : { ...formPlace, base: formPlace.base };
  const [load, setLoad] = useState(kept?.load ?? shownLoad);
  const [reps, setReps] = useState(kept?.reps ?? (initial.reps === null ? "" : String(initial.reps)));
  const [rir, setRir] = useState(kept?.rir ?? (initialRir === null ? "" : String(initialRir)));
  const [warmup, setWarmup] = useState(kept?.warmup ?? initial.set_type === "warmup");
  const [touched, setTouched] = useState<Record<string, boolean>>(kept?.touched ?? {});
  const typed: TypedSet = { load, reps, rir, warmup, touched };

  // History streams in after the page, so the suggestion can arrive while the
  // form is already open. Refill from it, but never over anything typed.
  const [seen, setSeen] = useState(shownLoad + "|" + initial.reps);
  if (seen !== shownLoad + "|" + initial.reps) {
    setSeen(shownLoad + "|" + initial.reps);
    if (Object.keys(touched).length === 0) {
      setLoad(shownLoad);
      setReps(initial.reps === null ? "" : String(initial.reps));
    }
  }

  /** Muted while it is still the suggestion; solid once it is yours. */
  const tone = (key: string, value: string) =>
    suggestion && !touched[key] && value !== "" ? " text-muted-foreground" : "";

  const edit = (key: "load" | "reps" | "rir", apply: (v: string) => void) => (v: string) => {
    const nowTouched = { ...touched, [key]: true };
    setTouched(nowTouched);
    apply(v);
    keepDraft(place, { ...typed, [key]: v, touched: nowTouched }, unit);
  };

  /**
   * A suggestion is a real value sitting in the field, so the caret lands after
   * it and the first digit typed APPENDS -- tapping 8 on a suggested 135 logs
   * 1358. Selecting it on focus makes the first keystroke replace it, which is
   * what "muted until you touch it" already promises visually.
   *
   * Only while it is still the suggestion. Once the value is yours, focusing is
   * how you go back to amend a typo, and wiping it would be its own bug.
   */
  const selectSuggested = (key: string) => (e: React.FocusEvent<HTMLInputElement>) => {
    if (suggestion && !touched[key]) e.currentTarget.select();
  };

  // S47. A blank load means BODYWEIGHT, which is true of a pull-up and absurd of
  // a bench press -- so it is only accepted where the exercise says it can be.
  // Everywhere else the load has to be typed, rather than silently logging a
  // barbell lift as though it were lifted with nothing on it.
  const bodyweight = allowsBodyweight(exercise);
  const entry = {
    reps: reps.trim() === "" ? null : Number(reps),
    // Blank is bodyweight -- a real load of zero (S29), not a missing one.
    load_lb: load === shownLoad ? initial.load_lb : load.trim() === "" ? 0 : fromDisplay(Number(load), unit),
    // Null, not zero: blank is "not recorded", zero is "taken to failure",
    // and collapsing them makes every unlogged set read as a max effort (S24).
    rir: rir.trim() === "" ? null : Number(rir),
  };
  const faults = setFaults(entry, unit);
  const ready =
    entry.reps !== null &&
    (bodyweight || load.trim() !== "") &&
    Object.values(faults).every((fault) => fault === null);

  // Not built from the title like the fields' ids: a space would split the reference in two.
  const errorId = useId();
  const loadCheck = useChecked({ value: load, required: bodyweight ? undefined : "Enter the load" });
  const repsCheck = useChecked({ value: reps, required: "Enter the reps" });
  const messages = {
    load: faults.load ?? loadCheck.message,
    reps: faults.reps ?? repsCheck.message,
    rir: faults.rir,
  };

  /** Leaving a field also names the blank ones before it, which were passed by. */
  const left = (key: keyof typeof faults) => () => {
    if (Object.keys(touched).length === 0) return;
    afterPress(() => {
      loadCheck.sent();
      if (key !== "load") repsCheck.sent();
    });
  };
  const askOnEnter = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    loadCheck.sent();
    repsCheck.sent();
  };
  const checks = (key: keyof typeof faults) => ({
    onBlur: left(key),
    onKeyDown: askOnEnter,
    ...refused(`${errorId}-${key}`, messages[key]),
  });

  function submit() {
    // Submitting makes the suggestion yours, so a save that fails must not swap it for another.
    keepDraft(place, { ...typed, touched: { load: true, reps: true, rir: true } }, unit);
    onSubmit(
      { reps: entry.reps, load_lb: entry.load_lb, set_type: warmup ? "warmup" : "straight" },
      entry.rir,
      place,
    );
  }

  function leave(then: () => void) {
    dropDraft(place);
    then();
  }

  return (
    // A form, so the keyboard's Go key logs the set.
    <form
      className="@container/form"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !saving) submit();
      }}
    >
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-xs font-medium">{title}</CardTitle>
        {suggestion && (
          // CardAction, not a sibling span: the header grid grows a second
          // column on its own when this slot is present, so the badge lands
          // right-aligned without a justify-between that the title has to fight.
          <CardAction className="text-xs tabular-nums text-muted-foreground">
            {suggestion.from}: {suggestion.detail}
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-wrap items-end gap-2">
        <Field className="min-w-15 flex-1 gap-1">
          <FieldLabel
            htmlFor={`load_${title}`}
            className="text-xs font-normal text-muted-foreground"
          >
            {loadLabel(exercise, unit)}
          </FieldLabel>
          <Input
            id={`load_${title}`}
            type="text"
            inputMode="decimal"
            value={load}
            onChange={(e) => {
              loadCheck.typed(e.target.value);
              edit("load", setLoad)(e.target.value);
            }}
            onFocus={selectSuggested("load")}
            autoFocus
            // Not disabled, which would drop the focus of someone who sent the form with Enter.
            readOnly={saving}
            className={`h-12 text-base tabular-nums${tone("load", load)}`}
            // "BW" is an answer, so it is only offered where it is a true one.
            placeholder={bodyweight ? "BW" : "—"}
            {...checks("load")}
          />
        </Field>
        <Field className="min-w-15 flex-1 gap-1">
          <FieldLabel
            htmlFor={`reps_${title}`}
            className="text-xs font-normal text-muted-foreground"
          >
            Reps
          </FieldLabel>
          <Input
            id={`reps_${title}`}
            type="text"
            inputMode="numeric"
            value={reps}
            onChange={(e) => {
              repsCheck.typed(e.target.value);
              edit("reps", setReps)(e.target.value);
            }}
            onFocus={selectSuggested("reps")}
            readOnly={saving}
            className={`h-12 text-base tabular-nums${tone("reps", reps)}`}
            placeholder="—"
            {...checks("reps")}
          />
        </Field>
        <Field className="w-20 shrink-0 gap-1">
          <FieldLabel
            htmlFor={`rir_${title}`}
            className="text-xs font-normal text-muted-foreground"
          >
            Reps left
          </FieldLabel>
          <Input
            id={`rir_${title}`}
            type="text"
            inputMode="numeric"
            value={rir}
            onChange={(e) => edit("rir", setRir)(e.target.value)}
            readOnly={saving}
            className="h-12 text-base tabular-nums"
            placeholder="—"
            {...checks("rir")}
          />
        </Field>
        {/* Below the row, because a sentence does not fit under a field this narrow. */}
        {(["load", "reps", "rir"] as const).map((key) => (
          <FieldError key={key} id={`${errorId}-${key}`} className="basis-full">
            {messages[key]}
          </FieldError>
        ))}
      </CardContent>

      <CardFooter className="flex-wrap gap-2">
        {/* Warm-ups stay in history but out of volume (S32 / decision 5).
            The registry Toggle's own on-state is `bg-muted` -- the same colour
            as its hover -- which at arm's length on a phone is indistinguishable
            from off, and this control silently decides whether a set counts.
            So the pressed state is filled rather than tinted, and the icon
            swaps to a check: colour alone is not a state indicator when the
            screen is at arm's length, tilted, and sweaty. */}
        <Toggle
          pressed={warmup}
          disabled={saving}
          onPressedChange={(on) => {
            setWarmup(on);
            keepDraft(place, { ...typed, warmup: on }, unit);
          }}
          variant="outline"
          aria-label="Log this as a warm-up set"
          className="h-12 gap-1 px-3"
        >
          {warmup ? <Check /> : <Flame />}
          Warm-up
        </Toggle>

        {onDelete && (
          <Button
            type="button"
            size="icon-xl"
            variant="ghost"
            tone="destructive"
            className="ml-auto h-12"
            aria-label="Delete this set"
            disabled={saving}
            onClick={() => leave(onDelete)}
          >
            <Trash2 className="size-4" />
          </Button>
        )}
        {/* Large text leaves no room side by side, so the pair comes apart into two whole buttons.
            Important, because the group squares its corners with a stronger selector. */}
        <ButtonGroup
          className={cn(
            "@max-3xs/form:w-full @max-3xs/form:flex-col @max-3xs/form:gap-2 @max-3xs/form:*:rounded-lg! @max-3xs/form:*:border-l!",
            !onDelete && "ml-auto",
          )}
        >
          <Button type="button" variant="outline" className="h-12" disabled={saving} onClick={() => leave(onCancel)}>
            Cancel
          </Button>
          <Button type="submit" className="h-12" disabled={!ready || saving}>
            {saving ? "Saving" : <><Check className="size-4" /> {confirmLabel}</>}
          </Button>
        </ButtonGroup>
      </CardFooter>
    </Card>
    </form>
  );
}
