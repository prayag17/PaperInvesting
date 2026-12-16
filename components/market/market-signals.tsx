import Link from "@/components/link"
import { connection } from "next/server"

import {
  CardSkeleton,
  ParagraphSkeleton,
  TextSkeleton,
} from "@/components/loading"
import { SignalIcon } from "@/components/news/news-flags"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatAge, formatDate, formatTimes } from "@/lib/format"
import { getMarketActivity } from "@/lib/market/activity"
import { getCurrentTime } from "@/lib/market/calendar"
import { getMarketNews } from "@/lib/market/news"
import { getStockNewsHref, getTicker } from "@/lib/market/symbol"
import { explainTrading } from "@/lib/market/trading-notes"
import type { NewsFlag } from "@/lib/market/types"

const SHOWN = 4
const gridClassName = "grid gap-4 lg:grid-cols-3"

const WARNINGS = {
  title: "Warnings in the news",
  description: "Trouble reported in the past week",
}
const PLUSES = {
  title: "Plus points",
  description: "Good news reported in the past week",
}
const UNUSUAL_TITLE = "Unusual trading"

/** The most important news and the oddest trading, with links to the rest. */
export async function MarketSignals() {
  await connection()
  const [{ warnings, pluses }, { day, unusual }] = await Promise.all([
    getMarketNews(),
    getMarketActivity(),
  ])
  const now = getCurrentTime()

  return (
    <div className={gridClassName}>
      <SignalCard
        {...WARNINGS}
        more={{ href: "/news", label: "All news" }}
        emptyMessage="No warnings this week"
      >
        {warnings.slice(0, SHOWN).map((flag) => (
          <FlagRow
            key={`${flag.symbol} ${flag.signal.id}`}
            flag={flag}
            now={now}
          />
        ))}
      </SignalCard>
      <SignalCard
        {...PLUSES}
        more={{ href: "/news", label: "All news" }}
        emptyMessage="No plus points this week"
      >
        {pluses.slice(0, SHOWN).map((flag) => (
          <FlagRow
            key={`${flag.symbol} ${flag.signal.id}`}
            flag={flag}
            now={now}
          />
        ))}
      </SignalCard>
      <SignalCard
        title={UNUSUAL_TITLE}
        description={`Far busier than usual on ${formatDate(day)}`}
        more={{ href: "/activity", label: "All big trades" }}
        emptyMessage="Nothing stood out"
      >
        {unusual.slice(0, SHOWN).map((stock) => (
          <li key={stock.symbol} className="flex flex-col gap-0.5">
            <p>
              <StockLink symbol={stock.symbol} />{" "}
              {formatTimes(stock.timesUsual)} a usual day
            </p>
            <p className="text-muted-foreground">
              {explainTrading(stock).label}
            </p>
          </li>
        ))}
      </SignalCard>
    </div>
  )
}

function SignalCard({
  title,
  description,
  more,
  emptyMessage,
  children,
}: {
  title: string
  description: string
  more: { href: "/news" | "/activity"; label: string }
  emptyMessage: string
  children: React.ReactNode[]
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        {children.length > 0 ? (
          <ul className="flex flex-col gap-4">{children}</ul>
        ) : (
          <p className="text-muted-foreground">{emptyMessage}</p>
        )}
      </CardContent>
      <CardFooter>
        <Link
          href={more.href}
          className="font-medium underline underline-offset-4"
        >
          {more.label}
        </Link>
      </CardFooter>
    </Card>
  )
}

function FlagRow({
  flag: { signal, symbol, items },
  now,
}: {
  flag: NewsFlag
  now: number
}) {
  return (
    <li className="flex gap-2.5">
      <SignalIcon signal={signal} className="mt-0.5 size-4" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p>
          <StockLink symbol={symbol} /> {signal.label}
        </p>
        <p className="line-clamp-2 text-muted-foreground">{items[0].title}</p>
        <p className="text-xs text-muted-foreground">
          {items[0].source}, {formatAge(items[0].publishedAt, now)}
        </p>
      </div>
    </li>
  )
}

function StockLink({ symbol }: { symbol: string }) {
  return (
    <Link
      href={getStockNewsHref(symbol)}
      className="font-semibold underline-offset-4 hover:underline"
    >
      {getTicker(symbol)}
    </Link>
  )
}

export function MarketSignalsSkeleton() {
  return (
    <div className={gridClassName}>
      {[WARNINGS, PLUSES].map((card) => (
        <CardSkeleton
          key={card.title}
          {...card}
          contentClassName="flex flex-col gap-4"
          footer={<TextSkeleton className="w-16" />}
        >
          {Array.from({ length: SHOWN }, (_, index) => (
            <div key={index} className="flex gap-2.5">
              <Skeleton className="mt-0.5 size-4 shrink-0" />
              <div className="flex flex-1 flex-col gap-0.5">
                <TextSkeleton className={index % 2 ? "w-40" : "w-52"} />
                <ParagraphSkeleton lines={2} />
                <span className="text-xs">
                  <TextSkeleton className="w-32" />
                </span>
              </div>
            </div>
          ))}
        </CardSkeleton>
      ))}
      <CardSkeleton
        title={UNUSUAL_TITLE}
        contentClassName="flex flex-col gap-4"
        footer={<TextSkeleton className="w-24" />}
      >
        {Array.from({ length: SHOWN }, (_, index) => (
          <div key={index} className="flex flex-col gap-0.5">
            <TextSkeleton className={index % 2 ? "w-48" : "w-40"} />
            <TextSkeleton className="w-56" />
          </div>
        ))}
      </CardSkeleton>
    </div>
  )
}
