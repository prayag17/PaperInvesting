import {
  CardSkeleton,
  ChartSkeleton,
  ParagraphSkeleton,
  TextSkeleton,
} from "@/components/loading"
import { Term } from "@/components/term"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatDate, formatPercent, formatRupees } from "@/lib/format"
import { describeBusyness, explainTrading } from "@/lib/market/trading-notes"
import type { StockActivity } from "@/lib/market/types"

import { SessionChart } from "./session-chart"

const TITLE = "Is anything unusual going on?"

/** Whether the latest session stood out, and who seems to be behind it. */
export function TradingSummaryCard({
  activity: { summary, sessions },
}: {
  activity: StockActivity
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{TITLE}</h2>
        </CardTitle>
        <CardDescription>
          {summary
            ? `Trading on the NSE on ${formatDate(summary.day)}, against the month before`
            : "Compares a day's trading with the month before"}
        </CardDescription>
      </CardHeader>
      {summary ? (
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <p className="text-2xl font-semibold tracking-tight">
              {describeBusyness(summary)}
            </p>
            <p className="max-w-prose leading-relaxed text-pretty">
              {explainTrading(summary).meaning}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
            <Figure
              label="Traded that day"
              value={formatRupees(summary.value)}
            />
            <Figure
              label="On a usual day"
              value={formatRupees(summary.usualValue)}
            />
            <Figure
              label={
                <Term id="deliveryShare" value={summary.deliveryShare}>
                  Kept past the day
                </Term>
              }
              value={formatShare(summary.deliveryShare)}
            />
            <Figure
              label="Kept on a usual day"
              value={formatShare(summary.usualDeliveryShare)}
            />
          </dl>
          <SessionChart sessions={sessions} />
        </CardContent>
      ) : (
        <CardContent>
          <p className="max-w-prose leading-relaxed text-muted-foreground">
            There isn&apos;t enough to compare. The stock may be newly listed,
            hardly traded, or not on the NSE, whose daily report this uses.
          </p>
        </CardContent>
      )}
    </Card>
  )
}

function Figure({ label, value }: { label: React.ReactNode; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-t pt-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-base font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function formatShare(share: number | null) {
  return formatPercent(share === null ? null : Math.round(share * 100) / 100)
}

export function TradingSummarySkeleton() {
  return (
    <CardSkeleton
      title={TITLE}
      label="trading activity"
      contentClassName="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-1">
        <span className="text-2xl">
          <TextSkeleton className="w-72" />
        </span>
        <div className="max-w-prose leading-relaxed">
          <ParagraphSkeleton lines={2} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-1 border-t pt-3">
            <TextSkeleton className="w-28" />
            <span className="text-base">
              <TextSkeleton className="w-20" />
            </span>
          </div>
        ))}
      </div>
      <ChartSkeleton bars={21} className="h-64" />
    </CardSkeleton>
  )
}
