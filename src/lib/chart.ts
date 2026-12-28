/**
 * THE CHART CONTRACT (S79). One set of rules every chart in this app obeys, so
 * a reader learns to read them once.
 *
 * Written as a module rather than as a wrapper component on purpose. The two
 * charts that existed before it -- the weight trend and sets-per-muscle -- are a
 * line and a horizontal bar chart with almost nothing structural in common, and
 * a component general enough to render both would take more props than recharts
 * does. What they share is a set of DECISIONS, and decisions are what this file
 * holds: the axis rules, the tick styling, the series defaults, the minimum
 * below which a chart is a sentence instead.
 *
 * The rules, and the reason each exists:
 *
 * 1. AXIS ZERO IS A CLAIM, NOT A DEFAULT. A measure of a body or a lift gets a
 *    FITTED axis (`measureDomain`): a 0-200 lb axis flattens a real cut into a
 *    horizontal line. A count or a total gets a ZERO-BASED one (`countDomain`):
 *    for sets, or calories in a day, zero is a real value that means something,
 *    and hiding it exaggerates every difference above it.
 * 2. GAPS STAY GAPS. `connectNulls: false` everywhere -- see `SERIES`. A line
 *    drawn across a fortnight you did not log is a measurement you did not take.
 *    This binds OBSERVATIONS. A series that is a MODEL of observations has a
 *    value between them by construction, and plotting it there is showing the
 *    model rather than inventing a reading -- the weight trend crosses every
 *    gap. What keeps that honest is that the readings it smooths are drawn on
 *    the same axes and still break, so a stretch of line with no dots beneath
 *    it already says nothing was measured there. One encoding, not two.
 *    A model with a window, such as the best of the last six weeks, has no value
 *    once a gap outlasts the window, so its line breaks there (`lineWithBreaks`).
 * 3. HOVER IS NEVER THE ONLY WAY TO A NUMBER. There is no hover on a phone,
 *    and a touch tooltip needing a long-press is a feature nobody discovers,
 *    so the exact numbers must already be on the screen -- labelled on the
 *    bar -- or one tap or arrow key away, which is `DayTip` on every chart of
 *    days. A mouse opens the same one by hovering. A tooltip that only repeats
 *    figures already printed asks `useFinePointer` (`lib/pointer.ts`) first.
 * 4. THIN DATA IS A SENTENCE. Under a chart's own minimum, render an `Empty`
 *    saying what is missing rather than a two-point line dressed up as a trend.
 *    `enoughToPlot` is the check; the minimum belongs to the story.
 * 5. COLOUR COMES FROM CHART CSS VARIABLES, never hardcoded hex, so both themes
 *    work without a second palette to keep in step. A goal or reference line is
 *    a neutral dashed rule and never `destructive` -- the sodium ceiling (S73)
 *    is the one exception in the app.
 */

/**
 * ~180px inside `max-w-md`. Denser than this is unreadable at arm's length. The
 * axis band has a fixed height, so large tick text may reach past the drawing.
 */
export const CHART_CLASS = "h-45 w-full [&_.recharts-surface]:overflow-visible";

/**
 * Set on the tick rather than by className: recharts renders SVG `<text>`,
 * which a Tailwind font-size class does not reach. In rem, so it follows the
 * reader's text size like the classes do.
 */
export const AXIS_TICK = { fontSize: "0.75rem" } as const;

/** At most four x-ticks on a phone, and no tick furniture. */
export const X_AXIS = {
  tickLine: false,
  axisLine: false,
  tickMargin: 12,
  minTickGap: 48,
  tick: AXIS_TICK,
} as const;

export const Y_AXIS = {
  tickLine: false,
  axisLine: false,
  tickCount: 4,
  width: "auto",
  tick: AXIS_TICK,
} as const;

/**
 * Series defaults. `connectNulls` is rule 2; the rest keep a chart still and
 * quiet -- an animating line redraws under the thumb that is pointing at it,
 * and `activeDot` is a hover affordance this app has no use for (rule 3).
 */
export const SERIES = {
  connectNulls: false,
  isAnimationActive: false,
  dot: false,
  activeDot: false,
} as const;

/**
 * A FITTED axis for a measure of a body or a lift (rule 1).
 *
 * Nulls are dropped rather than treated as zero: a day you did not weigh is not
 * a day you weighed nothing, and one such coercion would drag the floor to zero
 * and flatten the whole series.
 */
export function measureDomain(values: (number | null)[], pad = 1): [number, number] {
  const present = values.filter((v): v is number => v !== null && Number.isFinite(v));
  // A chart with no values at all should be showing an Empty, not an axis; [0,1]
  // is the inert answer for the frame or two before the caller notices.
  if (present.length === 0) return [0, 1];
  const lo = Math.min(...present) - pad;
  const hi = Math.max(...present) + pad;
  // Exactly four round steps, so MEASURE_TICKS lands on 150, 155, 160, 165,
  // 170 rather than wherever the data happens to end.
  for (const step of NICE_STEPS) {
    const start = Math.floor(lo / step) * step;
    if (start + 4 * step >= hi) return [start, start + 4 * step];
  }
  return [Math.floor(lo), Math.ceil(hi)];
}

/** Ticks on a `measureDomain` axis: its four steps and both ends. */
export const MEASURE_TICKS = 5;

const NICE_STEPS = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

/**
 * A ZERO-BASED axis for a count or a total (rule 1), with the top rounded UP to
 * a step so the ruler is stable.
 *
 * The rounding is what stops one extra set rescaling every bar on screen by a
 * hair. `min` keeps an almost-empty chart from drawing a full-width bar for a
 * single set -- without it the axis fits the one value it has, which is the
 * per-view normalisation this rule exists to prevent.
 */
export function countDomain(values: number[], step = 10, min = step): [number, number] {
  const peak = Math.max(0, ...values.filter((v) => Number.isFinite(v)));
  return [0, Math.max(min, Math.ceil(peak / step) * step)];
}

/**
 * Is there enough here to draw (rule 4)?
 *
 * Counts POINTS THAT EXIST, not array length: a series padded to one entry per
 * calendar day is mostly nulls, and its length says nothing about how much was
 * actually measured. Two readings a month apart is two points however many days
 * separate them.
 */
export function enoughToPlot(values: (number | null)[], min: number): boolean {
  return values.filter((v) => v !== null && Number.isFinite(v)).length >= min;
}

/**
 * Tooltip defaults, for the pointers that have one (rule 3).
 *
 * A hairline cursor rather than recharts' default filled band: the band is a
 * grey block dropped over the data at the moment a reader is trying to see it,
 * which on a dark theme reads as a selection they did not make.
 */
export const TOOLTIP = {
  cursor: { stroke: "var(--border)", strokeWidth: 1 },
  isAnimationActive: false,
} as const;

/**
 * For the container of a chart whose figures open on a tap. Recharts also opens
 * them under a finger that is only scrolling past, and then leaves them there.
 */
export const TAP_ONLY = {
  onTouchMoveCapture: (e: { stopPropagation: () => void }) => e.stopPropagation(),
};

/** A date-only string as an axis tick: "Sep 3", or "Sep 2025" outside this year. */
export function dayTick(date: string): string {
  // Midday, so a timezone offset cannot shunt a date-only string a day either way.
  const d = new Date(`${date}T12:00:00`);
  const thisYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-US", thisYear ? { day: "numeric", month: "short" } : { month: "short", year: "numeric" });
}

/** A date-only string as a numeric x value, for an axis spaced by time. */
export function dayStamp(date: string): number {
  return Date.parse(`${date}T12:00:00Z`);
}

/** The date-only string a `dayStamp` came from. */
export function stampDay(stamp: number): string {
  return new Date(stamp).toISOString().slice(0, 10);
}

const DAY_MS = 86_400_000;

/** Whether a line gets from day `n - 1` to day `n`, at most `longest` days later. */
function joined(dates: string[], n: number, longest: number): boolean {
  return n > 0 && n < dates.length && dayStamp(dates[n]) - dayStamp(dates[n - 1]) <= longest * DAY_MS;
}

/** Whether `lineWithBreaks` draws any line at all through these days, oldest first. */
export function joins(dates: string[], longest: number): boolean {
  return dates.some((_, n) => joined(dates, n, longest));
}

type Pen = Record<"moveTo" | "lineTo", (x: number, y: number) => void>;

/**
 * The `type` of a `Line` that breaks where two of its days are more than
 * `longest` days apart. `dates` are the days on which the line has a value.
 *
 * A curve rather than null rows in the data, so that the line stays one path and
 * the pointer never stops at a day nobody recorded. `alone` is half the width of
 * the mark for a day between two breaks, for a chart that draws no dots.
 */
export function lineWithBreaks(dates: string[], longest: number, alone = 0) {
  return (pen: Pen) => {
    let n = 0;
    return {
      areaStart() {},
      areaEnd() {},
      lineStart() {},
      lineEnd() {},
      point(x: number, y: number) {
        if (joined(dates, n, longest)) {
          pen.lineTo(x, y);
        } else if (alone === 0 || joined(dates, n + 1, longest)) {
          pen.moveTo(x, y);
        } else {
          pen.moveTo(x - alone, y);
          pen.lineTo(x + alone, y);
        }
        n += 1;
      },
    };
  };
}
