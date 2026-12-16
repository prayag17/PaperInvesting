import { connection } from "next/server"
import { Suspense } from "react"

import { HydrateQueries } from "@/components/hydrate-queries"
import { Reveal } from "@/components/loading"
import { MarketBanner } from "@/components/market/market-banner"
import { MarketBannerSkeleton } from "@/components/market/market-banner-skeleton"
import {
  MarketBreadth,
  MarketBreadthSkeleton,
} from "@/components/market/market-breadth"
import {
  MarketOverview,
  MarketOverviewSkeleton,
} from "@/components/market/market-overview"
import {
  MarketSignals,
  MarketSignalsSkeleton,
} from "@/components/market/market-signals"
import { Movers, MoversSkeleton } from "@/components/market/movers"
import { Screener, ScreenerSkeleton } from "@/components/market/screener"
import {
  SectorPerformance,
  SectorPerformanceSkeleton,
} from "@/components/market/sector-performance"
import { SectionBoundary } from "@/components/section-boundary"
import { getCurrentTime } from "@/lib/market/calendar"
import { getIndices, getMovers, getScreenerPage } from "@/lib/market/data"
import { indicesQuery, moversQuery, screenerQuery } from "@/lib/market/queries"
import { parseScreenerParams } from "@/lib/market/screener-params"
import { IS_DELAYED } from "@/lib/config"

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {IS_DELAYED
            ? "The Indian stock market, a month ago"
            : "Indian stock market today"}
        </h1>
        <Suspense fallback={<MarketBannerSkeleton />}>
          <Reveal>
            <HydrateIndices>
              <CurrentMarketBanner />
            </HydrateIndices>
          </Reveal>
        </Suspense>
        <SectionBoundary title="indices">
          <Suspense fallback={<MarketOverviewSkeleton />}>
            <Reveal>
              <HydrateIndices>
                <MarketOverview />
              </HydrateIndices>
            </Reveal>
          </Suspense>
        </SectionBoundary>
      </section>

      <SectionBoundary title="top movers">
        <Suspense fallback={<MoversSkeleton />}>
          <Reveal>
            <HydrateMovers>
              <Movers />
            </HydrateMovers>
          </Reveal>
        </Suspense>
      </SectionBoundary>

      <SectionBoundary title="news and big trades">
        <Suspense fallback={<MarketSignalsSkeleton />}>
          <Reveal>
            <MarketSignals />
          </Reveal>
        </Suspense>
      </SectionBoundary>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <SectionBoundary title="sectors">
          <Suspense fallback={<SectorPerformanceSkeleton />}>
            <Reveal>
              <HydrateIndices>
                <SectorPerformance />
              </HydrateIndices>
            </Reveal>
          </Suspense>
        </SectionBoundary>
        <SectionBoundary title="market breadth">
          <Suspense fallback={<MarketBreadthSkeleton />}>
            <Reveal>
              <HydrateMovers>
                <MarketBreadth />
              </HydrateMovers>
            </Reveal>
          </Suspense>
        </SectionBoundary>
      </div>

      <Suspense fallback={<ScreenerSkeleton />}>
        <Reveal>
          <HydrateQueries
            prefetch={async (queryClient) => {
              const params = parseScreenerParams(
                toURLSearchParams(await searchParams)
              )
              await queryClient.prefetchQuery({
                ...screenerQuery(params),
                queryFn: () => getScreenerPage(params),
              })
            }}
          >
            <Screener />
          </HydrateQueries>
        </Reveal>
      </Suspense>
    </>
  )
}

async function CurrentMarketBanner() {
  await connection()
  return <MarketBanner renderedAt={getCurrentTime()} />
}

function HydrateIndices({ children }: { children: React.ReactNode }) {
  return (
    <HydrateQueries
      prefetch={(queryClient) =>
        queryClient.prefetchQuery({ ...indicesQuery, queryFn: getIndices })
      }
    >
      {children}
    </HydrateQueries>
  )
}

function HydrateMovers({ children }: { children: React.ReactNode }) {
  return (
    <HydrateQueries
      prefetch={(queryClient) =>
        queryClient.prefetchQuery({ ...moversQuery, queryFn: getMovers })
      }
    >
      {children}
    </HydrateQueries>
  )
}

function toURLSearchParams(
  searchParams: Record<string, string | string[] | undefined>
) {
  return new URLSearchParams(
    Object.entries(searchParams).flatMap(([key, value]) =>
      typeof value === "string" ? [[key, value]] : []
    )
  )
}
