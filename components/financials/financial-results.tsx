"use client"

import { CircleCheckIcon, EyeIcon, type LucideIcon } from "lucide-react"
import dynamic from "next/dynamic"
import { useState } from "react"

import {
  ChartSkeleton,
  Loading,
  ParagraphSkeleton,
  TextSkeleton,
} from "@/components/loading"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  createAmountTickFormatter,
  formatAmount,
  formatMonth,
  formatOutOfHundred,
  formatPercent,
  formatQuarter,
} from "@/lib/format"
import { getLatest, getRatio, getYearEarlier } from "@/lib/market/financials"
import type { Financials, Frequency } from "@/lib/market/types"
import { cn } from "@/lib/utils"

import { Balance } from "./balance"
import { KeyFigures, KeyFiguresSkeleton } from "./key-figures"
import { MoneyFlow } from "./money-flow"
import type { ChartRow, ChartSeries } from "./period-chart"
import { StatementTable } from "./statement-table"

// Measures its container to draw, so there's nothing to render on the server.
const PeriodChart = dynamic(() => import("./period-chart"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid">
      <Loading label="chart" className="h-full">
        <ChartSkeleton bars={10} />
      </Loading>
    </div>
  ),
})

const FREQUENCIES: Record<
  Frequency,
  {
    label: string
    formatPeriod: (key: string) => string
    /** As it reads in a sentence. */
    describePeriod: (key: string) => string
  }
> = {
  annual: {
    label: "Yearly",
    formatPeriod: formatMonth,
    describePeriod: (key) => `the year to ${formatMonth(key)}`,
  },
  quarterly: {
    label: "Quarterly",
    formatPeriod: formatQuarter,
    describePeriod: formatQuarter,
  },
}

/** Figures keep their color from one chart to the next. */
const COLORS = {
  sales: "var(--chart-1)",
  profit: "var(--chart-2)",
  cash: "var(--chart-3)",
  debt: "var(--chart-4)",
  // Context for the final profit, so it stays gray.
  operating: "var(--muted-foreground)",
}

/** Charts and tables that all show the period picked at the top. */
export function FinancialResults({ financials }: { financials: Financials }) {
  const { currency, isLender } = financials
  const available = (Object.keys(FREQUENCIES) as Frequency[]).filter(
    (frequency) => getLatest(financials[frequency]) !== null
  )
  const [frequency, setFrequency] = useState(available[0])
  const [pickedKey, setPickedKey] = useState<string | null>(null)

  const periods = financials[frequency] ?? []
  const selected =
    // A chart can also be clicked where the company reported nothing.
    periods.find(({ key, revenue }) => key === pickedKey && revenue !== null) ??
    getLatest(periods)
  if (!selected) return null

  const { formatPeriod, describePeriod } = FREQUENCIES[frequency]
  const derived = periods.filter(({ isDerived }) => isDerived)
  const salesLabel = isLender ? "Income" : "Sales"
  const salesWord = salesLabel.toLowerCase()

  const selection = {
    selectedKey: selected.key,
    onSelect: setPickedKey,
    formatPeriod,
  }

  function renderAmounts(
    label: string,
    rows: ChartRow[],
    series: ChartSeries[]
  ) {
    // They're there to be compared, so one series alone won't do.
    const isComplete = series.every(({ key }) =>
      rows.some((row) => row[key] !== null)
    )
    if (!isComplete) {
      return (
        <p className="text-muted-foreground">
          {frequency === "quarterly"
            ? "Companies don't have to publish this every quarter. Switch to yearly to see it."
            : "These figures aren't available for this company."}
        </p>
      )
    }
    const largest = Math.max(
      ...rows.flatMap((row) =>
        series.map(({ key }) => Math.abs(Number(row[key])))
      )
    )
    return (
      <ChartFrame>
        {" "}
        <PeriodChart
          {...selection}
          label={label}
          type="bars"
          rows={rows}
          series={series}
          formatValue={(value) => formatAmount(value, currency)}
          formatTick={createAmountTickFormatter(largest, currency)}
        />
      </ChartFrame>
    )
  }

  return (
    <section aria-label="Results over time" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <h2 className="text-2xl font-semibold tracking-tight text-balance">
          Results for {describePeriod(selected.key)}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {available.length > 1 ? (
            <ToggleGroup
              aria-label="Show results by"
              variant="outline"
              size="sm"
              spacing={0}
              value={[frequency]}
              onValueChange={([value]) => {
                // Empty when the active option is pressed again.
                if (!value) return
                setFrequency(value as Frequency)
                setPickedKey(null)
              }}
            >
              {available.map((value) => (
                <ToggleGroupItem key={value} value={value}>
                  {FREQUENCIES[value].label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          ) : null}
          <ToggleGroup
            aria-label="Period"
            size="sm"
            spacing={1}
            className="flex-wrap"
            value={[selected.key]}
            onValueChange={([value]) => {
              if (value) setPickedKey(value)
            }}
          >
            {periods.map(({ key, revenue }) => (
              <ToggleGroupItem
                key={key}
                value={key}
                disabled={revenue === null}
                aria-label={formatPeriod(key)}
              >
                {formatMonth(key)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>

      <p className="max-w-prose text-muted-foreground">
        Press any dotted word to learn what it means, or a bar in a chart to see
        that period.
      </p>

      <KeyFigures
        period={selected}
        yearBefore={getYearEarlier(periods, selected)}
        currency={currency}
        isLender={isLender}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title={`${salesLabel} and profit`}
          description="How much came in each period, and how much of it was left"
          goodSign="Both rise over the years, and profit keeps pace."
          badSign={`${salesLabel} ${isLender ? "grows" : "grow"} but profit doesn't, or profit drops below zero.`}
        >
          {renderAmounts(
            `${salesLabel} and profit over time`,
            periods.map(({ key, revenue, netProfit }) => ({
              key,
              sales: revenue,
              profit: netProfit,
            })),
            [
              { key: "sales", label: salesLabel, color: COLORS.sales },
              { key: "profit", label: "Profit", color: COLORS.profit },
            ]
          )}
        </ChartCard>

        <ChartCard
          title="Where the money goes"
          description={`What became of every ${formatOutOfHundred(100, currency)} of ${salesWord} in ${describePeriod(selected.key)}`}
          goodSign="A good part of it reaches the last bar."
          badSign={
            isLender
              ? "Costs and bad loans leave little for the last bar."
              : "Interest takes a big bite, or the profit comes from one-offs."
          }
        >
          <MoneyFlow
            period={selected}
            currency={currency}
            isLender={isLender}
          />
        </ChartCard>

        <ChartCard
          title="Profit margin"
          description={`The share of its ${salesWord} that it keeps`}
          goodSign="The line is steady or climbing."
          badSign="The line falls year after year: costs are catching up."
        >
          <ChartFrame>
            <PeriodChart
              {...selection}
              label="Profit margin over time"
              type="lines"
              rows={periods.map((period) => ({
                key: period.key,
                operating: getRatio(period.operatingProfit, period.revenue),
                profit: getRatio(period.netProfit, period.revenue),
              }))}
              series={[
                ...(isLender
                  ? []
                  : [
                      {
                        key: "operating",
                        label: "Before interest and tax",
                        color: COLORS.operating,
                      },
                    ]),
                { key: "profit", label: "Final profit", color: COLORS.profit },
              ]}
              formatValue={formatPercent}
              formatTick={formatPercent}
            />
          </ChartFrame>
        </ChartCard>

        {isLender ? null : (
          <>
            <ChartCard
              title="Profit and cash"
              description="Whether the profit on paper arrived as money in the bank"
              goodSign="Cash matches profit, or beats it."
              badSign="Cash trails profit for years. Customers may not be paying."
            >
              {renderAmounts(
                "Profit and cash from the business over time",
                periods.map(({ key, netProfit, operatingCashFlow }) => ({
                  key,
                  profit: netProfit,
                  cash: operatingCashFlow,
                })),
                [
                  { key: "profit", label: "Profit", color: COLORS.profit },
                  {
                    key: "cash",
                    label: "Cash from the business",
                    color: COLORS.cash,
                  },
                ]
              )}
            </ChartCard>
            <ChartCard
              title="Loans and cash"
              description="What it has to pay back, and what it has in the bank"
              goodSign="Cash is above loans, or loans are shrinking."
              badSign="Loans keep growing while cash runs down."
            >
              {renderAmounts(
                "Loans and cash over time",
                periods.map(({ key, debt, cash }) => ({ key, debt, cash })),
                [
                  { key: "debt", label: "Loans", color: COLORS.debt },
                  { key: "cash", label: "Cash", color: COLORS.cash },
                ]
              )}
            </ChartCard>
          </>
        )}

        <ChartCard
          title="What it owns and owes"
          description={`If it had settled everything at the end of ${formatMonth(selected.key)}`}
          goodSign="Plenty is left for the owners."
          badSign="Little is left, or there's a shortfall."
        >
          <Balance period={selected} currency={currency} isLender={isLender} />
        </ChartCard>
      </div>

      <StatementTable
        periods={periods}
        selectedKey={selected.key}
        currency={currency}
        isLender={isLender}
        formatPeriod={formatPeriod}
      />

      <p className="max-w-prose text-xs leading-relaxed text-pretty text-muted-foreground">
        {currency === "INR"
          ? "Cr is a crore, or 10 million. L Cr is a lakh crore, or a trillion. "
          : `This company reports in ${currency}. `}
        {derived.length > 0
          ? `Yahoo Finance leaves out ${derived.map(({ key }) => formatPeriod(key)).join(" and ")}, so that's worked out from the full year. `
          : null}
        Yahoo Finance decides what counts as a one-off, and its figures can
        differ slightly from the company&apos;s own.
      </p>
    </section>
  )
}

/** Takes up the rest of its card, as tall as the neighbor makes it. */
function ChartFrame({ children }: { children: React.ReactNode }) {
  return <div className="relative min-h-72 flex-1">{children}</div>
}

function ChartCard({
  title,
  description,
  goodSign,
  badSign,
  children,
}: {
  title: string
  description: string
  /** What to look for in the chart. */
  goodSign: string
  badSign: string
  children: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription className="text-pretty">{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">{children}</CardContent>
      <CardFooter className="border-t">
        <dl className="grid w-full gap-x-6 gap-y-2 sm:grid-cols-2">
          <Sign label="Good sign" Icon={CircleCheckIcon} color="text-gain">
            {goodSign}
          </Sign>
          <Sign label="Warning sign" Icon={EyeIcon} color="text-warning">
            {badSign}
          </Sign>
        </dl>
      </CardFooter>
    </Card>
  )
}

function Sign({
  label,
  Icon,
  color,
  children,
}: {
  label: string
  Icon: LucideIcon
  color: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="flex items-center gap-1.5 font-medium">
        <Icon aria-hidden className={cn("size-4 shrink-0", color)} />
        {label}
      </dt>
      <dd className="text-pretty text-muted-foreground">{children}</dd>
    </div>
  )
}

export function FinancialResultsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="[--shimmer:var(--background)]">
        <Loading label="results" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <span className="text-2xl">
              <TextSkeleton className="w-80" />
            </span>
            <div className="flex flex-wrap gap-3">
              <Skeleton className="h-9 w-48" />
              <Skeleton className="h-9 w-72 max-w-full" />
            </div>
          </div>
          <TextSkeleton className="w-136" />
        </Loading>
      </div>
      <KeyFiguresSkeleton />
      <div className="grid gap-4 lg:grid-cols-2">
        {["w-44", "w-56"].map((className) => (
          <Card key={className} size="sm">
            <CardContent>
              <Loading label="chart" className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                  <span className="text-lg">
                    <TextSkeleton className={className} />
                  </span>
                  <TextSkeleton className="w-80" />
                </div>
                <ChartSkeleton bars={10} className="h-100" />
                <div className="grid gap-x-6 gap-y-2 pt-5 sm:grid-cols-2">
                  <ParagraphSkeleton lines={3} />
                  <ParagraphSkeleton lines={3} />
                </div>
              </Loading>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
