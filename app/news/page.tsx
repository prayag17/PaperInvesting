import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"

import { CardSkeleton, Reveal } from "@/components/loading"
import {
  NewsFlags,
  NewsFlagsSkeleton,
  SignalIcon,
} from "@/components/news/news-flags"
import { StoryList, StoryListSkeleton } from "@/components/news/story-list"
import { SectionBoundary } from "@/components/section-boundary"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getCurrentTime } from "@/lib/market/calendar"
import { getMarketNews } from "@/lib/market/news"
import { SIGNAL_KINDS } from "@/lib/market/news-signals"

export const metadata: Metadata = {
  title: "News for investors",
  description:
    "Warnings and plus points from the latest news about companies listed in India, with what each one means.",
}

const WARNINGS = {
  title: "Warnings",
  description: "From the past week, most serious first",
}
const PLUSES = {
  title: "Plus points",
  description: "From the past week, newest first",
}
const HEADLINES = {
  title: "Latest headlines",
  description: "About companies on the NSE. Press a symbol for all its news.",
}
const FILINGS = {
  title: "Straight from companies",
  description:
    "Companies must tell the exchange about anything that could move their share price. Routine paperwork is left out.",
}

export default function NewsPage() {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          News that matters for years
        </h1>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          Most market news is noise to someone who holds a share for years. The
          warnings and plus points here are events that change a business. Price
          moves, tips and targets don&apos;t count.
        </p>
      </div>

      <SectionBoundary title="the news">
        <Suspense fallback={<NewsSkeleton />}>
          <Reveal>
            <News />
          </Reveal>
        </Suspense>
      </SectionBoundary>

      <SignalGuide />
    </>
  )
}

async function News() {
  await connection()
  const { warnings, pluses, headlines, filings } = await getMarketNews()
  const now = getCurrentTime()

  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <NewsFlags
          {...WARNINGS}
          flags={warnings}
          now={now}
          emptyMessage="No warnings in this week's headlines."
          showCompany
        />
        <NewsFlags
          {...PLUSES}
          flags={pluses}
          now={now}
          emptyMessage="No plus points in this week's headlines."
          showCompany
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card size="sm">
          <CardHeader>
            <CardTitle>
              <h2>{HEADLINES.title}</h2>
            </CardTitle>
            <CardDescription>{HEADLINES.description}</CardDescription>
          </CardHeader>
          <CardContent>
            {headlines.length > 0 ? (
              <StoryList items={headlines} now={now} showCompanies />
            ) : (
              <p className="text-muted-foreground">No headlines right now.</p>
            )}
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>
              <h2>{FILINGS.title}</h2>
            </CardTitle>
            <CardDescription>{FILINGS.description}</CardDescription>
          </CardHeader>
          <CardContent>
            {filings.length > 0 ? (
              <StoryList items={filings} now={now} showCompanies />
            ) : (
              <p className="text-muted-foreground">No filings right now.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

/** Teaches what to look out for, whatever is in the news today. */
function SignalGuide() {
  const groups = [
    { title: "Warnings", tone: "warning" },
    { title: "Plus points", tone: "plus" },
  ] as const

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>What to look for in the news</h2>
        </CardTitle>
        <CardDescription className="max-w-prose">
          The events this page picks out, and why they matter. It goes by the
          wording of headlines, so it can miss some or misread them.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {groups.map(({ title, tone }) => (
          <details key={tone} className="border-t pt-4">
            <summary className="cursor-pointer text-base font-semibold">
              {title}
            </summary>
            <dl className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
              {SIGNAL_KINDS.filter((signal) => signal.tone === tone).map(
                (signal) => (
                  <div key={signal.id}>
                    <dt className="flex items-center gap-2 font-medium">
                      <SignalIcon signal={signal} className="size-4" />
                      {signal.label}
                    </dt>
                    <dd className="mt-0.5 ml-6 leading-relaxed text-pretty text-muted-foreground">
                      {signal.meaning}
                    </dd>
                  </div>
                )
              )}
            </dl>
          </details>
        ))}
      </CardContent>
    </Card>
  )
}

function NewsSkeleton() {
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <NewsFlagsSkeleton {...WARNINGS} rows={6} />
        <NewsFlagsSkeleton {...PLUSES} rows={6} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <CardSkeleton {...HEADLINES}>
          <StoryListSkeleton rows={15} />
        </CardSkeleton>
        <CardSkeleton {...FILINGS}>
          <StoryListSkeleton rows={15} />
        </CardSkeleton>
      </div>
    </>
  )
}
