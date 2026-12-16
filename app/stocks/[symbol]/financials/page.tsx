import { FileQuestionIcon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import {
  FinancialResults,
  FinancialResultsSkeleton,
} from "@/components/financials/financial-results"
import {
  HealthReport,
  HealthReportSkeleton,
} from "@/components/financials/health-report"
import { Reveal } from "@/components/loading"
import { SectionBoundary } from "@/components/section-boundary"
import { Card } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { getFinancials, getQuote } from "@/lib/market/data"
import { checkHealth } from "@/lib/market/health"
import { getTicker, parseSymbol } from "@/lib/market/symbol"

export async function generateMetadata({
  params,
}: PageProps<"/stocks/[symbol]/financials">): Promise<Metadata> {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return { title: "Stock not found" }

  // The page reports failures, so a plainer title will do here.
  const quote = await getQuote(symbol).catch(() => null)
  const name = quote?.name ?? getTicker(symbol)
  return {
    title: `${name} financial results`,
    description: `${name}'s sales, profit, cash and debt in plain language, with warnings for investors.`,
  }
}

export default function FinancialsPage({
  params,
}: PageProps<"/stocks/[symbol]/financials">) {
  return (
    <SectionBoundary title="financial results">
      <Suspense fallback={<FinancialsSkeleton />}>
        <Reveal>
          {params.then(({ symbol }) => (
            <FinancialsSection symbolParam={symbol} />
          ))}
        </Reveal>
      </Suspense>
    </SectionBoundary>
  )
}

async function FinancialsSection({ symbolParam }: { symbolParam: string }) {
  const symbol = parseSymbol(symbolParam)
  if (!symbol) notFound()
  const financials = await getFinancials(symbol)

  if (!financials) {
    return (
      <Card>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileQuestionIcon />
            </EmptyMedia>
            <EmptyTitle>No results to show</EmptyTitle>
            <EmptyDescription>
              Yahoo Finance doesn&apos;t have this company&apos;s accounts. It
              may be newly listed, or have changed its symbol.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <HealthReport
        report={checkHealth(financials)}
        isLender={financials.isLender}
      />
      <FinancialResults financials={financials} />
    </div>
  )
}

function FinancialsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <HealthReportSkeleton />
      <FinancialResultsSkeleton />
    </div>
  )
}
