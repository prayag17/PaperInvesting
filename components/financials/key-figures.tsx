import { Loading, TextSkeleton } from "@/components/loading"
import { PriceChange } from "@/components/price-change"
import { Term } from "@/components/term"
import { Card, CardContent } from "@/components/ui/card"
import { formatAmount, formatPercent } from "@/lib/format"
import { getGrowth, getRatio } from "@/lib/market/financials"
import type { TermId } from "@/lib/market/glossary"
import type { FinancialPeriod } from "@/lib/market/types"

/** The selected period at a glance, against the same one a year earlier. */
export function KeyFigures({
  period,
  yearBefore,
  currency,
  isLender,
}: {
  period: FinancialPeriod
  yearBefore: FinancialPeriod | null
  currency: string
  isLender: boolean
}) {
  const amount = (value: number | null) => formatAmount(value, currency)
  const compare = (
    field: "revenue" | "netProfit" | "freeCashFlow" | "debt" | "equity"
  ) => ({
    value: amount(period[field]),
    note: (
      <Comparison
        value={period[field]}
        before={yearBefore?.[field] ?? null}
        currency={currency}
        // More debt isn't good or bad in itself.
        isNeutral={field === "debt"}
      />
    ),
  })

  const margin = getRatio(period.netProfit, period.revenue)
  const figures: {
    label: string
    term: TermId
    raw?: number | null
    value: string
    note: React.ReactNode
  }[] = [
    {
      label: isLender ? "Income" : "Sales",
      term: isLender ? "lenderIncome" : "revenue",
      ...compare("revenue"),
    },
    { label: "Profit", term: "netProfit", ...compare("netProfit") },
    ...(isLender
      ? [
          {
            label: "Profit margin",
            term: "netMargin" as const,
            raw: margin,
            value: formatPercent(margin),
            note: "of its income",
          },
          {
            label: "Shareholders' money",
            term: "equity" as const,
            ...compare("equity"),
          },
        ]
      : [
          {
            label: "Cash left after investing",
            term: "freeCashFlow" as const,
            ...compare("freeCashFlow"),
          },
          { label: "Loans", term: "debt" as const, ...compare("debt") },
        ]),
  ]

  return (
    <Card size="sm">
      <CardContent>
        <dl className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {figures.map(({ label, term, raw, value, note }) => (
            <div key={label} className="flex flex-col gap-1">
              <dt className="text-muted-foreground">
                <Term id={term} value={raw}>
                  {label}
                </Term>
              </dt>
              <dd className="flex flex-col gap-1">
                <span className="text-2xl font-semibold tracking-tight">
                  {value}
                </span>
                <span className="text-muted-foreground">{note}</span>
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

function Comparison({
  value,
  before,
  currency,
  isNeutral,
}: {
  value: number | null
  before: number | null
  currency: string
  isNeutral: boolean
}) {
  if (value === null) return "Not reported"
  if (before === null) return "No figure a year earlier"

  const growth = getGrowth(value, before)
  // A percentage of a loss would only confuse.
  if (growth === null) return `${formatAmount(before, currency)} a year earlier`

  return (
    <>
      <PriceChange
        changePercent={growth * 100}
        className={isNeutral ? "text-foreground" : undefined}
      />{" "}
      in a year
    </>
  )
}

export function KeyFiguresSkeleton() {
  return (
    <Card size="sm">
      <CardContent>
        <Loading
          label="key figures"
          className="grid grid-cols-2 gap-6 lg:grid-cols-4"
        >
          {["w-12", "w-14", "w-44", "w-16"].map((className) => (
            <div key={className} className="flex flex-col gap-1">
              <TextSkeleton className={className} />
              <span className="text-2xl">
                <TextSkeleton className="w-36" />
              </span>
              <TextSkeleton className="w-28" />
            </div>
          ))}
        </Loading>
      </CardContent>
    </Card>
  )
}
