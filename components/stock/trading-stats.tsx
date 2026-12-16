"use client"

import { useSuspenseQuery } from "@tanstack/react-query"

import { CardSkeleton } from "@/components/loading"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  formatDecimal,
  formatPrice,
  formatQuantity,
  formatRupees,
} from "@/lib/format"
import { quoteQuery } from "@/lib/market/queries"

import { StatList, StatListSkeleton } from "./stat-list"

const TITLE = "Trading"
const DESCRIPTION = "Latest session"

export function TradingStats({ symbol }: { symbol: string }) {
  const { data: quote } = useSuspenseQuery(quoteQuery(symbol))

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{TITLE}</CardTitle>
        <CardDescription>{DESCRIPTION}</CardDescription>
      </CardHeader>
      <CardContent>
        <StatList
          stats={[
            { label: "Open", value: formatPrice(quote.open), term: "open" },
            {
              label: "Previous close",
              value: formatPrice(quote.previousClose),
              term: "previousClose",
            },
            {
              label: "Day high",
              value: formatPrice(quote.dayHigh),
              term: "dayRange",
            },
            {
              label: "Day low",
              value: formatPrice(quote.dayLow),
              term: "dayRange",
            },
            {
              label: "Volume",
              value: formatQuantity(quote.volume),
              term: "volume",
            },
            {
              label: "Average volume (3M)",
              value: formatQuantity(quote.averageVolume),
              term: "averageVolume",
            },
            {
              label: "Market cap",
              value: formatRupees(quote.marketCap),
              term: "marketCap",
            },
            {
              label: "P/E",
              value: formatDecimal(quote.peRatio),
              term: "peRatio",
              raw: quote.peRatio,
            },
          ]}
        />
      </CardContent>
    </Card>
  )
}

export function TradingStatsSkeleton() {
  return (
    <CardSkeleton title={TITLE} description={DESCRIPTION}>
      <StatListSkeleton rows={8} />
    </CardSkeleton>
  )
}
