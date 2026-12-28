"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { ScreenLink } from "@/components/screen-link";
import {
  CHART_CLASS,
  MEASURE_TICKS,
  SERIES,
  TOOLTIP,
  X_AXIS,
  Y_AXIS,
  dayStamp,
  dayTick,
  lineWithBreaks,
  measureDomain,
  stampDay,
} from "@/lib/chart";
import { useFinePointer } from "@/lib/pointer";
import { MAX_PINS, MIN_LIFT_SESSIONS, TREND_DAYS, hasRepBand, repsOnly, shortDate, type LiftPoint } from "@/lib/training";
import { cn } from "@/lib/utils";
import { daysBetween, toDisplay, type DisplayUnit } from "@/lib/weight";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

/** One lift's estimated max over time (S80), on the exercise screen. */
const liftConfig = {
  trend: { label: "Best, 6 weeks", color: "var(--primary)" },
  e1rm: { label: "Est. 1RM", color: "var(--muted-foreground)" },
  repBand: { label: "High-rep", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

const TIME_AXIS = {
  ...X_AXIS,
  dataKey: "t",
  type: "number",
  scale: "time",
  domain: ["dataMin", "dataMax"],
  tickFormatter: (t: number) => dayTick(stampDay(t)),
} as const;

function withTrend<P extends LiftPoint>(points: P[]): (P & { trend: number | null })[] {
  return points.map((p, i) => {
    let best: number | null = null;
    for (let j = i; j >= 0 && daysBetween(points[j].date, p.date) <= TREND_DAYS; j -= 1) {
      const v = points[j].e1rm;
      if (v !== null && (best === null || v > best)) best = v;
    }
    return { ...p, trend: best };
  });
}

/** Stored pounds in the reader's unit, to the tenth a plate can be read to. */
function inUnit(points: LiftPoint[], unit: DisplayUnit): LiftPoint[] {
  if (unit === "lb") return points;
  const kg = (v: number | null) => (v === null ? null : Math.round(toDisplay(v, unit) * 10) / 10);
  return points.map((p) => ({ ...p, e1rm: kg(p.e1rm), repBand: kg(p.repBand) }));
}

export function LiftChart({ points: stored, unit }: { points: LiftPoint[]; unit: DisplayUnit }) {
  const byReps = repsOnly(stored);
  const points = withTrend(
    byReps ? stored.map((p) => ({ ...p, e1rm: p.reps, repBand: null })) : inUnit(stored, unit),
  ).map((p) => ({ ...p, t: dayStamp(p.date) }));
  const suffix = byReps ? "reps" : unit;
  const config = byReps ? { ...liftConfig, e1rm: { ...liftConfig.e1rm, label: "Reps" } } : liftConfig;
  const showRepBand = hasRepBand(points);
  const curveOf = (key: "trend" | "repBand") =>
    lineWithBreaks(points.filter((p) => p[key] !== null).map((p) => p.date), TREND_DAYS);
  const hoverable = useFinePointer();
  const domain = measureDomain(
    points.flatMap((p) => [p.e1rm, p.repBand]),
    // Pounds, so a pound of air either side is invisible. Five gives the line
    // somewhere to sit without flattening it.
    5,
  );

  return (
    <ChartContainer config={config} className={`mt-3 ${CHART_CLASS}`}>
      <LineChart data={points} margin={{ left: 0, right: 8, top: 4 }} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis {...TIME_AXIS} />
        {/* Fitted, never zero-based: a lift is a measure, not a count (S79
            rule 1), and a 0-300 axis draws a real 20 lb gain as a flat line. */}
        <YAxis domain={domain} {...Y_AXIS} tickCount={MEASURE_TICKS} />

        <Line
          {...SERIES}
          dataKey="e1rm"
          stroke="none"
          dot={{ r: 2, fill: "var(--color-e1rm)", fillOpacity: 0.75, strokeWidth: 0 }}
          activeDot={false}
        />
        <Line
          {...SERIES}
          // Across the holes: a session with no set in this rep band is not a
          // session where the lift got weaker.
          connectNulls
          dataKey="trend"
          type={curveOf("trend")}
          stroke="var(--color-trend)"
          strokeWidth={2.5}
          dot={false}
        />

        {/* A SECOND SERIES, never merged into the first. S33 keeps the bands
            apart because Brzycki means nothing past ~10 reps: a 140 x 30 squat
            estimates above a genuine 315 single, and one line would rate it
            higher. Drawn only where the exercise actually has high-rep work. */}
        {showRepBand && (
          <Line
            {...SERIES}
            connectNulls
            dataKey="repBand"
            type={curveOf("repBand")}
            stroke="var(--color-repBand)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            dot={{ r: 1.6, fill: "var(--color-repBand)", strokeWidth: 0 }}
          />
        )}

        {/* Rule 3 asks whether the pointer can hover, and this one can. The
            exercise screen lists every session underneath, so on a phone the
            numbers were never behind a gesture. */}
        {hoverable && (
          <ChartTooltip
            {...TOOLTIP}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => shortDate(String(payload[0]?.payload?.date))}
                formatter={(value, name) =>
                  value == null ? null : (
                    <>
                      <div
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: `var(--color-${name})` }}
                      />
                      <span className="text-muted-foreground">
                        {config[name as keyof typeof config]?.label ?? name}
                      </span>
                      <span className="ml-auto font-mono font-medium tabular-nums text-foreground">
                        {Number(value)} {suffix}
                      </span>
                    </>
                  )
                }
              />
            }
          />
        )}
      </LineChart>
    </ChartContainer>
  );
}

export type PinnedLift = { id: string; name: string; points: LiftPoint[] };

/**
 * Estimated max only. The high-rep band is Brzycki past ten reps, which rates a
 * 140 x 30 squat at 720 (S33), and on a chart headed 1RM it reads as one.
 */
function drawable(points: LiftPoint[]): boolean {
  return points.filter((p) => p.e1rm !== null).length >= MIN_LIFT_SESSIONS;
}

/** One per pin, so that the lines can be told apart without seeing their colours. The first is solid. */
const DASHES = [undefined, "8 4", "2 3", "10 3 2 3"] as const;
const LIFT_STROKE = 2.5;
/** Half the mark of a session between two long breaks, which no dot shows here. */
const ALONE = 3;

/**
 * A piece of a lift's own line, as the key beside its name. Hand-rolled: the
 * registry's `ChartLegend` draws a coloured square, which cannot show a dash.
 */
function LineSample({ color, dashes }: { color: string; dashes?: string }) {
  return (
    <svg aria-hidden fill="none" className="h-2.5 w-7 shrink-0">
      <line x1="0" x2="100%" y1="50%" y2="50%" stroke={color} strokeWidth={LIFT_STROKE} strokeDasharray={dashes} />
    </svg>
  );
}

/** Where a line ends, on screen, and how it got there, which only the drawing shows otherwise. */
function LineInWords({ line, unit }: { line: { date: string; trend: number }[]; unit: DisplayUnit }) {
  const first = line[0];
  const last = line[line.length - 1];
  const change = Math.round((last.trend - first.trend) * 10) / 10;
  const since = change === 0 ? "the same as on" : `${change > 0 ? "up" : "down"} ${Math.abs(change)} ${unit} since`;
  return (
    <span className="whitespace-nowrap tabular-nums">
      {last.trend} {unit}
      <span className="sr-only">
        {" "}
        on {shortDate(last.date)}, {since} {shortDate(first.date)}
      </span>
    </span>
  );
}

/**
 * Every pinned lift on one chart, a colour and a dash pattern each (S81).
 *
 * Both follow the pin, not the drawable set, so a lift keeps its line when the
 * one pinned before it gains enough sessions to draw.
 */
export function PinnedLiftsChart({ lifts, unit }: { lifts: PinnedLift[]; unit: DisplayUnit }) {
  const hoverable = useFinePointer();

  const series = lifts.map((lift, i) => ({
    ...lift,
    key: `l${i}`,
    drawn: drawable(lift.points),
    line: withTrend(inUnit(lift.points, unit)).flatMap(({ date, trend }) => (trend === null ? [] : [{ date, trend }])),
    color: `var(--lift-${i % MAX_PINS + 1})`,
    dashes: DASHES[i % MAX_PINS],
  }));
  const drawn = series.filter((s) => s.drawn);

  const config: ChartConfig = Object.fromEntries(
    series.map((s) => [s.key, { label: s.name, color: s.color }]),
  );

  // One row per date any lift was trained. Each lift is null on the others'
  // days, and connectNulls carries its line across them.
  const byDate = new Map<string, Record<string, string | number>>();
  for (const s of drawn) {
    for (const p of s.line) {
      const row = byDate.get(p.date) ?? { date: p.date, t: dayStamp(p.date) };
      row[s.key] = p.trend;
      byDate.set(p.date, row);
    }
  }
  const rows = [...byDate.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const domain = measureDomain(
    rows.flatMap((row) => drawn.map((s) => (typeof row[s.key] === "number" ? Number(row[s.key]) : null))),
    5,
  );

  return (
    <>
      {drawn.length > 0 ? (
        <ChartContainer config={config} className={`mt-3 ${CHART_CLASS}`}>
          <LineChart data={rows} margin={{ left: 0, right: 8, top: 4 }} accessibilityLayer aria-label="Pinned lifts">
            <CartesianGrid vertical={false} />
            <XAxis {...TIME_AXIS} />
            <YAxis domain={domain} {...Y_AXIS} tickCount={MEASURE_TICKS} />

            {drawn.map((s) => (
              <Line
                key={s.key}
                {...SERIES}
                connectNulls
                dataKey={s.key}
                type={lineWithBreaks(s.line.map((p) => p.date), TREND_DAYS, ALONE)}
                stroke={`var(--color-${s.key})`}
                strokeWidth={LIFT_STROKE}
                strokeDasharray={s.dashes}
                dot={false}
              />
            ))}

            {hoverable && (
              <ChartTooltip
                {...TOOLTIP}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => shortDate(String(payload[0]?.payload?.date))}
                    formatter={(value, name, item) =>
                      value == null ? null : (
                        <>
                          <LineSample
                            color={item.color ?? "currentColor"}
                            dashes={series.find((s) => s.key === name)?.dashes}
                          />
                          <span className="text-muted-foreground">
                            {config[String(name)]?.label ?? name}
                          </span>
                          <span className="ml-auto font-mono font-medium tabular-nums text-foreground">
                            {Number(value)} {unit}
                          </span>
                        </>
                      )
                    }
                  />
                }
              />
            )}
          </LineChart>
        </ChartContainer>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          Not enough sessions yet to draw a trend.
        </p>
      )}

      {/* A margin, though the links bring room of their own: large axis labels reach below the chart. */}
      <ul className="mt-2 flex flex-wrap gap-x-4 text-sm">
        {series.map((s) => (
          <li key={s.id} className="flex items-center gap-2">
            {s.drawn ? (
              <LineSample color={s.color} dashes={s.dashes} />
            ) : (
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-muted-foreground" />
            )}
            <div className="flex min-w-0 flex-wrap items-center gap-x-2">
              <ScreenLink
                href={`/exercise/${s.id}`}
                className={cn(
                  "inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline",
                  !s.drawn && "text-muted-foreground",
                )}
              >
                {s.name}
              </ScreenLink>
              {s.drawn ? (
                <LineInWords line={s.line} unit={unit} />
              ) : (
                <span className="text-xs text-muted-foreground">too few sessions</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
