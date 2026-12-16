"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  CloudOffIcon,
  SearchXIcon,
} from "lucide-react"
import Link from "@/components/link"
import { useSearchParams } from "next/navigation"

import {
  CompanyTableSkeleton,
  Loading,
  TextSkeleton,
} from "@/components/loading"
import { PriceChange } from "@/components/price-change"
import { RefreshBar } from "@/components/progress-bar"
import { StockLogo } from "@/components/stock-logo"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  formatDecimal,
  formatInteger,
  formatPrice,
  formatQuantity,
  formatRupees,
} from "@/lib/format"
import { screenerQuery } from "@/lib/market/queries"
import {
  CAPS,
  DEFAULT_SCREENER_PARAMS,
  MOVES,
  parseScreenerParams,
  SECTORS,
  SORTS,
  toScreenerSearch,
  type ScreenerParams,
} from "@/lib/market/screener-params"
import { getStockHref, getTicker } from "@/lib/market/symbol"
import type { Quote } from "@/lib/market/types"
import { cn } from "@/lib/utils"

const SORT_KEYS = Object.keys(SORTS) as (keyof typeof SORTS)[]

/** The URL holds the filters, so they survive a visit to a stock and back. */
function useScreenerParams() {
  const params = parseScreenerParams(useSearchParams())

  /** Goes back to the first page unless given another. */
  function setParams(changes: Partial<ScreenerParams>) {
    const search = toScreenerSearch({ ...params, page: 1, ...changes })
    // Next.js keeps `useSearchParams` in sync, without a trip to the server.
    window.history.replaceState(null, "", search || window.location.pathname)
  }

  return [params, setParams] as const
}

export function Screener() {
  const [params, setParams] = useScreenerParams()
  const { data, isError, isPlaceholderData, refetch } = useQuery({
    ...screenerQuery(params),
    placeholderData: keepPreviousData,
  })

  return (
    <ScreenerCard>
      <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <ToggleGroup
          aria-label="Direction"
          variant="outline"
          size="sm"
          spacing={0}
          value={[params.move]}
          onValueChange={([move]) => {
            // Empty when the active option is pressed again.
            if (!move) return
            setParams({
              move: move as ScreenerParams["move"],
              sort: move === "all" ? DEFAULT_SCREENER_PARAMS.sort : "change",
              order: move === "losers" ? "asc" : "desc",
            })
          }}
        >
          {Object.entries(MOVES).map(([value, label]) => (
            <ToggleGroupItem key={value} value={value}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <FilterSelect
          label="Market cap"
          options={CAPS}
          value={params.cap}
          onChange={(cap) => setParams({ cap })}
        />
        <FilterSelect
          label="Sector"
          options={SECTORS}
          value={params.sector}
          onChange={(sector) => setParams({ sector })}
        />
      </CardContent>

      <CardContent>
        {data ? (
          data.stocks.length > 0 ? (
            <ScreenerTable
              stocks={data.stocks}
              params={params}
              onSort={(sort) =>
                setParams({
                  sort,
                  order:
                    params.sort === sort && params.order === "desc"
                      ? "asc"
                      : "desc",
                })
              }
              isStale={isPlaceholderData}
            />
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchXIcon />
                </EmptyMedia>
                <EmptyTitle>No stocks match</EmptyTitle>
                <EmptyDescription>
                  Try a different market cap or sector.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  variant="outline"
                  onClick={() => setParams(DEFAULT_SCREENER_PARAMS)}
                >
                  Clear filters
                </Button>
              </EmptyContent>
            </Empty>
          )
        ) : isError ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CloudOffIcon />
              </EmptyMedia>
              <EmptyTitle>Couldn&apos;t load stocks</EmptyTitle>
              <EmptyDescription>
                The market data provider didn&apos;t respond.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <StocksSkeleton />
        )}
      </CardContent>

      {data && data.stocks.length > 0 ? (
        <CardFooter className="flex-wrap justify-between gap-4">
          <p className="text-muted-foreground tabular-nums">
            {formatInteger((data.page - 1) * data.pageSize + 1)}–
            {formatInteger(Math.min(data.page * data.pageSize, data.total))} of{" "}
            {formatInteger(data.total)}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={params.page === 1}
              onClick={() => setParams({ page: params.page - 1 })}
            >
              <ChevronLeftIcon data-icon="inline-start" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={params.page * data.pageSize >= data.total}
              onClick={() => setParams({ page: params.page + 1 })}
            >
              Next
              <ChevronRightIcon data-icon="inline-end" />
            </Button>
          </div>
        </CardFooter>
      ) : null}
    </ScreenerCard>
  )
}

function ScreenerCard({ children }: { children: React.ReactNode }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Screener</CardTitle>
        <CardDescription>Every stock listed on the NSE</CardDescription>
      </CardHeader>
      {children}
    </Card>
  )
}

function FilterSelect<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  const items = (Object.entries(options) as [T, string][]).map(
    ([value, label]) => ({ value, label })
  )

  return (
    <Select
      items={items}
      value={value}
      onValueChange={(value) => {
        if (value !== null) onChange(value)
      }}
    >
      <SelectTrigger size="sm" aria-label={label} className="min-w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="w-auto">
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

function ScreenerTable({
  stocks,
  params,
  onSort,
  isStale,
}: {
  stocks: Quote[]
  params: ScreenerParams
  onSort: (sort: ScreenerParams["sort"]) => void
  isStale: boolean
}) {
  return (
    <div className="relative">
      <RefreshBar isActive={isStale} />
      <Table
        aria-busy={isStale}
        className={cn(
          "transition-opacity duration-200",
          isStale && "opacity-50 delay-150"
        )}
      >
        <TableHeader>
          <TableRow>
            <TableHead>Stock</TableHead>
            {SORT_KEYS.map((sort) => {
              const isActive = params.sort === sort
              const Icon = !isActive
                ? ChevronsUpDownIcon
                : params.order === "asc"
                  ? ArrowUpIcon
                  : ArrowDownIcon
              return (
                <TableHead
                  key={sort}
                  className="text-right"
                  aria-sort={
                    !isActive
                      ? undefined
                      : params.order === "asc"
                        ? "ascending"
                        : "descending"
                  }
                >
                  <Button
                    variant="ghost"
                    size="xs"
                    className="-mr-3"
                    onClick={() => onSort(sort)}
                  >
                    {SORTS[sort]}
                    <Icon data-icon="inline-end" />
                  </Button>
                </TableHead>
              )
            })}
            <TableHead className="text-right">P/E</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {stocks.map((stock) => (
            <TableRow key={stock.symbol} className="relative">
              <TableCell>
                <div className="flex items-center gap-3">
                  <StockLogo symbol={stock.symbol} />
                  <div className="flex max-w-40 flex-col sm:max-w-72">
                    {/* Stretched over the row to make all of it clickable. */}
                    <Link
                      href={getStockHref(stock.symbol)}
                      className="font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                    >
                      {getTicker(stock.symbol)}
                    </Link>
                    <span className="truncate text-muted-foreground">
                      {stock.name}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPrice(stock.price)}
              </TableCell>
              <TableCell className="text-right">
                <PriceChange changePercent={stock.changePercent} />
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatQuantity(stock.volume)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatRupees(stock.marketCap)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatDecimal(stock.peRatio)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function StocksSkeleton() {
  return (
    <Loading label="stocks">
      <CompanyTableSkeleton
        rows={25}
        columns={["", "", "hidden sm:flex", "hidden sm:flex", "hidden md:flex"]}
      />
    </Loading>
  )
}

export function ScreenerSkeleton() {
  return (
    <ScreenerCard>
      <CardContent>
        <Loading label="filters" className="flex flex-wrap gap-x-6 gap-y-3">
          <Skeleton className="h-9 w-71" />
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-9 w-44" />
        </Loading>
      </CardContent>
      <CardContent>
        <StocksSkeleton />
      </CardContent>
      <CardFooter className="justify-between text-muted-foreground">
        <TextSkeleton className="w-24" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-31" />
          <Skeleton className="h-9 w-24" />
        </div>
      </CardFooter>
    </ScreenerCard>
  )
}
