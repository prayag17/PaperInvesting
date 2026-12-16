"use client"

import { useSuspenseQuery } from "@tanstack/react-query"

import { CardSkeleton, TextSkeleton } from "@/components/loading"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress, ProgressLabel } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { formatInteger } from "@/lib/format"
import { moversQuery } from "@/lib/market/queries"
import { cn } from "@/lib/utils"

const TITLE = "Breadth"

export function MarketBreadth() {
  const { data } = useSuspenseQuery(moversQuery)
  const { advances, declines, unchanged } = data.breadth
  const total = advances + declines + unchanged

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{TITLE}</CardTitle>
        <CardDescription>
          How {formatInteger(total)} NSE stocks above ₹5,000 Cr are doing
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <BreadthRow
          label="Rising"
          count={advances}
          total={total}
          className="**:data-[slot=progress-indicator]:bg-gain"
        />
        <BreadthRow
          label="Falling"
          count={declines}
          total={total}
          className="**:data-[slot=progress-indicator]:bg-loss"
        />
        <BreadthRow
          label="Unchanged"
          count={unchanged}
          total={total}
          className="**:data-[slot=progress-indicator]:bg-muted-foreground"
        />
      </CardContent>
    </Card>
  )
}

function BreadthRow({
  label,
  count,
  total,
  className,
}: {
  label: string
  count: number
  total: number
  className: string
}) {
  return (
    <Progress
      value={count}
      max={Math.max(total, 1)}
      className={cn("**:data-[slot=progress-track]:h-1", className)}
    >
      <ProgressLabel>{label}</ProgressLabel>
      <span className="ml-auto font-medium tabular-nums">
        {formatInteger(count)}
      </span>
    </Progress>
  )
}

export function MarketBreadthSkeleton() {
  return (
    <CardSkeleton
      title={TITLE}
      label="market breadth"
      contentClassName="flex flex-col gap-6"
    >
      {["w-14", "w-16", "w-22"].map((className) => (
        <div key={className} className="flex flex-col gap-3">
          <div className="flex justify-between">
            <TextSkeleton className={className} />
            <TextSkeleton className="w-8" />
          </div>
          <Skeleton className="h-1" />
        </div>
      ))}
    </CardSkeleton>
  )
}
