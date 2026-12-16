import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { Reveal, TextSkeleton } from "@/components/loading"
import { SectionBoundary } from "@/components/section-boundary"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  CompaniesSkeleton,
  CompanyTable,
} from "@/components/valuation/company-table"
import {
  PeComparison,
  PeComparisonSkeleton,
} from "@/components/valuation/pe-comparison"
import {
  PriceCheck,
  PriceCheckSkeleton,
} from "@/components/valuation/price-check"
import { getFinancials, getQuote } from "@/lib/market/data"
import { getProfitHistory } from "@/lib/market/financials"
import { getTicker, parseSymbol } from "@/lib/market/symbol"
import { getValuationContext } from "@/lib/market/valuation"
import { IS_PERSONAL_INSTANCE } from "@/lib/config"

export async function generateMetadata({
  params,
}: PageProps<"/stocks/[symbol]/valuation">): Promise<Metadata> {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return { title: "Stock not found" }

  // The page reports failures, so a plainer title will do here.
  const quote = await getQuote(symbol).catch(() => null)
  const name = quote?.name ?? getTicker(symbol)
  return {
    title: IS_PERSONAL_INSTANCE ? `Is ${name} expensive?` : `${name} valuation`,
    description: IS_PERSONAL_INSTANCE
      ? `${name}'s P/E against its industry P/E and similar companies, and what its price takes for granted.`
      : `${name}'s P/E against its industry P/E and similar companies, explained.`,
  }
}

export default function ValuationPage({
  params,
}: PageProps<"/stocks/[symbol]/valuation">) {
  return (
    <SectionBoundary title="the comparison">
      <Suspense fallback={<ValuationSkeleton />}>
        <Reveal>
          {params.then(({ symbol }) => (
            <Valuation symbolParam={symbol} />
          ))}
        </Reveal>
      </Suspense>
    </SectionBoundary>
  )
}

async function Valuation({ symbolParam }: { symbolParam: string }) {
  const symbol = parseSymbol(symbolParam)
  if (!symbol) notFound()
  const [quote, context, financials] = await Promise.all([
    getQuote(symbol),
    getValuationContext(symbol),
    // Only adds the company's record, so carry on without it.
    getFinancials(symbol).catch((error) => {
      console.error(error)
      return null
    }),
  ])
  if (!quote) notFound()
  const { industry } = context

  return (
    <div className="flex flex-col gap-4">
      <PeComparison
        ticker={getTicker(symbol)}
        peRatio={quote.peRatio}
        context={context}
      />
      {/* Works out returns from buying at the price: private use only. */}
      {IS_PERSONAL_INSTANCE && quote.peRatio ? (
        <PriceCheck
          peRatio={quote.peRatio}
          industryPeRatio={industry?.peRatio ?? null}
          history={financials && getProfitHistory(financials)}
        />
      ) : null}
      {industry ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle>
              <h2>Similar companies</h2>
            </CardTitle>
            <CardDescription>
              {industry.name}: the closest in size out of {industry.total}. A
              better business usually costs more, so read P/E and return on
              equity together.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CompanyTable
              companies={industry.peers}
              currentSymbol={symbol}
              typical={industry}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

function ValuationSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <PeComparisonSkeleton />
      {IS_PERSONAL_INSTANCE ? <PriceCheckSkeleton /> : null}
      <Card size="sm">
        <CardHeader>
          <CardTitle>Similar companies</CardTitle>
          <CardDescription>
            <TextSkeleton className="w-136" />
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CompaniesSkeleton rows={9} />
        </CardContent>
      </Card>
    </div>
  )
}
