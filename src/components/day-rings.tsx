"use client";

// Hand-written: the registry's only match is `Chart`, which would mount a recharts chart
// in every day of the month to draw four plain circles.
import * as React from "react";
import type { DayButton } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RING_MIN_FRACTION, ringGeometry } from "@/lib/ring";
import type { DayGoal } from "@/lib/goals";

/**
 * S89 (Apple Fitness comparison pass). The month calendar's strict-mode day
 * mark: calories, protein, carbs and fat as four concentric rings, drawn
 * BELOW the date numeral rather than inside it -- the two used to overlap and
 * fought each other at the mark's original size, which the numeral always
 * lost.
 *
 * Geometry comes from `lib/ring.ts`'s `ringGeometry`, the same function
 * `calorie-ring.tsx` calls with `ringCount = 1` -- this is `ringCount = 4`,
 * not a second implementation.
 */

/**
 * Calories outermost, then protein, carbs, fat -- fixed order every day,
 * restated in the legend and in each day's own label, so position carries the
 * identity as much as colour does. Never re-ordered per day.
 *
 * Colour is a SECOND identity channel, not a verdict: each macro keeps the
 * same chart token whether that day ran over or under it, so a ring never
 * turns into a red/green score the way a bar or an arc elsewhere in the app
 * can (S89's "no scored days" rule -- this is what makes the two rules
 * compatible rather than in tension).
 */
const RING_ORDER = [
  {
    key: "calories",
    label: "Calories",
    place: "outer ring",
    color: "var(--macro-calories)",
    dot: "bg-macro-calories",
    goal: "calorie_goal",
    unit: "cal",
  },
  {
    key: "protein",
    label: "Protein",
    place: "second ring",
    color: "var(--macro-protein)",
    dot: "bg-macro-protein",
    goal: "protein_goal_g",
    unit: "g",
  },
  {
    key: "carbs",
    label: "Carbs",
    place: "third ring",
    color: "var(--macro-carbs)",
    dot: "bg-macro-carbs",
    goal: "carb_goal_g",
    unit: "g",
  },
  {
    key: "fat",
    label: "Fat",
    place: "inner ring",
    color: "var(--macro-fat)",
    dot: "bg-macro-fat",
    goal: "fat_goal_g",
    unit: "g",
  },
] as const;
type RingKey = (typeof RING_ORDER)[number]["key"];

/** How far back a lap sits once a second one is wound over it. */
const DEPTH = "15%";

/** The empty groove, the same on every ring. */
const TRACK = "var(--macro-track)";

/** Every ring of a neighbouring month's day. Without colours it stays behind the month being read; faded, or with
 * its first lap dimmed, it could not be seen. */
const OUTSIDE = { lit: "var(--input)", dimmed: "var(--input)" };

/**
 * FLAT ARCS, NO SWEEP. A gradient that travels around a circumference is what
 * Apple's rings do and what this drew for a while, via a conic gradient masked
 * into a ring -- SVG has no angular gradient, so that was the only way to get
 * one without cutting every arc into a few dozen segments.
 *
 * It is off because there is not enough arc here for depth to read as depth.
 * At 40px across, four rings deep, a 2.5px stroke, the shading landed as noise:
 * a hard seam at twelve o'clock where the sweep wrapped, and a cap that had to
 * be drawn as a separate dot because a mask has no `strokeLinecap`. Apple's
 * grid rings are about twice this across and there are three of them.
 */
function shades(color: string) {
  return {
    lit: color,
    /** The lap underneath, once there is one over it. */
    dimmed: `color-mix(in oklch, ${color}, var(--macro-under) ${DEPTH})`,
  };
}

/**
 * The coil's edge, where a second lap crosses the first. Two flat shades meet
 * cleanly enough at the tail but not under the leading cap, where they are the
 * same colour on both sides of the join.
 */
const OVER_SHADOW = "drop-shadow(0 0 1.5px var(--macro-edge))";

/** The legend below the grid: same order, same tokens, one line per ring. */
export const RING_LEGEND = RING_ORDER;

/** "2,200 cal", or "2,200–2,400 cal" where the goal changed between these days. */
export function goalRange(goals: DayGoal[], { goal, unit }: (typeof RING_ORDER)[number]): string | null {
  if (goals.length === 0) return null;
  const values = goals.map((day) => Math.round(day[goal]));
  const ends = [...new Set([Math.min(...values), Math.max(...values)])];
  return `${ends.map((value) => value.toLocaleString()).join("–")} ${unit}`;
}

/**
 * Shown where the calendar's card has room for five digits a day; from `lg` up two months share it.
 * Larger text leaves none, and a figure cut in half misleads.
 */
export const FIGURES = "hidden max-lg:@min-[17.5rem]:block lg:@min-[37rem]:block";
export const FIGURES_DAY = "h-15 max-lg:@min-[17.5rem]:h-19 lg:@min-[37rem]:h-19";

/**
 * A 40px mark in a 44px-wide, 76px-tall cell -- see `CALENDAR_GRID` in
 * lib/ui.ts for the width. Where the cell gets narrower, the mark follows.
 *
 * The stroke is what four rings have to be paid for out of 20px of radius,
 * and the innermost ring is what a thick one costs: too small a hole is not a
 * ring but a dot with a dimple. 2.5px and a 1px gap leave a 14px hole.
 */
const MARK_SIZE = 40;
const MARK_STROKE = 2.5;
const MARK_GAP = 1;
/** Thinner than the arcs, because its colour alone is too close to some of theirs. */
const MARK_TRACK = 1;

/**
 * What one day needs to draw its rings: the totals it actually logged, and
 * the goal they are read against. `goal: null` means no `day_goals` row --
 * a day this feature has nothing to grade, drawn with no rings at all,
 * never as a day scored at zero.
 */
export type DayRingInfo = {
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  goal: DayGoal | null;
};

/**
 * A value against its goal, as a ratio free to pass 1 -- and pinned to ZERO at
 * a true zero, never to the floor: this is what lets a day with a goal but
 * nothing logged draw four empty tracks rather than four slivers that would
 * misreport a gap as a measurement.
 */
function ratioOf(value: number, goal: number): number {
  if (goal <= 0 || value <= 0) return 0;
  return Math.max(RING_MIN_FRACTION, value / goal);
}

function ratiosOf(info: DayRingInfo | undefined): Record<RingKey, number> | null {
  if (!info?.goal) return null;
  return {
    calories: ratioOf(info.kcal, info.goal.calorie_goal),
    protein: ratioOf(info.protein_g, info.goal.protein_goal_g),
    carbs: ratioOf(info.carb_g, info.goal.carb_goal_g),
    fat: ratioOf(info.fat_g, info.goal.fat_goal_g),
  };
}

/**
 * ": 1,850 of 2,200 cal, 140 of 160 g protein, 210 of 230 g carbs, 60 of 70 g fat", to follow the
 * calendar's own name for the day, which also says when it is today.
 */
function ringsLabel(info: DayRingInfo | undefined): string {
  if (!info) return "";
  const { goal } = info;
  const whole = (n: number) => Math.round(n).toLocaleString();
  if (!goal) return info.kcal > 0 ? `: ${whole(info.kcal)} cal` : "";
  return `: ${[
    `${whole(info.kcal)} of ${whole(goal.calorie_goal)} cal`,
    `${whole(info.protein_g)} of ${whole(goal.protein_goal_g)} g protein`,
    `${whole(info.carb_g)} of ${whole(goal.carb_goal_g)} g carbs`,
    `${whole(info.fat_g)} of ${whole(goal.fat_goal_g)} g fat`,
  ].join(", ")}`;
}

/** One arc, from twelve o'clock clockwise, with a round end at each stop. */
function Arc({
  radius,
  circumference,
  fraction,
  color,
  stroke = MARK_STROKE,
  coiled = false,
}: {
  /** Centre of the stroke, as `ringGeometry` returns it. */
  radius: number;
  circumference: number;
  /** How far round, 0 to 1. */
  fraction: number;
  color: string;
  stroke?: number;
  /** A lap wound over one already full, which needs an edge to sit on. */
  coiled?: boolean;
}) {
  return (
    <circle
      cx={MARK_SIZE / 2}
      cy={MARK_SIZE / 2}
      r={radius}
      fill="none"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeDasharray={circumference}
      strokeDashoffset={circumference * (1 - fraction)}
      stroke={color}
      style={coiled ? { filter: OVER_SHADOW } : undefined}
    />
  );
}

export function DayRingsButton({
  className,
  day,
  modifiers,
  info,
  ...props
}: React.ComponentProps<typeof DayButton> & { info?: DayRingInfo }) {
  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  const ratios = ratiosOf(info);

  return (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      data-day={day.date.toISOString()}
      // NUMERAL ABOVE, RING BELOW, stacked rather than stacked-on: the two
      // shared one centre point at the mark's original size and the numeral
      // always lost that fight. A column has room for both because this
      // page's day cell is no longer square (see month-log.tsx).
      className={cn(
        "flex size-full flex-col items-center justify-center gap-0.5 rounded-(--cell-radius) border-0 font-normal group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-[3px] group-data-[focused=true]/day:ring-ring disabled:opacity-100",
        className,
      )}
      {...props}
      aria-label={`${props["aria-label"]}${ringsLabel(info)}`}
    >
      <span aria-hidden className="text-xs leading-none tabular-nums">
        {day.date.getDate()}
      </span>
      {ratios && (
        <svg
          aria-hidden
          width={MARK_SIZE}
          height={MARK_SIZE}
          viewBox={`0 0 ${MARK_SIZE} ${MARK_SIZE}`}
          // The explicit size class is what opts this out of Button's
          // `[&_svg:not([class*='size-'])]:size-4` rule, which would otherwise
          // shrink the whole mark to 16px whatever the width attribute says.
          // Start every ring at 12 o'clock, matching the calorie ring.
          className="size-[calc(var(--cell-size)_-_--spacing(1))] shrink-0 -rotate-90"
        >
          {RING_ORDER.map(({ key, color }, i) => {
            const { radius, circumference } = ringGeometry(
              MARK_SIZE,
              i,
              RING_ORDER.length,
              MARK_STROKE,
              MARK_GAP,
            );
            const { lit, dimmed } = modifiers.outside ? OUTSIDE : shades(color);
            const ratio = ratios[key];
            // Under the goal the arc is the whole reading. At or past it the
            // ring is full and the reading moves to the lap wound ON TOP of
            // it, so a day that overshot cannot be read as one that landed
            // exactly on target.
            const fill = Math.min(1, ratio);
            const over = Math.min(1, Math.max(0, ratio - 1));
            const arc = { radius, circumference };
            return (
              <React.Fragment key={key}>
                {/* Neutral, and the same groove on all four rings: a tinted
                    one reads as a fifth value on the day rather than as the
                    absence of this one. Position is what says which macro an
                    empty ring belongs to. */}
                <Arc {...arc} fraction={1} color={TRACK} stroke={MARK_TRACK} />
                {fill > 0 && <Arc {...arc} fraction={fill} color={over > 0 ? dimmed : lit} />}
                {over > 0 && <Arc {...arc} fraction={over} color={lit} coiled />}
              </React.Fragment>
            );
          })}
        </svg>
      )}
      {info && (ratios || info.kcal > 0) && (
        <span aria-hidden className={cn(FIGURES, "text-xs leading-none text-muted-foreground tabular-nums")}>
          {Math.round(info.kcal).toLocaleString()}
        </span>
      )}
    </Button>
  );
}
