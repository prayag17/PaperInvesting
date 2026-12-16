import Link from "@/components/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { HydrateQueries } from "@/components/hydrate-queries"
import { Loading, Reveal, TextSkeleton } from "@/components/loading"
import {
  StockHeader,
  StockHeaderSkeleton,
} from "@/components/stock/stock-header"
import { StockNav } from "@/components/stock/stock-nav"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { getQuote } from "@/lib/market/data"
import { quoteQuery } from "@/lib/market/queries"
import { getTicker, parseSymbol } from "@/lib/market/symbol"

export default function StockLayout({
  params,
  children,
}: LayoutProps<"/stocks/[symbol]">) {
  return (
    <div className="flex flex-col gap-4">
      <Suspense fallback={<StockTopSkeleton />}>
        <Reveal>
          {params.then(({ symbol }) => (
            <StockTop symbolParam={symbol} />
          ))}
        </Reveal>
      </Suspense>
      {children}
    </div>
  )
}

async function StockTop({ symbolParam }: { symbolParam: string }) {
  const symbol = parseSymbol(symbolParam)
  if (!symbol) notFound()
  const quote = await getQuote(symbol)
  if (!quote) notFound()

  return (
    <>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/" />}>Market</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{getTicker(symbol)}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <HydrateQueries
        prefetch={async (queryClient) =>
          queryClient.setQueryData(quoteQuery(symbol).queryKey, quote)
        }
      >
        <StockHeader symbol={symbol} />
      </HydrateQueries>
      <StockNav symbol={symbol} />
    </>
  )
}

function StockTopSkeleton() {
  return (
    <div className="[--shimmer:var(--background)]">
      <Loading label="stock" className="flex flex-col gap-4 text-sm">
        <TextSkeleton className="w-36" />
        <StockHeaderSkeleton />
        <div className="flex gap-6 border-b py-2.75">
          <TextSkeleton className="w-16" />
          <TextSkeleton className="w-28" />
          <TextSkeleton className="w-28" />
          <TextSkeleton className="w-36" />
        </div>
      </Loading>
    </div>
  )
}
