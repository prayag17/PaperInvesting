"use client"

import { useSuspenseQuery } from "@tanstack/react-query"

import { TextSkeleton } from "@/components/loading"
import { PriceChange } from "@/components/price-change"
import { StockLogo } from "@/components/stock-logo"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPrice, formatTimestamp } from "@/lib/format"
import { quoteQuery } from "@/lib/market/queries"
import { getTicker } from "@/lib/market/symbol"
import { IS_DELAYED, PRICE_DELAY_DAYS } from "@/lib/config"

export function StockHeader({ symbol }: { symbol: string }) {
  const { data: quote } = useSuspenseQuery(quoteQuery(symbol))

  return (
    <div
      data-reveal
      className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4"
    >
      <div className="flex items-center gap-4">
        <StockLogo
          symbol={quote.symbol}
          className="size-16 data-[size=lg]:size-16"
        />
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <Badge>{getTicker(quote.symbol)}</Badge>
            <Badge variant="secondary">{quote.exchange}</Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            {quote.name}
          </h1>
        </div>
      </div>
      <div className="flex flex-col gap-1 sm:items-end">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-3xl font-semibold tabular-nums">
            {formatPrice(quote.price)}
          </span>
          <PriceChange
            change={quote.change}
            changePercent={quote.changePercent}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {IS_DELAYED
            ? `Close of ${formatTimestamp(quote.updatedAt)} · at least ${PRICE_DELAY_DAYS} days old`
            : `${quote.isMarketOpen ? "Market open" : "Market closed"} · ${formatTimestamp(quote.updatedAt)}`}
        </p>
      </div>
    </div>
  )
}

export function StockHeaderSkeleton() {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
      <div className="flex min-w-0 items-center gap-4">
        <Skeleton className="size-16 shrink-0" />
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex gap-3">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-11" />
          </div>
          <span className="text-3xl">
            <TextSkeleton className="w-72" />
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-1 sm:items-end">
        <span className="text-3xl">
          <TextSkeleton className="w-64" />
        </span>
        <span className="text-sm">
          <TextSkeleton className="w-52" />
        </span>
      </div>
    </div>
  )
}
