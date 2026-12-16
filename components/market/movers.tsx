"use client"

import { useSuspenseQuery } from "@tanstack/react-query"
import Link from "@/components/link"

import {
  CardSkeleton,
  CompanySkeleton,
  TextSkeleton,
} from "@/components/loading"
import { PriceChange } from "@/components/price-change"
import { StockLogo } from "@/components/stock-logo"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { formatPrice, formatQuantity } from "@/lib/format"
import { moversQuery } from "@/lib/market/queries"
import { getStockHref, getTicker } from "@/lib/market/symbol"
import type { Quote } from "@/lib/market/types"

const gridClassName = "grid gap-4 lg:grid-cols-3"

const GAINERS = {
  title: "Top gainers",
  description: "Biggest rises, market cap over ₹5,000 Cr",
}
const LOSERS = {
  title: "Top losers",
  description: "Biggest falls, market cap over ₹5,000 Cr",
}
const MOST_ACTIVE = {
  title: "Most active",
  description: "Most traded, market cap over ₹5,000 Cr",
}

export function Movers() {
  const { data } = useSuspenseQuery(moversQuery)

  return (
    <div className={gridClassName}>
      <MoversCard
        {...GAINERS}
        stocks={data.gainers}
        emptyMessage="No stocks are up right now"
      />
      <MoversCard
        {...LOSERS}
        stocks={data.losers}
        emptyMessage="No stocks are down right now"
      />
      <MoversCard
        {...MOST_ACTIVE}
        stocks={data.mostActive}
        emptyMessage="Nothing has traded yet"
        showVolume
      />
    </div>
  )
}

function MoversCard({
  title,
  description,
  stocks,
  emptyMessage,
  showVolume = false,
}: {
  title: string
  description: string
  stocks: Quote[]
  emptyMessage: string
  showVolume?: boolean
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {stocks.length === 0 ? (
          <p className="text-muted-foreground">{emptyMessage}</p>
        ) : (
          <ItemGroup className="-mx-3 w-auto gap-0">
            {stocks.map((stock) => (
              <div key={stock.symbol} role="listitem">
                <Item
                  size="xs"
                  className="flex-nowrap"
                  render={<Link href={getStockHref(stock.symbol)} />}
                >
                  <ItemMedia>
                    <StockLogo symbol={stock.symbol} />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle>{getTicker(stock.symbol)}</ItemTitle>
                    <ItemDescription className="line-clamp-1">
                      {showVolume
                        ? `${formatQuantity(stock.volume)} shares`
                        : stock.name}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions className="flex-col items-end gap-1">
                    <span className="font-medium tabular-nums">
                      {formatPrice(stock.price)}
                    </span>
                    <PriceChange changePercent={stock.changePercent} />
                  </ItemActions>
                </Item>
              </div>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  )
}

export function MoversSkeleton() {
  return (
    <div className={gridClassName}>
      {[GAINERS, LOSERS, MOST_ACTIVE].map((card) => (
        <CardSkeleton key={card.title} {...card}>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-2.5 py-3.5">
              <CompanySkeleton index={index} />
              <div className="flex flex-col items-end gap-1">
                <TextSkeleton className="w-18" />
                <TextSkeleton className="w-14" />
              </div>
            </div>
          ))}
        </CardSkeleton>
      ))}
    </div>
  )
}
