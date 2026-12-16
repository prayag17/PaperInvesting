"use client"

import { useSuspenseQuery } from "@tanstack/react-query"

import { CardSkeleton, TextSkeleton } from "@/components/loading"
import { PriceChange } from "@/components/price-change"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatNumber } from "@/lib/format"
import { indicesQuery } from "@/lib/market/queries"

const TITLE = "Sectors"
const DESCRIPTION = "Nifty sector indices, best first"
const gridClassName =
  "grid gap-x-10 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-6"

export function SectorPerformance() {
  const { data } = useSuspenseQuery(indicesQuery)

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{TITLE}</CardTitle>
        <CardDescription>{DESCRIPTION}</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className={gridClassName}>
          {data.sectors.map((sector) => (
            <div
              key={sector.symbol}
              className="flex items-center justify-between gap-4 border-b py-2.5"
            >
              <dt className="truncate font-medium">{sector.name}</dt>
              <dd className="flex items-center gap-4 tabular-nums">
                <span className="text-muted-foreground">
                  {formatNumber(sector.price)}
                </span>
                <PriceChange
                  changePercent={sector.changePercent}
                  className="w-20 justify-end"
                />
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

export function SectorPerformanceSkeleton() {
  return (
    <CardSkeleton
      title={TITLE}
      description={DESCRIPTION}
      contentClassName={gridClassName}
    >
      {Array.from({ length: 11 }, (_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-4 border-b py-2.5"
        >
          <TextSkeleton className={index % 3 === 0 ? "w-28" : "w-20"} />
          <div className="flex items-center gap-4">
            <TextSkeleton className="w-18" />
            <span className="flex w-20 justify-end">
              <TextSkeleton className="w-14" />
            </span>
          </div>
        </div>
      ))}
    </CardSkeleton>
  )
}
