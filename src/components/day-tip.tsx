"use client";

import type { ComponentProps, ReactNode } from "react";
import { usePlotArea } from "recharts";

import { TOOLTIP } from "@/lib/chart";
import { shortDate } from "@/lib/training";
import { ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

type Words = {
  config: ChartConfig;
  /** A figure with its unit. */
  show: (value: number) => string;
  /** What to say of a series on a day it has no value. Other series are left out then. */
  missing?: { key: string; text: string };
  /** The sign beside a series, where a dot in its colour is not enough. */
  mark?: (key: string) => ReactNode;
};

/** The chart fills in the props of the registry's content. */
function Figures({ config, show, missing, mark, payload, ...rest }: Words & ComponentProps<typeof ChartTooltipContent>) {
  return (
    <ChartTooltipContent
      {...rest}
      className="min-w-0"
      payload={payload?.filter((item) => item.value != null || item.dataKey === missing?.key)}
      labelFormatter={(_, [item]) => shortDate(String(item?.payload?.date))}
      formatter={(value, name) => {
        const key = String(name);
        return (
          <>
            {mark?.(key) ?? (
              <div className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: `var(--color-${key})` }} />
            )}
            <span className="text-muted-foreground">{config[key]?.label ?? key}</span>
            <span className="ml-auto font-mono font-medium tabular-nums text-foreground">
              {value == null ? missing?.text : show(Number(value))}
            </span>
          </>
        );
      }}
    />
  );
}

/**
 * The figures of one day of a chart: the day that was tapped, that the arrow
 * keys are on, or that the mouse is over (S79 rule 3). Goes inside the chart.
 */
export function DayTip({ cursor = TOOLTIP.cursor, ...words }: Words & Pick<ComponentProps<typeof ChartTooltip>, "cursor">) {
  const plot = usePlotArea();
  return (
    <ChartTooltip
      {...TOOLTIP}
      cursor={cursor}
      // Nulls reach `Figures`, which knows the ones that have words.
      filterNull={false}
      // Recharts starts a wide one at the axis, so at large text it would leave the card.
      wrapperStyle={{ maxWidth: plot?.width }}
      content={<Figures {...words} />}
    />
  );
}
