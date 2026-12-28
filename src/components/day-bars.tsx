"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, XAxis, YAxis } from "recharts";
import { CHART_CLASS, TAP_ONLY, X_AXIS, Y_AXIS, countDomain, dayTick } from "@/lib/chart";
import type { TrendPoint } from "@/lib/trends";
import { DayTip } from "@/components/day-tip";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";

/** The day in question is a band here, not a point on a line. */
const BAND_CURSOR = { fill: "var(--muted)", fillOpacity: 0.4 };

/** S83/S84's bars, split from trends-screen.tsx so recharts loads after the page. */
export function DayBars({
  points,
  dataKey,
  goalKey,
  config,
  values,
  goalValues,
}: {
  points: TrendPoint[];
  dataKey: "kcal" | "protein_g";
  goalKey: "calorieGoal" | "proteinGoal";
  config: ChartConfig;
  values: (number | null)[];
  goalValues: (number | null)[];
}) {
  return (
    <ChartContainer
      config={config}
      className={`mt-3 ${CHART_CLASS} [&_.recharts-line-curve]:gap-in-bars`}
      {...TAP_ONLY}
    >
      <BarChart data={points} margin={{ left: 0, right: 8, top: 4 }} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="date" {...X_AXIS} tickFormatter={dayTick} />
        <YAxis
          {...Y_AXIS}
          // The goal line is inside the domain on purpose: above the
          // tallest bar it would otherwise be clipped off the top, and an
          // invisible reference is worse than none.
          domain={countDomain(
            [
              ...values.filter((v): v is number => v !== null),
              ...goalValues.filter((v): v is number => v !== null),
            ],
            dataKey === "kcal" ? 500 : 25,
          )}
        />
        <Bar
          dataKey={dataKey}
          fill={`var(--color-${dataKey})`}
          // No animation, per the contract. A bar chart of a fixed 30-day
          // window has nothing to animate between -- unlike the month
          // pager on Train, nothing here swaps underneath it.
          isAnimationActive={false}
        >
          {/* The window ends today, so the last bar is the unfinished day. Hollow, not
              faded, because a faded bar looks lighter in one theme and darker in another. */}
          {points.map((p, i) =>
            i === points.length - 1 ? (
              <Cell key={p.date} fill="none" stroke={`var(--color-${dataKey})`} strokeWidth={1.5} />
            ) : (
              <Cell key={p.date} />
            ),
          )}
        </Bar>
        {/* Neutral and dashed, never red on the wrong side of it (S79
            rule 5 / S70). The line states where the target is; it does
            not grade the bars against it. Drawn after the bars so it
            sits on top of them rather than under. */}
        <Line
          dataKey={goalKey}
          type="stepAfter"
          stroke="var(--muted-foreground)"
          // `gap-in-bars` fills spaces of this length.
          strokeDasharray="4 4"
          strokeWidth={1.5}
          dot={false}
          activeDot={false}
          isAnimationActive={false}
          connectNulls={false}
        />
        <DayTip
          config={config}
          show={(value) => `${Math.round(value).toLocaleString()} ${dataKey === "kcal" ? "cal" : "g"}`}
          missing={{ key: dataKey, text: "Nothing logged" }}
          cursor={BAND_CURSOR}
        />
      </BarChart>
    </ChartContainer>
  );
}
