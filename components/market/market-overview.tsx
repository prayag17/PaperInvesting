"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import dynamic from "next/dynamic"

import { Loading, TextSkeleton } from "@/components/loading"
import { PriceChange } from "@/components/price-change"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatNumber, formatTimestamp } from "@/lib/format"
import { indicesQuery } from "@/lib/market/queries"
import { IS_DELAYED, PRICE_DELAY_DAYS } from "@/lib/config"

// Decorative, so don't hold up the page for the charting library.
const IndexSparkline = dynamic(() => import("./index-sparkline"), {
  ssr: false,
})

const gridClassName = "grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5"

export function MarketOverview() {
  const { data } = useSuspenseQuery(indicesQuery)

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {IS_DELAYED
          ? `Closing prices of ${formatTimestamp(data.updatedAt)}, at least ${PRICE_DELAY_DAYS} days old, for learning`
          : `Prices last updated ${formatTimestamp(data.updatedAt)}`}
      </p>
      <div className={gridClassName}>
        {data.headline.map((index) => (
          <Card key={index.symbol} size="sm" className="relative">
            {index.trend.length > 1 ? (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2"
              >
                <IndexSparkline values={index.trend} isUp={index.change >= 0} />
              </div>
            ) : null}
            <CardHeader className="relative">
              <CardDescription>{index.name}</CardDescription>
              <CardTitle className="tabular-nums">
                {formatNumber(index.price)}
              </CardTitle>
            </CardHeader>
            <CardContent className="relative">
              <PriceChange
                variant="glass"
                changePercent={index.changePercent}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function MarketOverviewSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="text-sm [--shimmer:var(--background)]">
        <Loading label="prices">
          <TextSkeleton className="w-64" />
        </Loading>
      </div>
      <div className={gridClassName}>
        {Array.from({ length: 5 }, (_, index) => (
          <Card key={index} size="sm">
            <CardContent>
              <Loading label="index" className="flex flex-col gap-1.5">
                <TextSkeleton className="w-20" />
                <span className="text-lg">
                  <TextSkeleton className="w-28" />
                </span>
                <Skeleton className="mt-4 h-7.5 w-20" />
              </Loading>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
