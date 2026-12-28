"use client";

import { isMonth, useUrlParam } from "@/lib/url-state";
import { useEffect, useMemo, useState, type ComponentProps } from "react";
import type { DayButton } from "react-day-picker";
import { ChevronLeft } from "lucide-react";
import { WINDOW_BUFFER_MONTHS, WINDOW_MONTHS, shiftMonth } from "@/lib/training";
import { loadIntakeDaysWindow, type DayLog } from "@/app/actions";
import { shiftDate } from "@/lib/food";
import { useStretch } from "@/lib/stretch";
import type { DayGoal } from "@/lib/goals";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import {
  DayRingsButton,
  FIGURES,
  FIGURES_DAY,
  RING_LEGEND,
  goalRange,
  type DayRingInfo,
} from "@/components/day-rings";
import { NotLoaded } from "@/components/not-loaded";
import { cn } from "@/lib/utils";
import { CALENDAR_GRID, CALENDAR_PAD, DAY_MARK, PAGE, SURFACE } from "@/lib/ui";
import { useMediaQuery } from "@/lib/media-query";
import { useSwipe } from "@/lib/swipe";
import { useBack } from "@/lib/back";
import { useScreenRouter } from "@/lib/offline";

/**
 * S103. Exactly S57's shape, moved to Food: a filled day is a day with
 * anything logged against it, nothing more -- no fraction, no arc, no score.
 * The calendar wiring (`modifiers`, `fixedWeeks`, month held in client state)
 * is copied from train-home.tsx/progress-home.tsx rather than reinvented, per
 * the standing rule that a third copy of a pattern is what earns a shared
 * shell, not the second.
 *
 * S89, strict mode only: the plain fill above is replaced by `DayRingsButton`
 * via the Calendar's own `components.DayButton` override. Calm never builds
 * the ring lookup at all -- the tone owns no data, so there is nothing for it
 * to have an opinion about here either.
 */
export function MonthLog({
  today,
  loadedFrom,
  days: initialDays,
  dayGoals: initialDayGoals,
  strictMode,
}: {
  today: string;
  /** Oldest month the server sent, as YYYY-MM-01. */
  loadedFrom: string;
  days: DayLog[];
  /** Empty in calm mode -- the page never asks `day_goals` for a mode with no
   * rings to read it. */
  dayGoals: DayGoal[];
  strictMode: boolean;
}) {
  const router = useScreenRouter();

  // The month is state, not a URL parameter and not a server round trip --
  // the same contract train-home.tsx and progress-home.tsx already use, for
  // the same reason: a round trip per calendar arrow is never seamless.
  const [month, setMonth] = useUrlParam("month", today.slice(0, 7), isMonth(today));

  // The window, and everything in it. Grown backwards in place rather than
  // refetched, so a month already held is never asked for twice.
  const [days, setDays] = useState(initialDays);
  const [dayGoals, setDayGoals] = useState(initialDayGoals);
  const [from, setFrom] = useState(loadedFrom);
  // `lg`, where the card has room for a second month.
  const wide = useMediaQuery("(min-width: 64rem)");
  const stretch = useStretch();
  const { load, attempt } = stretch;

  /**
   * Extend BEFORE the edge is reached, not when it is hit -- see
   * train-home.tsx's identical effect for why.
   */
  useEffect(() => {
    if (month > shiftMonth(from, WINDOW_BUFFER_MONTHS)) return;

    // Whole days, unlike the other two calendars: the action refuses a bare month.
    const nextFrom = `${shiftMonth(from, -WINDOW_MONTHS)}-01`;
    load(
      () => loadIntakeDaysWindow(nextFrom, shiftDate(from, -1), strictMode),
      (res) => {
        setDays((prev) => [...prev, ...res.days]);
        setDayGoals((prev) => [...prev, ...res.dayGoals]);
        setFrom(nextFrom);
      },
    );
  }, [month, from, strictMode, load, attempt]);

  // Filled = a row exists with something in it. `item_count` is checked
  // rather than merely the row's presence, so a day whose entries were all
  // deleted reads as unlogged rather than as a stray zero -- the same guard
  // `dailySeries` in lib/trends.ts already applies to the same view.
  const loggedDays = useMemo(
    () => days.filter((d) => d.item_count > 0).map((d) => toDate(d.log_date)),
    [days],
  );

  // S89. One lookup per date, built only in strict mode -- calm has no rings
  // to feed it and no reason to pay for the join.
  const ringInfo = useMemo(() => {
    if (!strictMode) return null;
    const goalByDate = new Map(dayGoals.map((g) => [g.log_date, g]));
    const info = new Map<string, DayRingInfo>();
    for (const d of days) {
      info.set(d.log_date, {
        kcal: d.kcal,
        protein_g: d.protein_g,
        carb_g: d.carb_g,
        fat_g: d.fat_g,
        goal: goalByDate.get(d.log_date) ?? null,
      });
    }
    // A day with a goal but no intake_days row at all -- nothing logged, ever
    // -- still needs its tracks drawn, so every dated goal gets an entry even
    // when `days` has none for it.
    for (const g of dayGoals) {
      if (!info.has(g.log_date)) {
        info.set(g.log_date, { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0, goal: g });
      }
    }
    return info;
  }, [strictMode, days, dayGoals]);

  // The back arrow in the header, as a gesture. This app is installed to the
  // home screen, where there is no browser edge-swipe to fall back on, so a
  // stacked screen that cannot be swiped back cannot be left except by aiming
  // at a 44px target in the corner.
  const goBack = useBack("/log");
  const back = useSwipe({ onRight: goBack });

  // What the calendar's own two nav arrows do, from anywhere on the grid.
  // Nothing is clamped forward: the arrows are not either, and a month past
  // today is an empty grid rather than a wrong one.
  const swipe = useSwipe({
    onLeft: () => setMonth(shiftMonth(month, 1)),
    onRight: () => setMonth(shiftMonth(month, -1)),
  });

  const monthBefore = shiftMonth(month, -1);
  const held = from.slice(0, 7);
  const shownMonths = wide ? [monthBefore, month] : [month];
  const shownGoals = dayGoals.filter((goal) => shownMonths.includes(goal.log_date.slice(0, 7)));

  const calendar = {
    // Always six week rows -- see train-home.tsx's identical comment:
    // without it the grid changes height month to month.
    fixedWeeks: true,
    // Beside each other, the months would show the days around their border twice.
    showOutsideDays: !wide,
    today: toDate(today),
    // Matches the log tab's own day arrows, which stop at today for the
    // same reason: there is nothing to fetch past it.
    disabled: { after: toDate(today) },
    // Calm's own fill modifier. Strict mode passes none at all: the
    // rings replace it entirely, and a leftover `logged` class would
    // paint a solid fill UNDER the rings this mode draws instead.
    modifiers: strictMode ? undefined : { logged: loggedDays },
    modifiersClassNames: {
      // Same solid-fill treatment `trained`/`weighed` already use
      // on the other two tab calendars, so one visual language
      // means "day with something on it" everywhere in the app.
      ...(strictMode ? {} : { logged: DAY_MARK }),
      today: "ring-2 ring-ring ring-inset",
    },
    // Square only in calm mode. A ring mark needs the numeral to sit
    // ABOVE it rather than inside it, which needs real height a square
    // cell does not have -- so strict mode overrides the day slot on
    // THIS calendar alone, leaving the shared square default in
    // ui/calendar.tsx (and the train/progress calendars) untouched.
    classNames: strictMode
      ? {
          day: cn(
            FIGURES_DAY,
            "group/day relative w-(--cell-size) shrink-0 rounded-(--cell-radius) p-0 text-center select-none",
          ),
        }
      : undefined,
    components: strictMode
      ? {
          DayButton: (props: ComponentProps<typeof DayButton>) => (
            <DayRingsButton {...props} info={ringInfo?.get(dateKey(props.day.date))} />
          ),
        }
      : undefined,
    // No day-creation step to await, unlike the train/progress
    // calendars: the log screen already renders any date, logged or
    // not, so tapping is a plain navigation rather than an action.
    onSelect: (day: Date | undefined) => day && router.push(`/log?date=${dateKey(day)}`),
    mode: "single" as const,
    // Half the card per month from `lg` up, less half the gap between them.
    className: cn(CALENDAR_GRID, "lg:[--cell-size:min(--spacing(11),(50cqw_-_--spacing(4))/7)]"),
  };

  return (
    <main className={cn(PAGE, "touch-pan-y")} {...back}>
      <header className="flex items-center gap-1 py-1">
        <Button size="icon-xl" variant="ghost" aria-label="Back to the log" onClick={goBack}>
            <ChevronLeft className="size-5" />
          </Button>
        <span className="text-sm font-medium">Month</span>
      </header>

      {/* The two columns do not wait for the second month, so this one never moves aside for it. */}
      <Card
        className={cn(
          SURFACE,
          CALENDAR_PAD,
          "items-center touch-pan-y lg:grid lg:grid-cols-2 lg:justify-items-center lg:gap-x-8",
        )}
        {...swipe}
      >
        {wide && (
          <Calendar
            {...calendar}
            month={toDate(`${monthBefore}-01`)}
            onMonthChange={(next) => setMonth(shiftMonth(monthKey(next), 1))}
            components={{ ...calendar.components, NextMonthButton: NoArrow }}
          />
        )}
        <Calendar
          {...calendar}
          month={toDate(`${month}-01`)}
          onMonthChange={(next) => setMonth(monthKey(next))}
          components={wide ? { ...calendar.components, PreviousMonthButton: NoArrow } : calendar.components}
          className={cn(calendar.className, "lg:col-start-2")}
        />
        {/* Place, name and colour all say which ring is which, so nobody has to go by colour. The colour
            is never a verdict: it is the same on a day over its goal. */}
        {strictMode && (
          <div className="mt-2 w-full max-w-80 space-y-3 text-xs text-muted-foreground @max-[18.5rem]:px-2 lg:col-span-2">
            <ul className="space-y-1">
              {RING_LEGEND.map((ring) => {
                const goal = goalRange(shownGoals, ring);
                return (
                  <li key={ring.key} className="flex items-baseline gap-2">
                    <span aria-hidden className={cn("size-2 shrink-0 rounded-full", ring.dot)} />
                    <span className="flex flex-1 flex-wrap justify-between gap-x-3">
                      <span>
                        <span className="text-foreground">{ring.label}</span>, {ring.place}
                      </span>{" "}
                      {goal && (
                        <span className="tabular-nums">
                          Goal <span>{goal}</span>
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className={FIGURES}>The number under a day is what you ate, in cal.</p>
          </div>
        )}
      </Card>

      {month < held ? (
        <NotLoaded what="this month" stretch={stretch} />
      ) : (
        wide && monthBefore < held && <NotLoaded what="the month before" stretch={stretch} />
      )}
    </main>
  );
}

/** Keeps the room of the arrow that the other of two months already has. */
function NoArrow() {
  return <span aria-hidden className="size-(--cell-size)" />;
}

/**
 * Dates cross this boundary as YYYY-MM-DD (or YYYY-MM for a month) strings,
 * converted at midday so a timezone offset can never shunt a day either way
 * -- the same convention every other calendar screen in this app follows.
 */
function toDate(key: string): Date {
  return new Date(`${key.length === 7 ? `${key}-01` : key}T12:00:00`);
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
