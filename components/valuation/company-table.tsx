import Link from "@/components/link"

import { CompanyTableSkeleton, Loading } from "@/components/loading"
import { StockLogo } from "@/components/stock-logo"
import { Term } from "@/components/term"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  formatDecimal,
  formatPercent,
  formatPrice,
  formatRupees,
} from "@/lib/format"
import { getTicker, getValuationHref } from "@/lib/market/symbol"
import type { Peer } from "@/lib/market/types"
import { cn } from "@/lib/utils"

type Ratios = Pick<Peer, "peRatio" | "priceToBook" | "returnOnEquity">

/** Companies side by side, on size, price and quality. */
export function CompanyTable({
  companies,
  currentSymbol,
  typical,
}: {
  companies: Peer[]
  /** Stands out from the others. */
  currentSymbol?: string
  /** A last row to compare them all with. */
  typical?: Ratios
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Company</TableHead>
          {/* Phones only have room for the numbers to compare. */}
          <TableHead className="hidden text-right sm:table-cell">
            Price
          </TableHead>
          <TableHead className="hidden text-right sm:table-cell">
            <Term id="marketCap">Market cap</Term>
          </TableHead>
          <TableHead className="text-right">
            <Term id="peRatio">P/E</Term>
          </TableHead>
          <TableHead className="text-right">
            <Term id="priceToBook">P/B</Term>
          </TableHead>
          <TableHead className="text-right">
            <Term id="returnOnEquity">Return on equity</Term>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {companies.map((company) => {
          const isCurrent = company.symbol === currentSymbol
          return (
            <TableRow
              key={company.symbol}
              aria-current={isCurrent || undefined}
              className={cn("relative", isCurrent && "bg-muted/60 font-medium")}
            >
              <TableCell>
                <div className="flex items-center gap-3">
                  <StockLogo symbol={company.symbol} />
                  <div className="flex max-w-24 flex-col sm:max-w-72">
                    {/* Stretched over the row to make all of it clickable. */}
                    <Link
                      href={getValuationHref(company.symbol)}
                      className="font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                    >
                      {getTicker(company.symbol)}
                    </Link>
                    <span className="truncate font-normal text-muted-foreground">
                      {company.name}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">
                {formatPrice(company.price)}
              </TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">
                {formatRupees(company.marketCap)}
              </TableCell>
              <RatioCells ratios={company} />
            </TableRow>
          )
        })}
        {typical ? (
          <TableRow className="font-medium">
            <TableCell className="whitespace-normal">
              Typical for the industry
            </TableCell>
            <TableCell className="hidden sm:table-cell" />
            <TableCell className="hidden sm:table-cell" />
            <RatioCells ratios={typical} />
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  )
}

function RatioCells({
  ratios: { peRatio, priceToBook, returnOnEquity },
}: {
  ratios: Ratios
}) {
  return (
    <>
      <TableCell className="text-right tabular-nums">
        {formatDecimal(peRatio && Math.round(peRatio * 10) / 10)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatDecimal(priceToBook && Math.round(priceToBook * 10) / 10)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatPercent(
          returnOnEquity && Math.round(returnOnEquity * 100) / 100
        )}
      </TableCell>
    </>
  )
}

/** Hides the same columns on phones as the table does. */
export function CompaniesSkeleton({ rows }: { rows: number }) {
  return (
    <Loading label="companies">
      <CompanyTableSkeleton
        rows={rows}
        columns={["hidden sm:flex", "hidden sm:flex", "", "", ""]}
      />
    </Loading>
  )
}
