import { formatAmount } from "@/lib/format"
import type { FinancialPeriod } from "@/lib/market/types"

import { Waterfall } from "./waterfall"

const TOTAL_COLOR = "color-mix(in oklab, var(--foreground) 65%, var(--card))"

/** What would be left if the company settled everything it owes. */
export function Balance({
  period,
  currency,
  isLender,
}: {
  period: FinancialPeriod
  currency: string
  isLender: boolean
}) {
  const { totalAssets, totalLiabilities, debt } = period
  if (totalAssets === null || totalLiabilities === null) {
    return (
      <p className="text-muted-foreground">
        There&apos;s no balance sheet for this period. Many companies publish
        one only every six months.
      </p>
    )
  }

  const loans = Math.min(debt ?? 0, totalLiabilities)
  const left = totalAssets - totalLiabilities
  const display = (amount: number) => formatAmount(amount, currency)

  return (
    <Waterfall
      legend={{
        left: "What's left of what it owns",
        taken: "Taken by that step",
      }}
      formatLeft={(value) => `${display(value)} left`}
      steps={[
        {
          label: "Everything it owns",
          term: "totalAssets",
          type: "total",
          value: totalAssets,
          color: TOTAL_COLOR,
          display: display(totalAssets),
        },
        {
          label: "Loans",
          term: "debt",
          type: "change",
          value: -loans,
          color: "var(--chart-4)",
          display: display(-loans),
        },
        {
          label: isLender
            ? "Deposits, claims and other dues"
            : "Suppliers, taxes and other dues",
          term: "totalLiabilities",
          type: "change",
          value: loans - totalLiabilities,
          color: "var(--chart-5)",
          display: display(loans - totalLiabilities),
        },
        {
          label: left < 0 ? "Shortfall" : "Left for the owners",
          term: "equity",
          type: "total",
          value: left,
          color: TOTAL_COLOR,
          display: display(left),
        },
      ]}
    />
  )
}
