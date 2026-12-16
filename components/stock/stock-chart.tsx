"use client"

import { useQuery } from "@tanstack/react-query"
import { ChartLineIcon, CloudOffIcon } from "lucide-react"
import dynamic from "next/dynamic"
import { useMemo, useState } from "react"

import {
  CardSkeleton,
  ChartSkeleton,
  Loading,
  TextSkeleton,
} from "@/components/loading"
import { RefreshBar } from "@/components/progress-bar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { CHART_RANGES, type ChartRange } from "@/lib/market/history-params"
import { withLivePrice } from "@/lib/market/live-price"
import { historyQuery, quoteQuery } from "@/lib/market/queries"
import { getTicker } from "@/lib/market/symbol"
import { cn } from "@/lib/utils"

import type { ChartType } from "./price-chart"

// Draws on a canvas, so there's nothing to render on the server.
const PriceChart = dynamic(() => import("./price-chart"), {
  ssr: false,
  loading: () => <PriceChartSkeleton />,
})

const CHART_TYPES: Record<ChartType, string> = {
  candles: "Candles",
  line: "Line",
}

const TITLE = "Price chart"

const LIVE_INTERVAL = 60 * 1000

export function StockChart({ symbol }: { symbol: string }) {
  const [range, setRange] = useState<ChartRange>("1D")
  const [type, setType] = useState<ChartType>("candles")

  // Polls every few seconds while the market is open.
  const { data: quote } = useQuery(quoteQuery(symbol))
  const {
    data: history,
    isError,
    isPlaceholderData,
    refetch,
  } = useQuery({
    ...historyQuery(symbol, range),
    // The quote keeps the last candle current. This fills in the ones before.
    refetchInterval: quote?.isMarketOpen ? LIVE_INTERVAL : false,
    // Keep the current range up while the next one loads.
    placeholderData: (previous) =>
      previous?.symbol === symbol ? previous : undefined,
  })
  const data = useMemo(
    () => history && withLivePrice(history, quote),
    [history, quote]
  )

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{TITLE}</CardTitle>
        <CardDescription>
          {CHART_RANGES[range].label}, in Indian Standard Time
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          aria-label="Range"
          size="sm"
          spacing={1}
          className="flex-wrap"
          value={[range]}
          onValueChange={([value]) => {
            // Empty when the active option is pressed again.
            if (value) setRange(value as ChartRange)
          }}
        >
          {Object.entries(CHART_RANGES).map(([value, { label }]) => (
            <ToggleGroupItem key={value} value={value} aria-label={label}>
              {value}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup
          aria-label="Chart type"
          variant="outline"
          size="sm"
          spacing={0}
          value={[type]}
          onValueChange={([value]) => {
            if (value) setType(value as ChartType)
          }}
        >
          {Object.entries(CHART_TYPES).map(([value, label]) => (
            <ToggleGroupItem key={value} value={value}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardContent>
      <CardContent>
        {/* Leaves the bar some room above the legend. */}
        <div className="relative -mt-2.5 pt-2.5">
          <RefreshBar isActive={isPlaceholderData} />
          <div
            aria-busy={isPlaceholderData}
            className={cn(
              "transition-opacity duration-200",
              isPlaceholderData && "opacity-50 delay-150"
            )}
          >
            {data ? (
              data.candles.length > 0 ? (
                <PriceChart
                  history={data}
                  type={type}
                  label={`${getTicker(symbol)} price, ${CHART_RANGES[range].label}`}
                />
              ) : (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <ChartLineIcon />
                    </EmptyMedia>
                    <EmptyTitle>No trades</EmptyTitle>
                    <EmptyDescription>
                      This stock didn&apos;t trade in this period. Try a longer
                      range.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )
            ) : isError ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CloudOffIcon />
                  </EmptyMedia>
                  <EmptyTitle>Couldn&apos;t load the chart</EmptyTitle>
                  <EmptyDescription>
                    The market data provider didn&apos;t respond.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button variant="outline" onClick={() => refetch()}>
                    Try again
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <PriceChartSkeleton />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/** As tall as the chart and its legend. */
function PriceChartSkeleton() {
  return (
    <Loading label="chart">
      <PriceChartShape />
    </Loading>
  )
}

function PriceChartShape() {
  return (
    <div className="flex flex-col gap-3">
      {/* The legend takes up more lines on a phone. */}
      <div className="flex flex-col gap-1">
        <TextSkeleton className="w-96" />
        <TextSkeleton className="w-60 sm:hidden" />
        <TextSkeleton className="w-40 sm:hidden" />
      </div>
      <ChartSkeleton className="h-80 sm:h-112" />
    </div>
  )
}

export function StockChartSkeleton() {
  return (
    <CardSkeleton title={TITLE} contentClassName="flex flex-col gap-5">
      <div className="flex flex-wrap justify-between gap-3">
        <Skeleton className="h-19 w-80 max-w-full sm:h-9 sm:w-92" />
        <Skeleton className="h-9 w-40" />
      </div>
      <PriceChartShape />
    </CardSkeleton>
  )
}
