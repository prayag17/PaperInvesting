"use client"

import { useSuspenseQuery } from "@tanstack/react-query"

import { Loading, TextSkeleton } from "@/components/loading"
import { Term } from "@/components/term"
import { Card, CardContent } from "@/components/ui/card"
import { Progress, ProgressLabel } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPercent, formatPrice } from "@/lib/format"
import type { TermId } from "@/lib/market/glossary"
import { quoteQuery } from "@/lib/market/queries"

const gridClassName = "grid gap-x-12 gap-y-8 md:grid-cols-2"

export function PriceRanges({ symbol }: { symbol: string }) {
  const { data: quote } = useSuspenseQuery(quoteQuery(symbol))

  return (
    <Card size="sm">
      <CardContent className={gridClassName}>
        <PriceRange
          label="Day range"
          term="dayRange"
          low={quote.dayLow}
          high={quote.dayHigh}
          price={quote.price}
        />
        <PriceRange
          label="52-week range"
          term="yearRange"
          low={quote.fiftyTwoWeekLow}
          high={quote.fiftyTwoWeekHigh}
          price={quote.price}
        />
      </CardContent>
    </Card>
  )
}

/** Where the price sits between a low and a high. */
function PriceRange({
  label,
  term,
  low,
  high,
  price,
}: {
  label: string
  term: TermId
  low: number | null
  high: number | null
  price: number
}) {
  if (low === null || high === null || high <= low) return null

  const value = Math.min(Math.max(price, low), high)
  const position = ((value - low) / (high - low)) * 100

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Progress
          value={value}
          min={low}
          max={high}
          getAriaValueText={() =>
            `${formatPrice(price)}, between ${formatPrice(low)} and ${formatPrice(high)}`
          }
          className="**:data-[slot=progress-track]:h-2.5"
        >
          <ProgressLabel>
            <Term id={term}>{label}</Term>
          </ProgressLabel>
          <span className="ml-auto text-muted-foreground tabular-nums">
            {value === high
              ? "At its high"
              : `${formatPercent((high - value) / high)} below high`}
          </span>
        </Progress>
        {/* Marks the price on the track. */}
        <div
          aria-hidden
          className="absolute -bottom-1.25 h-5 w-1 -translate-x-1/2 bg-foreground ring-2 ring-card"
          style={{ left: `${position}%` }}
        />
      </div>
      <div className="flex justify-between text-base font-semibold tabular-nums">
        <span>
          <span className="font-normal text-muted-foreground">Low </span>
          {formatPrice(low)}
        </span>
        <span>
          <span className="font-normal text-muted-foreground">High </span>
          {formatPrice(high)}
        </span>
      </div>
    </div>
  )
}

export function PriceRangesSkeleton() {
  return (
    <Card size="sm">
      <CardContent>
        <Loading label="price ranges" className={gridClassName}>
          {["w-20", "w-28"].map((className) => (
            <div key={className} className="flex flex-col gap-3">
              <div className="flex justify-between">
                <TextSkeleton className={className} />
                <TextSkeleton className="w-28" />
              </div>
              <Skeleton className="h-2.5" />
              <div className="flex justify-between text-base">
                <TextSkeleton className="w-28" />
                <TextSkeleton className="w-28" />
              </div>
            </div>
          ))}
        </Loading>
      </CardContent>
    </Card>
  )
}
