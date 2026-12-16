import Link from "@/components/link"

import { PriceChange } from "@/components/price-change"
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
  formatPercent,
  formatPrice,
  formatRupees,
  formatTimes,
} from "@/lib/format"
import { getStockNewsHref, getTicker } from "@/lib/market/symbol"
import { explainTrading } from "@/lib/market/trading-notes"
import type { UnusualStock } from "@/lib/market/types"

export function UnusualTable({ stocks }: { stocks: UnusualStock[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Stock</TableHead>
          <TableHead className="min-w-28 text-right whitespace-normal sm:whitespace-nowrap">
            <Term id="unusualTrading">Times a usual day</Term>
          </TableHead>
          <TableHead className="text-right">Close</TableHead>
          <TableHead className="text-right">Change</TableHead>
          <TableHead className="text-right">Traded</TableHead>
          <TableHead className="text-right">
            <Term id="deliveryShare">Kept past the day</Term>
          </TableHead>
          <TableHead>Who&apos;s behind it</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {stocks.map((stock) => {
          const { label, meaning } = explainTrading(stock)
          return (
            <TableRow key={stock.symbol}>
              <TableCell>
                <div className="flex items-center gap-3">
                  <StockLogo symbol={stock.symbol} />
                  <div className="flex max-w-24 flex-col sm:max-w-56">
                    <Link
                      href={getStockNewsHref(stock.symbol)}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {getTicker(stock.symbol)}
                    </Link>
                    <span className="truncate text-muted-foreground">
                      {stock.name}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {formatTimes(stock.timesUsual)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPrice(stock.close)}
              </TableCell>
              <TableCell className="text-right">
                {stock.changePercent === null ? (
                  <span className="text-muted-foreground">Split or bonus</span>
                ) : (
                  <PriceChange changePercent={stock.changePercent} />
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatRupees(stock.value)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPercent(
                  stock.deliveryShare === null
                    ? null
                    : Math.round(stock.deliveryShare * 100) / 100
                )}
              </TableCell>
              <TableCell className="min-w-64 whitespace-normal">
                <span className="font-medium">{label}</span>
                <span className="block text-xs leading-relaxed text-pretty text-muted-foreground">
                  {meaning}
                </span>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
