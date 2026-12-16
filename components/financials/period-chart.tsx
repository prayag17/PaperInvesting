"use client"

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { formatMonth } from "@/lib/format"

export interface ChartSeries {
  key: string
  label: string
  color: string
}

/** `null` where the company didn't report a figure. */
export type ChartRow = { key: string } & Record<string, number | null | string>

export interface PeriodChartProps {
  /** For screen readers. */
  label: string
  type: "bars" | "lines"
  rows: ChartRow[]
  series: ChartSeries[]
  selectedKey: string
  onSelect: (key: string) => void
  formatPeriod: (key: string) => string
  formatValue: (value: number) => string
  formatTick: (value: number) => string
}

/** Round numbers that cover every value and zero, about five of them. */
function getTicks(values: number[]) {
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  if (low === high) return [0]

  const roughStep = (high - low) / 4
  const magnitude = 10 ** Math.floor(Math.log10(roughStep))
  const step =
    magnitude *
    [1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= roughStep)!
  const first = Math.floor(low / step)
  const last = Math.ceil(high / step)
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step)
}

/**
 * Figures through time. Clicking a period selects it. Fills its parent, which
 * has to be positioned.
 */
export default function PeriodChart({
  label,
  type,
  rows,
  series,
  selectedKey,
  onSelect,
  formatPeriod,
  formatValue,
  formatTick,
}: PeriodChartProps) {
  const ticks = getTicks(
    rows.flatMap((row) => series.map(({ key }) => Number(row[key] ?? 0)))
  )

  return (
    <ChartContainer
      role="group"
      aria-label={label}
      config={Object.fromEntries(
        series.map(({ key, label, color }) => [key, { label, color }])
      )}
      className="absolute inset-0 aspect-auto [&_.recharts-surface]:cursor-pointer"
    >
      <ComposedChart
        data={rows}
        barGap={2}
        barCategoryGap="24%"
        margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
        onClick={({ activeLabel }) => {
          if (activeLabel !== undefined) onSelect(String(activeLabel))
        }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="key"
          scale="band"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={formatMonth}
        />
        <YAxis
          width="auto"
          ticks={ticks}
          domain={[ticks[0], ticks[ticks.length - 1]]}
          interval={0}
          tickLine={false}
          axisLine={false}
          tickFormatter={formatTick}
        />
        <ReferenceArea
          x1={selectedKey}
          x2={selectedKey}
          fill="var(--muted)"
          fillOpacity={0.7}
          ifOverflow="visible"
        />
        <ReferenceLine y={0} stroke="var(--input)" />
        <ChartTooltip
          itemSorter={() => 0}
          cursor={type === "lines" ? undefined : false}
          content={
            <ChartTooltipContent
              className="min-w-48 text-sm"
              labelFormatter={(_, payload) =>
                formatPeriod(String(payload[0]?.payload?.key))
              }
              formatter={(value, name, item) => (
                <>
                  <span
                    aria-hidden
                    className="h-0.5 w-3 self-center"
                    style={{ background: item.color }}
                  />
                  <span className="text-muted-foreground">
                    {series.find(({ key }) => key === name)?.label}
                  </span>
                  <span className="ml-auto pl-4 font-medium tabular-nums">
                    {formatValue(Number(value))}
                  </span>
                </>
              )}
            />
          }
        />
        <ChartLegend
          verticalAlign="top"
          // Otherwise sorted by name, out of step with the bars.
          itemSorter={null}
          content={<ChartLegendContent className="justify-start pb-4" />}
        />
        {series.map(({ key }) =>
          type === "bars" ? (
            <Bar
              key={key}
              dataKey={key}
              fill={`var(--color-${key})`}
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
              isAnimationActive={false}
            />
          ) : (
            <Line
              key={key}
              dataKey={key}
              type="linear"
              stroke={`var(--color-${key})`}
              strokeWidth={2}
              dot={{
                r: 4,
                fill: `var(--color-${key})`,
                stroke: "var(--card)",
                strokeWidth: 2,
              }}
              activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          )
        )}
      </ComposedChart>
    </ChartContainer>
  )
}
