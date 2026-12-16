"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import {
  createAmountTickFormatter,
  formatDate,
  formatRupees,
} from "@/lib/format"
import type { StockActivity } from "@/lib/market/types"

const SERIES = {
  kept: { label: "Kept past the day", color: "var(--chart-1)" },
  resold: { label: "Sold again the same day", color: "var(--chart-5)" },
}

/** Money traded each day, split by what buyers did with the shares. */
export function SessionChart({
  sessions,
}: {
  sessions: StockActivity["sessions"]
}) {
  const rows = sessions.map(({ day, value, delivered }) => ({
    day,
    kept: delivered ?? 0,
    resold: value - (delivered ?? 0),
  }))
  const formatTick = createAmountTickFormatter(
    Math.max(...sessions.map(({ value }) => value)),
    "INR"
  )

  return (
    <ChartContainer
      role="group"
      aria-label="Money traded each day"
      config={SERIES}
      className="aspect-auto h-64 w-full"
    >
      <BarChart
        data={rows}
        barCategoryGap="24%"
        margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
          tickFormatter={formatDate}
        />
        <YAxis
          width="auto"
          tickLine={false}
          axisLine={false}
          tickFormatter={formatTick}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.7 }}
          content={
            <ChartTooltipContent
              className="min-w-56 text-sm"
              labelFormatter={(_, payload) =>
                formatDate(String(payload[0]?.payload?.day))
              }
              formatter={(value, name, item) => (
                <>
                  <span
                    aria-hidden
                    className="h-0.5 w-3 self-center"
                    style={{ background: item.color }}
                  />
                  <span className="text-muted-foreground">
                    {SERIES[name as keyof typeof SERIES].label}
                  </span>
                  <span className="ml-auto pl-4 font-medium tabular-nums">
                    {formatRupees(Number(value))}
                  </span>
                </>
              )}
            />
          }
        />
        <ChartLegend
          verticalAlign="top"
          itemSorter={null}
          content={<ChartLegendContent className="justify-start pb-4" />}
        />
        <Bar
          dataKey="kept"
          stackId="value"
          fill="var(--color-kept)"
          stroke="var(--card)"
          maxBarSize={24}
          isAnimationActive={false}
        />
        <Bar
          dataKey="resold"
          stackId="value"
          fill="var(--color-resold)"
          stroke="var(--card)"
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  )
}
