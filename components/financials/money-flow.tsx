import { formatAmount, formatOutOfHundred } from "@/lib/format"
import type { TermId } from "@/lib/market/glossary"
import type { FinancialPeriod } from "@/lib/market/types"

import { Waterfall, type WaterfallStep } from "./waterfall"

/** Below this, out of every 100, a step would read as zero. */
const NEGLIGIBLE = 0.05

/** Follows sales down to profit, as parts of every 100 that came in. */
export function MoneyFlow({
  period,
  currency,
  isLender,
}: {
  period: FinancialPeriod
  currency: string
  isLender: boolean
}) {
  const steps = getSteps(period, isLender)
  if (!steps) {
    return (
      <p className="text-muted-foreground">
        The full results for this period aren&apos;t available.
      </p>
    )
  }

  const revenue = period.revenue!
  const hundred = formatOutOfHundred(100, currency)
  return (
    <Waterfall
      legend={{
        left: `What's left of the ${hundred}`,
        taken: "Taken by that step",
        added: "Added by that step",
      }}
      formatLeft={(value) => `${formatOutOfHundred(value, currency)} left`}
      steps={steps.flatMap(({ amount, ...step }) => {
        const value = (amount / revenue) * 100
        if (step.type === "change" && Math.abs(value) < NEGLIGIBLE) return []
        const display = formatOutOfHundred(value, currency)
        return [
          {
            ...step,
            value,
            display:
              step.type === "change" && value > 0 ? `+${display}` : display,
            note: formatAmount(amount, currency),
          },
        ]
      })}
    />
  )
}

type Step = Pick<WaterfallStep, "label" | "term" | "type" | "color"> & {
  amount: number
}

/**
 * Where a step has no figure of its own, it's whatever the figures around it
 * leave unexplained. That way they always add up to the profit.
 */
function getSteps(period: FinancialPeriod, isLender: boolean): Step[] | null {
  const { revenue, costOfRevenue, operatingProfit, pretaxProfit, netProfit } =
    period
  if (!revenue || revenue < 0 || pretaxProfit === null || netProfit === null) {
    return null
  }

  const change = (
    label: string,
    amount: number,
    term?: TermId,
    color = "var(--chart-5)"
  ): Step => ({ label, term, type: "change", amount, color })
  const steps: Step[] = [
    {
      label: isLender ? "Income" : "Sales",
      term: isLender ? "lenderIncome" : "revenue",
      type: "total",
      amount: revenue,
      color: "var(--chart-1)",
    },
  ]

  if (isLender || operatingProfit === null) {
    steps.push(
      change(
        isLender ? "Running costs, claims and bad loans" : "All costs",
        pretaxProfit - revenue,
        isLender ? "lenderCosts" : undefined
      )
    )
  } else {
    if (costOfRevenue === null) {
      steps.push(change("Running costs", operatingProfit - revenue))
    } else {
      steps.push(
        change("Cost of what it sold", -costOfRevenue, "costOfRevenue"),
        change(
          "Other running costs",
          operatingProfit - revenue + costOfRevenue,
          "operatingCosts",
          "var(--chart-6)"
        )
      )
    }
    const interest = period.interestExpense ?? 0
    steps.push(
      change("Interest on loans", -interest, "interest", "var(--chart-4)"),
      change(
        "Other income and one-offs",
        pretaxProfit - operatingProfit + interest,
        "oneOffs",
        "var(--chart-6)"
      )
    )
  }

  const tax = period.tax ?? 0
  steps.push(
    change("Tax", -tax, "tax", "var(--chart-7)"),
    change(
      "Co-owners of its subsidiaries",
      netProfit - pretaxProfit + tax,
      "coOwners"
    ),
    {
      label: netProfit < 0 ? "Loss" : "Profit for shareholders",
      term: "netProfit",
      type: "total",
      amount: netProfit,
      color: "var(--chart-2)",
    }
  )
  return steps
}
