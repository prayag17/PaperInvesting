import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { Suspense } from "react"

import { DealList, DealListSkeleton } from "@/components/activity/deal-list"
import {
  TradingSummaryCard,
  TradingSummarySkeleton,
} from "@/components/activity/trading-summary"
import { CardSkeleton, Reveal } from "@/components/loading"
import { NewsFlags, NewsFlagsSkeleton } from "@/components/news/news-flags"
import { StoryList, StoryListSkeleton } from "@/components/news/story-list"
import { SectionBoundary } from "@/components/section-boundary"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatDay } from "@/lib/format"
import { getStockActivity } from "@/lib/market/activity"
import { getCurrentTime } from "@/lib/market/calendar"
import { getQuote } from "@/lib/market/data"
import { getStockNews } from "@/lib/market/news"
import { getTicker, parseSymbol } from "@/lib/market/symbol"
import { IS_PERSONAL_INSTANCE } from "@/lib/config"

const WARNINGS = {
  title: "Warnings",
  description: IS_PERSONAL_INSTANCE
    ? "Events in the past month to look into before buying"
    : "Events in the past month, and what they can mean",
}
const PLUSES = {
  title: "Plus points",
  description: "Events in the past month that could help the business",
}
const DEALS = {
  title: "Big trades",
  description:
    "Investors who bought or sold a large stake, as named by the NSE",
}

export async function generateMetadata({
  params,
}: PageProps<"/stocks/[symbol]/news">): Promise<Metadata> {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return { title: "Stock not found" }

  // The page reports failures, so a plainer title will do here.
  const quote = await getQuote(symbol).catch(() => null)
  const name = quote?.name ?? getTicker(symbol)
  return {
    title: `${name} news and big trades`,
    description: `Warnings and plus points from the latest news about ${name}, unusual trading, and block and bulk deals.`,
  }
}

export default function StockNewsPage({
  params,
}: PageProps<"/stocks/[symbol]/news">) {
  return (
    <div className="flex flex-col gap-4">
      <SectionBoundary title="the news">
        <Suspense fallback={<NewsSkeleton />}>
          <Reveal>
            {params.then(({ symbol }) => (
              <News symbolParam={symbol} />
            ))}
          </Reveal>
        </Suspense>
      </SectionBoundary>
      <SectionBoundary title="trading activity">
        <Suspense fallback={<ActivitySkeleton />}>
          <Reveal>
            {params.then(({ symbol }) => (
              <Activity symbolParam={symbol} />
            ))}
          </Reveal>
        </Suspense>
      </SectionBoundary>
    </div>
  )
}

async function News({ symbolParam }: { symbolParam: string }) {
  await connection()
  const symbol = parseSymbol(symbolParam)
  if (!symbol) notFound()
  const { warnings, pluses, items, since } = await getStockNews(symbol)
  const now = getCurrentTime()

  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <NewsFlags
          {...WARNINGS}
          flags={warnings}
          now={now}
          emptyMessage="Nothing worrying in the headlines we've seen. Check its financial results too, where trouble often shows first."
        />
        <NewsFlags
          {...PLUSES}
          flags={pluses}
          now={now}
          emptyMessage="No good news in the headlines we've seen. Steady companies can go months without any."
        />
      </div>
      <Card size="sm">
        <CardHeader>
          <CardTitle>
            <h2>Headlines</h2>
          </CardTitle>
          <CardDescription>
            From the press and the company&apos;s own filings, since{" "}
            {formatDay(since)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {items.length > 0 ? (
            <StoryList items={items} now={now} />
          ) : (
            <p className="max-w-prose leading-relaxed text-muted-foreground">
              No stories yet. Smaller companies rarely make the business pages,
              so read what they tell the exchange.
            </p>
          )}
        </CardContent>
        <CardFooter className="flex-wrap justify-between gap-4">
          <p className="max-w-prose text-xs leading-relaxed text-pretty text-muted-foreground">
            Warnings and plus points come from the wording of headlines, which
            can mislead. Read the story before you act on it.
          </p>
          {symbol.endsWith(".NS") ? (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={
                <a
                  href={`https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(getTicker(symbol))}`}
                  target="_blank"
                  rel="noreferrer"
                />
              }
            >
              All filings on the NSE
            </Button>
          ) : null}
        </CardFooter>
      </Card>
    </>
  )
}

async function Activity({ symbolParam }: { symbolParam: string }) {
  await connection()
  const symbol = parseSymbol(symbolParam)
  if (!symbol) notFound()
  const activity = await getStockActivity(symbol)
  // Nobody ends up with more or fewer shares in the rest.
  const deals = activity.deals.filter(({ value }) => value > 0)

  return (
    <>
      <TradingSummaryCard activity={activity} />
      <Card size="sm">
        <CardHeader>
          <CardTitle>
            <h2>{DEALS.title}</h2>
          </CardTitle>
          <CardDescription>{DEALS.description}</CardDescription>
        </CardHeader>
        <CardContent>
          {deals.length > 0 ? (
            <DealList deals={deals} />
          ) : (
            <p className="max-w-prose leading-relaxed text-muted-foreground">
              None that we&apos;ve seen. The NSE only publishes the latest day,
              so this fills up as the app is used, and goes back up to three
              months.
            </p>
          )}
        </CardContent>
      </Card>
    </>
  )
}

function NewsSkeleton() {
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <NewsFlagsSkeleton {...WARNINGS} rows={1} />
        <NewsFlagsSkeleton {...PLUSES} rows={1} />
      </div>
      <CardSkeleton title="Headlines">
        <StoryListSkeleton rows={6} />
      </CardSkeleton>
    </>
  )
}

function ActivitySkeleton() {
  return (
    <>
      <TradingSummarySkeleton />
      <CardSkeleton {...DEALS}>
        <DealListSkeleton rows={1} />
      </CardSkeleton>
    </>
  )
}
