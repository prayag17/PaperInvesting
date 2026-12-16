import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { HydrateQueries } from "@/components/hydrate-queries"
import { Reveal } from "@/components/loading"
import { SectionBoundary } from "@/components/section-boundary"
import {
  CompanyProfile,
  CompanyProfileSkeleton,
} from "@/components/stock/company-profile"
import {
  PriceRanges,
  PriceRangesSkeleton,
} from "@/components/stock/price-ranges"
import { StockChart, StockChartSkeleton } from "@/components/stock/stock-chart"
import {
  StockSignals,
  StockSignalsSkeleton,
} from "@/components/stock/stock-signals"
import {
  TradingStats,
  TradingStatsSkeleton,
} from "@/components/stock/trading-stats"
import { getQuote } from "@/lib/market/data"
import { quoteQuery } from "@/lib/market/queries"
import { getTicker, parseSymbol } from "@/lib/market/symbol"

export async function generateMetadata({
  params,
}: PageProps<"/stocks/[symbol]">): Promise<Metadata> {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return { title: "Stock not found" }

  // The page reports failures, so a plainer title will do here.
  const quote = await getQuote(symbol).catch(() => null)
  if (!quote) return { title: getTicker(symbol) }

  return {
    title: `${quote.name} (${getTicker(symbol)})`,
    description: `${quote.name} share price, chart and fundamentals.`,
  }
}

export default function StockPage({ params }: PageProps<"/stocks/[symbol]">) {
  return (
    <Suspense fallback={<StockSkeleton />}>
      <Reveal>
        {params.then(({ symbol }) => (
          <Stock symbolParam={symbol} />
        ))}
      </Reveal>
    </Suspense>
  )
}

async function Stock({ symbolParam }: { symbolParam: string }) {
  const symbol = parseSymbol(symbolParam)
  if (!symbol) notFound()
  const quote = await getQuote(symbol)
  if (!quote) notFound()

  return (
    <div className="flex flex-col gap-4">
      <HydrateQueries
        prefetch={async (queryClient) =>
          queryClient.setQueryData(quoteQuery(symbol).queryKey, quote)
        }
      >
        <PriceRanges symbol={symbol} />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <StockChart symbol={symbol} />
          <TradingStats symbol={symbol} />
        </div>
      </HydrateQueries>

      <SectionBoundary title="what's new">
        <Suspense fallback={<StockSignalsSkeleton />}>
          <Reveal>
            <StockSignals symbol={symbol} />
          </Reveal>
        </Suspense>
      </SectionBoundary>

      <SectionBoundary title="fundamentals">
        <Suspense fallback={<CompanyProfileSkeleton />}>
          <Reveal>
            <CompanyProfile symbol={symbol} />
          </Reveal>
        </Suspense>
      </SectionBoundary>
    </div>
  )
}

function StockSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <PriceRangesSkeleton />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <StockChartSkeleton />
        <TradingStatsSkeleton />
      </div>
      <StockSignalsSkeleton />
      <CompanyProfileSkeleton />
    </div>
  )
}
