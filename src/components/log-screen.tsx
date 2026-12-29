"use client";

import { isDay, useUrlParam } from "@/lib/url-state";
import { useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookmarkPlus,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronLeft,
  ChevronRight,
  CookingPot,
  Package,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  LOG_BUFFER_DAYS,
  LOG_WINDOW_DAYS,
  MEALS,
  amountLabel,
  unitLabel,
  newestFirst,
  recentFoods,
  shiftDate,
  todayDate,
  type Food,
  type IntakeEntry,
  type Meal,
} from "@/lib/food";
import {
  deleteEntry,
  loadIntakeWindow,
  moveEntry,
  saveEntryAsFood,
  updateEntryQty,
} from "@/app/actions";
import { arrived } from "@/lib/once";
import { reach } from "@/lib/reach";
import { changeAndHandOn } from "@/lib/return-focus";
import { useStretch } from "@/lib/stretch";
import { dayTitle, shortDate } from "@/lib/training";
import { deleteWithUndo } from "@/lib/undo";
import { ScreenLink } from "@/components/screen-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { refused, useChecked } from "@/components/checked-input";
import { AMOUNT, numberFault, tooMuch } from "@/lib/faults";
import { Card } from "@/components/ui/card";
import { ButtonGroup } from "@/components/ui/button-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { statusOf, toneOf, type Metric, type Paint, type Tone } from "@/lib/tone";
import { AddSheet } from "@/components/add-sheet";
import { FoodSourceBadge } from "@/components/food-source-badge";
import { NotLoaded } from "@/components/not-loaded";
import { OffNotice } from "@/components/off-notice";
import { CalorieRing } from "@/components/calorie-ring";
import { toast } from "sonner";
import { COLUMN, NARROW_FIRST, PAGE_SPLIT_STACKED, SHEET_BUTTON, SHEET_GROUP, SURFACE, SURFACE_PAD } from "@/lib/ui";
import { useSwipe } from "@/lib/swipe";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import type { DayGoal } from "@/lib/goals";

type Entry = IntakeEntry;

const round = (v: number) => Math.round(v);
const withCommas = (v: number) => round(v).toLocaleString();

export function LogScreen({
  loadedFrom,
  loadedTo,
  foods,
  entries: initialEntries,
  dayGoals: initialDayGoals,
  strictMode,
  needsTargets,
}: {
  /** Oldest and newest day the server sent, inclusive. */
  loadedFrom: string;
  loadedTo: string;
  foods: Food[];
  entries: Entry[];
  /**
   * S60. One row per day that has one, for every day in the loaded window.
   * A day with no row here has no goal -- it is not resolved against an
   * earlier or later day's number, only ever its own.
   */
  dayGoals: DayGoal[];
  /** S75/S77. Read live, never dated -- the tone owns no data. */
  strictMode: boolean;
  /** A new account that has not chosen targets yet (0035). */
  needsTargets: boolean;
}) {
  const router = useRouter();
  const [addingTo, setAddingTo] = useState<Meal | null>(null);
  const [detail, setDetail] = useState<Entry | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  // The day is state, not a server round trip: every entry in the window is
  // already here, so an arrow is a filter rather than a fetch. It is mirrored
  // into the address so coming back from another screen lands on it again.
  const today = todayDate();
  const [date, setDate] = useUrlParam("date", today, isDay(today));

  // The window, and everything in it. Grown outwards in place rather than
  // refetched, so a day already held is never asked for twice.
  const [entries, setEntries] = useState(initialEntries);
  useEffect(() => arrived(entries.map((e) => e.id)), [entries]);
  // S60. Grown alongside `entries`, by the same fetch -- a day's goal is read
  // from the same window its food is, never fetched or filtered separately.
  const [dayGoals, setDayGoals] = useState(initialDayGoals);
  const [from, setFrom] = useState(loadedFrom);
  const [to, setTo] = useState(loadedTo);
  const stretch = useStretch();
  const { load, attempt } = stretch;
  const held = date >= from && date <= to;

  /**
   * Extend BEFORE the edge is reached, not when it is hit -- the same contract
   * train-home.tsx keeps, and see the comment there for why.
   *
   * Two directions rather than one, because days page forward as well as back.
   * Forward stops at today: there is nothing after it to hold.
   */
  useEffect(() => {
    const back = date < shiftDate(from, LOG_BUFFER_DAYS);
    const forward = to < today && date > shiftDate(to, -LOG_BUFFER_DAYS);
    if (!back && !forward) return;

    const nextFrom = back ? shiftDate(from, -LOG_WINDOW_DAYS) : from;
    const ahead = shiftDate(to, LOG_WINDOW_DAYS);
    const nextTo = forward ? (ahead > today ? today : ahead) : to;

    // Only the stretch not already held. Asking for the whole new window would
    // re-fetch the days on screen and hand back duplicates of them.
    const fetchFrom = back ? nextFrom : shiftDate(to, 1);
    const fetchTo = back ? shiftDate(from, -1) : nextTo;

    load(
      () => loadIntakeWindow(fetchFrom, fetchTo),
      (res) => {
        // An entry moved to a day that was not held yet is already here.
        setEntries((prev) => [...prev, ...res.entries.filter((e) => !prev.some((p) => p.id === e.id))]);
        setDayGoals((prev) => [...prev, ...res.dayGoals]);
        setFrom(nextFrom);
        setTo(nextTo);
      },
    );
  }, [date, from, to, today, load, attempt]);

  const dayEntries = useMemo(() => entries.filter((e) => e.log_date === date), [entries, date]);

  const totals = dayEntries.reduce(
    (a, e) => ({
      kcal: a.kcal + e.kcal,
      protein_g: a.protein_g + e.protein_g,
      fat_g: a.fat_g + e.fat_g,
      carb_g: a.carb_g + e.carb_g,
    }),
    { kcal: 0, protein_g: 0, fat_g: 0, carb_g: 0 },
  );

  // S60. This day's own row, never an earlier or later one's. Undefined
  // before the user's first entry or first goals save under this feature --
  // a day genuinely has no goal, the same state a user with none set is
  // already in, so nothing here invents one.
  const goal = useMemo(() => dayGoals.find((g) => g.log_date === date), [dayGoals, date]);
  // 0 rather than a default: every check downstream already treats a goal
  // `<= 0` as "nothing to grade", which is what CalorieRing's `goal: number`
  // prop uses for the same case, so the ring needs no second, nullable shape.
  const calorieGoal = goal?.calorie_goal ?? 0;
  // S75. Calm unless the user turned it on. Never suggested, never prompted.
  const tone: Tone = strictMode ? "strict" : "calm";

  // S71. A day still being lived is not a day you fell short of: at 2pm, under
  // a floor only means dinner has not happened. Yesterday is finished and can
  // be summarised; today cannot.
  const finished = date < today;
  const label = dayTitle(date, today);

  // What the add sheet offers before anything is typed: the foods logged most
  // recently, this meal's first. Breakfast is mostly the same few things.
  const newest = useMemo(() => newestFirst(entries), [entries]);
  const recent = useMemo(() => {
    if (!addingTo) return [];
    const ordered = [...newest.filter((e) => e.meal === addingTo), ...newest.filter((e) => e.meal !== addingTo)];
    return recentFoods(foods, ordered.map((e) => e.food_id));
  }, [addingTo, newest, foods]);

  // Shared by the swipe on a row and the Delete button in the entry detail --
  // one place decides what a removed entry does to the window on screen.
  function removeEntry(entry: Entry) {
    const at = entries.findIndex((e) => e.id === entry.id);
    deleteWithUndo({
      message: `Deleted ${entry.name}`,
      hide: () => setEntries((prev) => prev.filter((e) => e.id !== entry.id)),
      restore: () =>
        setEntries((prev) => [...prev.slice(0, at), entry, ...prev.slice(at)]),
      commit: () => reach(deleteEntry(entry.id)),
    });
  }

  // The same step the two arrows in the header take, on the whole page: a day
  // is what this screen is, so paging it should not mean finding a 44px target
  // at the top of it. Forward stops at today, exactly as the arrow does.
  const swipe = useSwipe({
    onLeft: () => date < today && setDate(shiftDate(date, 1)),
    onRight: () => setDate(shiftDate(date, -1)),
  });

  return (
    <>
      <main className={cn(PAGE_SPLIT_STACKED, NARROW_FIRST, "touch-pan-y")} {...swipe}>
        {/* The padding keeps the two arrows over the day's column instead of a screen apart. */}
        <header className="@container flex flex-wrap items-center gap-1 py-1 lg:pr-[max(100%-22rem,55%)]">
          {/* One flex item, so that large text never leaves the arrow on a row without its day. */}
          <div className="flex min-w-0 grow items-center gap-1">
            <Button
              size="icon-xl"
              variant="ghost"
              aria-label="Previous day"
              onClick={() => setDate(shiftDate(date, -1))}
            >
              <ChevronLeft className="size-5" />
            </Button>

            {/* S103. The one way into the month view: the date itself, with a
                calendar beside it to say a tap opens one. */}
            <h1 ref={title} className="min-w-0 grow">
              <Button
                variant="ghost"
                asChild
                className={cn(
                  "h-auto min-h-11 w-full justify-center gap-1 px-1 text-base font-semibold tracking-[-0.01em] whitespace-normal",
                  // As wide as the icon, to centre the word itself. Other days have a button beside them
                  // and large text has no room, so neither gets it.
                  date === today && "before:hidden before:w-4 before:content-[''] @[13rem]:before:block",
                )}
              >
                <ScreenLink href="/log/month" prefetch>
                  {label}
                  <CalendarDays className="size-4 text-muted-foreground" />
                </ScreenLink>
              </Button>
            </h1>
          </div>

          <div className="ml-auto flex items-center gap-0.5">
            {date < today && (
              <Button
                variant="ghost"
                className="h-11 px-2 text-sm"
                onClick={(e) => changeAndHandOn(e.currentTarget, () => setDate(today), title.current)}
              >
                Today
              </Button>
            )}
            <Button
              size="icon-xl"
              variant="ghost"
              aria-label="Next day"
              disabled={date >= today}
              onClick={() => setDate(shiftDate(date, 1))}
            >
              <ChevronRight className="size-5" />
            </Button>
          </div>
        </header>

        <div className={COLUMN}>
        {/* Food-section destinations with no tab of their own (see
            bottom-nav.tsx). Labeled, because three bare icons read as a guess. */}
        <nav aria-label="Food tools" className="flex flex-wrap gap-2">
          {[
            { href: "/foods", label: "My foods", Icon: Package },
            { href: "/recipes", label: "Recipes", Icon: CookingPot },
            { href: "/trends", label: "Trends", Icon: ChartNoAxesColumn },
          ].map(({ href, label: text, Icon }) => (
            <Button key={href} variant="secondary" className="h-11 flex-1 gap-1 px-2 text-sm" asChild>
              <ScreenLink href={href} prefetch>
                <Icon className="size-4" /> {text}
              </ScreenLink>
            </Button>
          ))}
        </nav>

        {needsTargets && (
          <Card className={cn(SURFACE, SURFACE_PAD, "flex-row flex-wrap items-center justify-between gap-3")}>
            <div className="min-w-28 flex-1">
              <p className="text-sm font-medium">Set your targets</p>
              <p className="text-xs text-muted-foreground">Calories and protein, in Profile.</p>
            </div>
            <Button asChild className="h-11 shrink-0">
              <ScreenLink href="/goals">Set targets</ScreenLink>
            </Button>
          </Card>
        )}

        {held && (
        <Card className={cn(SURFACE, SURFACE_PAD)}>
          <CalorieRing consumed={totals.kcal} goal={calorieGoal} finished={finished} tone={tone} />
          {finished && dayEntries.length === 0 && (
            <p className="mt-2 text-center text-sm text-muted-foreground">Nothing logged this day</p>
          )}

          <div className="@container mt-4">
            {/* The container is measured in rem, so large text puts the macros below each other. */}
            <div className="grid gap-2 @3xs:grid-cols-3">
              <MacroMeter
                label="Protein"
                metric="protein"
                value={totals.protein_g}
                goal={goal?.protein_goal_g ?? null}
                finished={finished}
                tone={tone}
              />
              <MacroMeter
                label="Carbs"
                metric="carbs"
                value={totals.carb_g}
                goal={goal?.carb_goal_g ?? null}
                finished={finished}
                tone={tone}
              />
              <MacroMeter
                label="Fat"
                metric="fat"
                value={totals.fat_g}
                goal={goal?.fat_goal_g ?? null}
                finished={finished}
                tone={tone}
              />
            </div>
          </div>
        </Card>
        )}
        </div>

        <div className={COLUMN}>
        {!held && (
          <Card className={SURFACE}>
            <NotLoaded what="this day" stretch={stretch} className="py-8" />
          </Card>
        )}

        {held && MEALS.map((meal) => {
          const items = dayEntries.filter((e) => e.meal === meal);
          const mealKcal = items.reduce((sum, e) => sum + e.kcal, 0);

          return (
            <Card key={meal} className={SURFACE}>
              <div className="flex items-baseline justify-between px-4 pb-2 pt-3">
                <h2 className="text-base font-semibold tracking-[-0.01em]">{meal}</h2>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {items.length > 0 && `${withCommas(mealKcal)} cal`}
                </span>
              </div>

              {items.length > 0 && (
                <ul>
                  {items.map((e) => (
                    <li key={e.id}>
                      {/* The entry detail keeps the Delete button it always
                          had; this is the shortcut past it for the entry you
                          only opened to get rid of. */}
                      <SwipeToDelete onConfirm={() => removeEntry(e)}>
                        <Item
                          asChild
                          size="sm"
                          className="rounded-none px-4 py-2 active:bg-accent"
                        >
                          <button onClick={() => setDetail(e)} className="text-left">
                            <ItemContent className="min-w-0">
                              <ItemTitle className="font-normal">{e.name}</ItemTitle>
                              <ItemDescription className="text-xs">
                                {amountLabel(e.qty, e.unit)}
                                {e.estimate && " · estimate"}
                              </ItemDescription>
                            </ItemContent>
                            <ItemActions className="shrink-0 text-sm tabular-nums text-muted-foreground">
                              {withCommas(e.kcal)} cal
                            </ItemActions>
                          </button>
                        </Item>
                      </SwipeToDelete>
                    </li>
                  ))}
                </ul>
              )}

              {/* Quiet and left-aligned. Four outlined full-width buttons on one
                  screen is four calls to action of equal weight, which leaves the
                  meal headings with no rank of their own -- and an empty day read
                  as a form rather than as a day. */}
              <Button
                variant="ghost"
                size="row"
                className="h-11 text-primary"
                aria-label={`Add food to ${meal}`}
                onClick={() => setAddingTo(meal)}
              >
                <Plus className="size-4" /> Add food
              </Button>
            </Card>
          );
        })}
        </div>
      </main>

      <AddSheet
        meal={addingTo}
        onOpenChange={(open) => !open && setAddingTo(null)}
        foods={foods}
        recent={recent}
        logged={newest}
        date={date}
        dayLabel={date === today ? null : label}
        // The window is what the screen reads now, so a saved entry has to land
        // in it. A revalidate still runs on the server for whoever loads the
        // page next; it can no longer be what puts the food on this one.
        onAdded={(entry) => setEntries((prev) => [...prev, entry])}
      />
      <EntryDetail
        entry={detail}
        food={detail?.food_id ? (foods.find((f) => f.id === detail.food_id) ?? null) : null}
        onClose={() => setDetail(null)}
        onDelete={removeEntry}
        onUpdated={(updated) => {
          setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
          setDetail((d) => (d?.id === updated.id ? updated : d));
        }}
        // S99. The new row has to reach the catalog this screen was rendered
        // with, or the food you just saved is missing from the next search.
        onSavedAsFood={(entryId, foodId) => {
          setEntries((prev) => prev.map((e) => (e.id === entryId ? { ...e, food_id: foodId } : e)));
          router.refresh();
        }}
      />
    </>
  );
}

/**
 * One macro, and in strict mode the goal it is measured against (S72/S74).
 *
 * TAKES THE METRIC, NOT JUST THE GOAL. A goal number cannot say which way is
 * good, and this component used to assume every one of them was a ceiling --
 * so protein went `destructive` at 200 g against a 155 g floor, red at the user
 * for hitting the thing they were aiming at. Direction is declared once in
 * `lib/tone.ts` and asked for here.
 *
 * S79: CALM SHOWS THE NUMBER AND STOPS. No `82 / 155g`, no bar behind it -- a
 * fraction is a score whatever colour it is painted, and three of them under
 * the ring turn a day of eating into three things you are behind on. The goals
 * still exist, still drive the calorie split, and still come back the moment
 * strict is on; the calm screen just does not grade you against them.
 */
/**
 * The hue a macro's figure takes at each status. The number carries it; the
 * fraction beside it is what says how far off the day is.
 */
const PAINT: Record<Paint, string> = {
  none: "",
  good: "text-success",
  warn: "text-warning",
  bad: "text-destructive",
};

function MacroMeter({
  label,
  metric,
  value,
  goal,
  finished,
  tone,
}: {
  label: string;
  metric: Metric;
  value: number;
  goal: number | null;
  /** S71. An unfinished day is never short -- dinner has not happened yet. */
  finished: boolean;
  tone: Tone;
}) {
  // S79. The goal is a strict-mode idea. Resolved HERE rather than at the three
  // call sites so there is one place that can ever decide to grade a macro.
  const against = tone === "strict" ? goal : null;
  // Graded on the rounded figures the tile prints, so 55.4 g against a 55 g
  // share is not painted over a goal the reader can see it is sitting on.
  const status = statusOf(metric, round(value), against === null ? null : round(against), finished);
  const paint = toneOf(metric, status, tone);
  const paintClass = PAINT[paint];
  // Words beside the colour, so the grade never rests on hue alone.
  const word = paint === "none" ? null : status === "over" ? "over" : status === "short" ? "short" : "met";

  return (
    // A TILE, not a line. Label-left value-right across a third of the width
    // puts two 12px words at opposite ends of a cell with nothing between them,
    // and the three of them then read across as one run-on string. Bounds and a
    // stack are what separate them.
    <div className="py-1 text-center">
      <div className="text-xs uppercase tracking-[0.06em] text-muted-foreground">
        {label}
      </div>
      <div className={cn("mt-1 text-xl font-semibold leading-none tabular-nums", paintClass)}>
        {round(value)}
        {against === null ? (
          <span className="text-xs font-normal text-muted-foreground"> g</span>
        ) : (
          <span className="text-xs font-normal text-muted-foreground"> / {round(against)} g</span>
        )}
      </div>
      {word && <div className={cn("mt-1 text-xs", paintClass)}>{word}</div>}
    </div>
  );
}

const FIRST_DAY = "2000-01-01";
const canMoveTo = (date: string) => date >= FIRST_DAY && date <= todayDate();

/** Long enough to go on from the month to the day, short enough to need no button. */
const TYPED_DAY_MS = 1500;

function EntryDetail({
  entry,
  food,
  onClose,
  onDelete,
  onUpdated,
  onSavedAsFood,
}: {
  entry: Entry | null;
  /** The catalog row this entry was logged against, when it still exists. */
  food: Food | null;
  onClose: () => void;
  onDelete: (entry: Entry) => void;
  onUpdated: (entry: Entry) => void;
  onSavedAsFood: (entryId: string, foodId: string) => void;
}) {
  // One transition per action, not one for the sheet: a shared flag makes the
  // Delete button announce "Deleting" while a save is what is actually running.
  const [saving, startSave] = useTransition();
  const pending = saving;
  const canSaveAsFood = !food && entry?.food_id === null;
  // The amount being typed, or null when the sheet is just reading. Keyed by
  // the entry so opening a second one never inherits the first one's edit.
  const [amount, setAmount] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  // The day in the field while the entry stays where it is: still to come, or being typed.
  const [heldDay, setHeldDay] = useState<string | null>(null);
  const dayFault = heldDay !== null && heldDay > todayDate() ? "Pick a day up to today" : null;
  // Typing "15" passes through the 1st, so a typed day only counts after a pause.
  const waitingDay = heldDay !== null && canMoveTo(heldDay) && heldDay !== entry?.log_date ? heldDay : null;
  const keyDown = useRef(false);
  const pressingSave = useRef(false);
  const typed = Number(amount);
  // What the row would become. Scaling the entry rather than re-reading the
  // catalog is what keeps a one-off, an estimate and a corrected food all
  // editable by the same control.
  const factor =
    entry && amount !== null && Number.isFinite(typed) && typed > 0 && entry.qty > 0
      ? typed / entry.qty
      : null;
  const shown = factor ?? 1;
  const scaled = entry && {
    kcal: entry.kcal * shown,
    protein_g: entry.protein_g * shown,
    carb_g: entry.carb_g * shown,
    fat_g: entry.fat_g * shown,
    fiber_g: entry.fiber_g * shown,
    sodium_mg: entry.sodium_mg == null ? null : entry.sodium_mg * shown,
  };
  const fault = numberFault(amount ?? "", AMOUNT) ?? (factor !== null && scaled ? tooMuch(scaled) : null);
  const check = useChecked({ value: amount ?? "", fault, range: AMOUNT, required: "Enter an amount" });
  if (entry && entry.id !== editingId) {
    setEditingId(entry.id);
    setAmount(null);
    check.reset();
  }
  if (!entry && heldDay !== null) setHeldDay(null);

  function save() {
    if (!entry || factor === null || fault || saving) return;
    const day = waitingDay;
    setHeldDay(null);
    startSave(async () => {
      const res = await reach(updateEntryQty(entry.id, typed));
      if (res.error || !res.entry) {
        toast.error(res.error ?? "Could not change that.");
        return;
      }
      onUpdated(res.entry);
      if (day === null || (await sendDay(entry.id, day))) onClose();
    });
  }

  async function sendDay(id: string, date: string) {
    const res = await reach(moveEntry(id, { date }));
    if (res.error || !res.entry) {
      toast.error(res.error ?? "Couldn't move that.");
      return false;
    }
    onUpdated(res.entry);
    toast.success(`Moved to ${shortDate(date)}`);
    return true;
  }

  function moveTo(date: string) {
    if (!entry) return;
    // Nobody has pressed Save yet, so a changed amount is neither sent along nor thrown away.
    const amountWaits = amount !== null && amount !== String(entry.qty);
    setHeldDay(null);
    startSave(async () => {
      if ((await sendDay(entry.id, date)) && !amountWaits) onClose();
    });
  }

  const onPause = useEffectEvent(moveTo);
  useEffect(() => {
    if (waitingDay === null) return;
    const pause = setTimeout(() => onPause(waitingDay), TYPED_DAY_MS);
    return () => clearTimeout(pause);
  }, [waitingDay]);

  return (
    <Drawer
      open={entry !== null}
      onOpenChange={(o) => {
        if (o) return;
        if (waitingDay !== null) moveTo(waitingDay);
        onClose();
      }}
    >
      <DrawerContent
        // Escape takes back a typed day, where every other way of closing sends it.
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          onClose();
        }}
      >
        <DrawerHeader className="sr-only">
          <DrawerTitle>{entry?.name ?? "Entry"}</DrawerTitle>
          <DrawerDescription>Nutrition for this entry.</DrawerDescription>
        </DrawerHeader>

        {entry && (
          // Room above, because a browser brings only the digits of a date field into view, not its edge.
          <div
            className={cn(
              "@container/sheet sheet-scroll min-h-0 flex-1 scroll-pt-4 overflow-y-auto overscroll-contain md:rounded-b-xl",
              canSaveAsFood && "sheet-three-actions",
            )}
          >
            <div className="px-5 pb-4">
              <div className="flex items-center gap-2 @max-[20rem]/sheet:flex-wrap">
                <h2 className="text-base font-semibold leading-tight">{entry.name}</h2>
                {food && <FoodSourceBadge source={food.source} />}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {/* The amount moves into the field while it is being changed,
                    so the old figure is not sitting beside the new one. */}
                {amount === null && `${amountLabel(entry.qty, entry.unit)} · `}
                {entry.meal}
                {entry.estimate && " · estimate"}
              </p>

              {/* S7's other half. What is usually wrong with an entry is the
                  amount, not the food: two cups where one was logged. Changing
                  it scales this entry alone and leaves the catalog untouched. */}
              {amount !== null && (
                <Field className="mt-4">
                  <FieldLabel htmlFor="entry_amount" className="text-xs font-normal text-muted-foreground">
                    Amount in {unitLabel(2, entry.unit)}
                  </FieldLabel>
                  <Input
                    {...check.aria}
                    id="entry_amount"
                    autoFocus
                    type="text"
                    inputMode="decimal"
                    enterKeyHint="done"
                    value={amount}
                    onChange={(e) => {
                      check.typed(e.target.value);
                      setAmount(e.target.value);
                    }}
                    onBlur={check.left}
                    onFocus={(e) => e.currentTarget.select()}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      check.sent();
                      save();
                    }}
                    className="h-11 max-w-28 text-base tabular-nums"
                  />
                  {check.error}
                </Field>
              )}

              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                className="mt-4 w-full flex-wrap"
                value={entry.meal}
                onValueChange={(next) => {
                  if (!next || next === entry.meal) return;
                  startSave(async () => {
                    const res = await reach(moveEntry(entry.id, { meal: next as Meal }));
                    if (res.error || !res.entry) {
                      toast.error(res.error ?? "Couldn't move that.");
                      return;
                    }
                    onUpdated(res.entry);
                    toast.success(`Moved to ${next}`);
                  });
                }}
                aria-label="Meal"
              >
                {MEALS.map((meal) => (
                  <ToggleGroupItem key={meal} value={meal} className="h-11 min-w-fit flex-1 px-1 text-xs">
                    {meal}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>

              <Field className="mt-3">
                <FieldLabel htmlFor="entry_date" className="text-xs font-normal text-muted-foreground">
                  Day
                </FieldLabel>
                <Input
                  id="entry_date"
                  type="date"
                  value={heldDay ?? entry.log_date}
                  min={FIRST_DAY}
                  max={todayDate()}
                  // Not disabled, which would drop the focus of someone still in the sheet.
                  readOnly={pending}
                  onFocus={() => {
                    pressingSave.current = false;
                  }}
                  onKeyDown={(e) => {
                    keyDown.current = true;
                    if (e.key === "Enter" && waitingDay !== null) moveTo(waitingDay);
                  }}
                  onKeyUp={() => {
                    keyDown.current = false;
                  }}
                  onChange={(e) => {
                    const date = e.target.value;
                    // Typing a year fires once per digit, passing through year 0002, and
                    // putting the stored day back on the way would undo each digit.
                    if (keyDown.current || !canMoveTo(date)) setHeldDay(date);
                    else if (date === entry.log_date) setHeldDay(null);
                    else moveTo(date);
                  }}
                  onBlur={() => {
                    // A key let go somewhere else would make the next chosen day look typed.
                    keyDown.current = false;
                    // Moving now would switch Save off under the finger; Save sends the day itself.
                    if (pressingSave.current) return;
                    if (waitingDay !== null) moveTo(waitingDay);
                    else if (!dayFault) setHeldDay(null);
                  }}
                  className="h-11 text-base"
                  {...refused("entry_date_error", dayFault)}
                />
                <FieldError id="entry_date_error">{dayFault}</FieldError>
              </Field>

              {/* S100. The longer sentence the name was titled from, kept out
                  of the list and shown only here, where there is room to read
                  it. Absent for a catalog food and for anything logged before
                  this existed. */}
              {entry.description && (
                <p className="mt-2 text-sm text-muted-foreground">{entry.description}</p>
              )}

              {/* Hand-rolled: see ingredient-sheet.tsx -- Chart is the only
                  registry option and it would pull recharts in to render six
                  numbers. */}
              <dl className="mt-6 grid grid-cols-3 gap-y-5 border-t border-border pt-5 @max-[20rem]/sheet:grid-cols-2 @max-[20rem]/sheet:gap-x-2">
                {scaled && [
                  ["Calories", withCommas(scaled.kcal)],
                  ["Protein", `${round(scaled.protein_g)} g`],
                  ["Carbs", `${round(scaled.carb_g)} g`],
                  ["Fat", `${round(scaled.fat_g)} g`],
                  ["Fibre", `${round(scaled.fiber_g)} g`],
                  ["Sodium", scaled.sodium_mg == null ? "—" : `${withCommas(scaled.sodium_mg)} mg`],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-0.5 text-xl tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>

              {food && <OffNotice foods={[food]} className="mt-4" />}
            </div>

            <div className="sheet-actions border-t border-border bg-popover px-5 pt-3 pb-safe">
              {/* S7 lives here rather than behind an overflow menu: the entry
                  detail IS this screen's overflow, and a drawer already open
                  under a thumb should not need a second menu inside it.
                  Offered only when there is a catalog row to correct. */}
              <ButtonGroup className={SHEET_GROUP}>
                {amount === null ? (
                  <Button
                    variant="outline"
                    className={cn(SHEET_BUTTON, "flex-1 @max-[11rem]/sheet:px-1")}
                    disabled={pending}
                    onClick={() => setAmount(String(entry.qty))}
                  >
                    <Pencil className="size-4" /> Edit amount
                  </Button>
                ) : (
                  <Button
                    className={cn(SHEET_BUTTON, "flex-1")}
                    disabled={pending || factor === null || fault !== null}
                    onPointerDown={() => {
                      pressingSave.current = true;
                    }}
                    onClick={save}
                  >
                    {saving ? "Saving" : "Save"}
                  </Button>
                )}
                {/* S99. The other half of the same slot: an entry with a
                    catalog row behind it can be corrected, and one without can
                    be turned into a row. Only ever one of the two shows, so
                    the group stays at two buttons under a thumb. */}
                {canSaveAsFood && (
                  <Button
                    variant="outline"
                    className={cn(SHEET_BUTTON, "flex-1 @max-[11rem]/sheet:px-1")}
                    disabled={pending}
                    onClick={() =>
                      startSave(async () => {
                        const res = await reach(saveEntryAsFood(entry.id));
                        if (res.error || !res.food) {
                          toast.error(res.error ?? "Could not save that as a food.");
                          return;
                        }
                        toast.success(`Saved ${res.food.name} to your foods`);
                        onSavedAsFood(entry.id, res.food.id);
                        onClose();
                      })
                    }
                  >
                    <BookmarkPlus className="size-4" /> Save as food
                  </Button>
                )}
              </ButtonGroup>
              <Button
                variant="ghost"
                tone="destructive"
                className={cn(SHEET_BUTTON, "mt-3 w-full")}
                disabled={pending}
                // Before the field loses the focus, which would send a typed day and switch this off.
                onPointerDown={() => {
                  if (waitingDay !== null) setHeldDay(null);
                }}
                onClick={() => {
                  onDelete(entry);
                  onClose();
                }}
              >
                <Trash2 className="size-4" /> Delete
              </Button>
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
