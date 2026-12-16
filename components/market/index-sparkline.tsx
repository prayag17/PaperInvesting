"use client"

import { useId } from "react"
import { Area, AreaChart, YAxis } from "recharts"

import { ChartContainer } from "@/components/ui/chart"

/** Today's course of an index, as a backdrop. Fills its parent. */
export default function IndexSparkline({
  values,
  isUp,
}: {
  values: number[]
  isUp: boolean
}) {
  const gradientId = useId()

  return (
    <ChartContainer
      config={{ value: { color: isUp ? "var(--gain)" : "var(--loss)" } }}
      className="aspect-auto size-full animate-in duration-500 fade-in"
    >
      <AreaChart
        accessibilityLayer={false}
        data={values.map((value) => ({ value }))}
        margin={{ top: 2, right: 0, bottom: 0, left: 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--color-value)"
              stopOpacity={0.35}
            />
            <stop
              offset="100%"
              stopColor="var(--color-value)"
              stopOpacity={0.03}
            />
          </linearGradient>
        </defs>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Area
          dataKey="value"
          type="linear"
          stroke="var(--color-value)"
          strokeOpacity={0.6}
          strokeWidth={1.5}
          fill={`url(#${gradientId})`}
          fillOpacity={1}
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  )
}
