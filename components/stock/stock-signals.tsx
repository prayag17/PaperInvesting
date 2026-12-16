import { ActivityIcon, HandshakeIcon } from "lucide-react"
import Link from "@/components/link"
import { connection } from "next/server"

import { CardSkeleton, TextSkeleton } from "@/components/loading"
import { SignalIcon } from "@/components/news/news-flags"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatAge, formatDate, formatRupees } from "@/lib/format"
import { getStockActivity } from "@/lib/market/activity"
import { getCurrentTime } from "@/lib/market/calendar"
import { getStockNews } from "@/lib/market/news"
import { getStockNewsHref } from "@/lib/market/symbol"
import {
  describeBusyness,
  explainTrading,
  UNUSUAL,
} from "@/lib/market/trading-notes"

const MAX_FLAGS = 4
const MAX_DEALS = 2

const TITLE = "What's new"
const DESCRIPTION = "Warnings, plus points and big trades from the past month"

interface Signal {
  key: string
  icon: React.ReactNode
  title: string
  detail: string
}

/** What's new about a stock, at a glance. The news page has the rest. */
export async function StockSignals({ symbol }: { symbol: string }) {
  await connection()
  const [news, activity] = await Promise.allSettled([
    getStockNews(symbol),
    getStockActivity(symbol),
  ])
  // Either will do on its own.
  if (news.status === "rejected" && activity.status === "rejected") {
    throw news.reason
  }
  const now = getCurrentTime()
  const signals: Signal[] = []

  if (news.status === "fulfilled") {
    const { warnings, pluses } = news.value
    for (const { signal, items } of [
      ...warnings.slice(0, MAX_FLAGS),
      ...pluses.slice(0, MAX_FLAGS),
    ]) {
      signals.push({
        key: signal.id,
        icon: <SignalIcon signal={signal} className="mt-0.5 size-4.5" />,
        title: signal.label,
        detail: `${items[0].title} (${items[0].source}, ${formatAge(items[0].publishedAt, now)})`,
      })
    }
  }
  if (activity.status === "fulfilled") {
    const { summary, deals } = activity.value
    if (summary && summary.timesUsual >= UNUSUAL) {
      signals.push({
        key: "trading",
        icon: <ActivityIcon aria-hidden className="mt-0.5 size-4.5 shrink-0" />,
        title: `Traded ${describeBusyness(summary)} on ${formatDate(summary.day)}`,
        detail: explainTrading(summary).meaning,
      })
    }
    const lasting = deals.filter(({ value }) => value > 0)
    for (const { day, value, buyers, sellers } of lasting.slice(0, MAX_DEALS)) {
      const parties = [
        buyers[0] ? `${buyers[0].name} bought` : null,
        sellers[0] ? `${sellers[0].name} sold` : null,
      ].filter(Boolean)
      signals.push({
        key: `deal ${day}`,
        icon: (
          <HandshakeIcon aria-hidden className="mt-0.5 size-4.5 shrink-0" />
        ),
        title: `Big trade worth ${formatRupees(value)} on ${formatDate(day)}`,
        detail: `${parties.join(", ")}.`,
      })
    }
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{TITLE}</h2>
        </CardTitle>
        <CardDescription>{DESCRIPTION}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {signals.length > 0 ? (
          <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
            {signals.map(({ key, icon, title, detail }) => (
              <li key={key} className="flex gap-3">
                {icon}
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="font-medium text-pretty">{title}</p>
                  <p className="text-pretty break-words text-muted-foreground">
                    {detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">
            Nothing stood out in the news or in trading.
          </p>
        )}
        <Link
          href={getStockNewsHref(symbol)}
          className="w-fit font-medium underline underline-offset-4"
        >
          All news and big trades
        </Link>
      </CardContent>
    </Card>
  )
}

export function StockSignalsSkeleton() {
  return (
    <CardSkeleton
      title={TITLE}
      description={DESCRIPTION}
      contentClassName="flex flex-col gap-5"
    >
      <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
        {["w-32", "w-44"].map((className) => (
          <div key={className} className="flex gap-3">
            <Skeleton className="mt-0.5 size-4.5 shrink-0" />
            <div className="flex flex-1 flex-col gap-0.5">
              <TextSkeleton className={className} />
              <TextSkeleton className="w-11/12" />
            </div>
          </div>
        ))}
      </div>
      <TextSkeleton className="w-40" />
    </CardSkeleton>
  )
}
