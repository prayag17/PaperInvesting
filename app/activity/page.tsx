import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"

import { DealList, DealListSkeleton } from "@/components/activity/deal-list"
import { UnusualTable } from "@/components/activity/unusual-table"
import {
  CardSkeleton,
  CompanyTableSkeleton,
  Reveal,
} from "@/components/loading"
import { SectionBoundary } from "@/components/section-boundary"
import { Term } from "@/components/term"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatDate } from "@/lib/format"
import { getMarketActivity } from "@/lib/market/activity"

export const metadata: Metadata = {
  title: "Big trades and unusual trading",
  description:
    "Block and bulk deals on the NSE, and stocks that traded far more than usual, with what it may mean.",
}

const MAX_DEALS = 30

export default function ActivityPage() {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Where big money is moving
        </h1>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          Large investors leave tracks. A burst of trading or a big stake
          changing hands can come before a move in price, up or down. Treat it
          as a reason to look closer, never as a reason to buy.
        </p>
      </div>

      <SectionBoundary title="trading activity">
        <Suspense fallback={<ActivitySkeleton />}>
          <Reveal>
            <Activity />
          </Reveal>
        </Suspense>
      </SectionBoundary>
    </>
  )
}

async function Activity() {
  await connection()
  const { day, unusual, deals } = await getMarketActivity()
  // Nobody ends up with more or fewer shares in the rest.
  const lasting = deals.filter(({ value }) => value > 0)
  const shown = lasting.slice(0, MAX_DEALS)

  return (
    <>
      <Card size="sm">
        <CardHeader>
          <CardTitle>
            <h2>Unusual trading</h2>
          </CardTitle>
          <CardDescription>
            Stocks that traded over ₹10 Cr on {formatDate(day)}, and at least 3
            times as much as usual
          </CardDescription>
        </CardHeader>
        <CardContent>
          {unusual.length > 0 ? (
            <UnusualTable stocks={unusual} />
          ) : (
            <p className="text-muted-foreground">
              Nothing stood out in the latest session.
            </p>
          )}
        </CardContent>
        <CardFooter>
          <p className="max-w-prose text-xs leading-relaxed text-pretty text-muted-foreground">
            Press a stock to see whether there&apos;s news behind it. The NSE
            publishes these figures in the evening. Small stocks are sometimes
            pushed up on purpose to attract buyers, so be extra careful with
            those.
          </p>
        </CardFooter>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>
            <h2>Block and bulk deals</h2>
          </CardTitle>
          <CardDescription>
            Who bought and sold large stakes, newest first. A{" "}
            <Term id="blockDeal">block deal</Term> is agreed in advance, a{" "}
            <Term id="bulkDeal">bulk deal</Term> adds up over the day.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {shown.length > 0 ? (
            <DealList deals={shown} showCompany />
          ) : (
            <p className="text-muted-foreground">
              No one took or gave up a large stake in the latest session.
            </p>
          )}
        </CardContent>
        <CardFooter>
          <p className="max-w-prose text-xs leading-relaxed text-pretty text-muted-foreground">
            {lasting.length > shown.length
              ? `Showing ${shown.length} of ${lasting.length}. `
              : null}
            {deals.length > lasting.length
              ? `Left out ${deals.length - lasting.length} where the same traders bought and sold in a day. `
              : null}
            The NSE only publishes the latest day. This app keeps the ones it
            has seen for three months.
          </p>
        </CardFooter>
      </Card>
    </>
  )
}

function ActivitySkeleton() {
  return (
    <>
      <CardSkeleton title="Unusual trading">
        <CompanyTableSkeleton
          rows={10}
          rowClassName="min-h-20"
          columns={[
            "",
            "",
            "hidden sm:flex",
            "hidden md:flex",
            "hidden md:flex",
          ]}
        />
      </CardSkeleton>
      <CardSkeleton title="Block and bulk deals">
        <DealListSkeleton rows={6} />
      </CardSkeleton>
    </>
  )
}
