import { Fragment } from "react"

import { Term } from "@/components/term"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatAmount, formatPercent } from "@/lib/format"
import { getRatio } from "@/lib/market/financials"
import type { TermId } from "@/lib/market/glossary"
import type { FinancialPeriod } from "@/lib/market/types"
import { cn } from "@/lib/utils"

interface Row {
  label: string
  term: TermId
  /** What it means, and what an accountant would call it. */
  explanation: string
  getValue: (period: FinancialPeriod) => number | null
  isPercent?: boolean
  /** Says little about a lender, so it's left out for them. */
  isForOthers?: boolean
}

function getGroups(isLender: boolean): { title: string; rows: Row[] }[] {
  const sales = isLender ? "income" : "sales"
  return [
    {
      title: "Results",
      rows: [
        isLender
          ? {
              label: "Income",
              term: "lenderIncome",
              explanation: "What it earned from lending, fees and investments.",
              getValue: (period) => period.revenue,
            }
          : {
              label: "Sales",
              term: "revenue",
              explanation: "What customers were billed. Also called revenue.",
              getValue: (period) => period.revenue,
            },
        {
          label: "Operating profit",
          term: "operatingProfit",
          explanation: "Left after running costs, before interest and tax.",
          getValue: (period) => period.operatingProfit,
          isForOthers: true,
        },
        {
          label: "Interest",
          term: "interest",
          explanation: "What its loans cost.",
          getValue: (period) => period.interestExpense,
          isForOthers: true,
        },
        {
          label: "Tax",
          term: "tax",
          explanation: "What goes to the government.",
          getValue: (period) => period.tax,
        },
        {
          label: "Profit",
          term: "netProfit",
          explanation: "What's left for shareholders. Also called net income.",
          getValue: (period) => period.netProfit,
        },
        {
          label: "Profit without one-offs",
          term: "underlyingProfit",
          explanation: "Leaves out gains and losses that may not repeat.",
          getValue: (period) => period.underlyingProfit,
        },
        {
          label: "Profit margin",
          term: "netMargin",
          explanation: `Profit as a share of ${sales}.`,
          getValue: (period) => getRatio(period.netProfit, period.revenue),
          isPercent: true,
        },
      ],
    },
    {
      title: "Cash",
      rows: [
        {
          label: "Cash from the business",
          term: "operatingCashFlow",
          explanation: "What everyday trade brought in, after paying bills.",
          getValue: (period) => period.operatingCashFlow,
          isForOthers: true,
        },
        {
          label: "Cash left after investing",
          term: "freeCashFlow",
          explanation:
            "After buying equipment too. Also called free cash flow.",
          getValue: (period) => period.freeCashFlow,
          isForOthers: true,
        },
        {
          label: "Dividends paid",
          term: "dividendsPaid",
          explanation: "Cash handed to shareholders.",
          getValue: (period) => period.dividendsPaid,
        },
      ],
    },
    {
      title: "Balance sheet",
      rows: [
        {
          label: "Everything it owns",
          term: "totalAssets",
          explanation: "Cash, buildings, stock and so on. Also called assets.",
          getValue: (period) => period.totalAssets,
        },
        {
          label: "Everything it owes",
          term: "totalLiabilities",
          explanation: "Loans, unpaid bills, taxes. Also called liabilities.",
          getValue: (period) => period.totalLiabilities,
        },
        {
          label: "Loans",
          term: "debt",
          explanation: "The part of it that was borrowed. Also called debt.",
          getValue: (period) => period.debt,
        },
        {
          label: "Cash",
          term: "cash",
          explanation: "In the bank, or in investments that are quick to sell.",
          getValue: (period) => period.cash,
          isForOthers: true,
        },
        {
          label: "Shareholders' money",
          term: "equity",
          explanation: "What they put in and profits kept. Also called equity.",
          getValue: (period) => period.equity,
        },
      ],
    },
  ]
}

/** Every figure behind the charts, with what it means. */
export function StatementTable({
  periods,
  selectedKey,
  currency,
  isLender,
  formatPeriod,
}: {
  periods: FinancialPeriod[]
  selectedKey: string
  currency: string
  isLender: boolean
  formatPeriod: (key: string) => string
}) {
  const groups = getGroups(isLender)
    .map(({ title, rows }) => ({
      title,
      rows: rows.filter(
        (row) =>
          !(isLender && row.isForOthers) &&
          periods.some((period) => row.getValue(period) !== null)
      ),
    }))
    .filter(({ rows }) => rows.length > 0)

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>All the numbers</CardTitle>
        <CardDescription>
          The figures behind the charts, and what each one means
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-card pl-0">
                <span className="sr-only">Figure</span>
              </TableHead>
              {periods.map(({ key }) => (
                <TableHead
                  key={key}
                  scope="col"
                  className={cn(
                    "text-right tracking-normal normal-case",
                    key === selectedKey && "bg-muted/60 text-foreground"
                  )}
                >
                  {formatPeriod(key)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map(({ title, rows }) => (
              <Fragment key={title}>
                <TableRow className="hover:bg-transparent">
                  <TableHead
                    scope="colgroup"
                    colSpan={periods.length + 1}
                    className="h-auto pt-6 pb-2 pl-0 text-foreground"
                  >
                    {title}
                  </TableHead>
                </TableRow>
                {rows.map(
                  ({ label, term, explanation, getValue, isPercent }) => (
                    <TableRow key={label} className="hover:bg-transparent">
                      <TableHead
                        scope="row"
                        className="sticky left-0 h-auto min-w-36 bg-card py-3 pl-0 text-sm tracking-normal whitespace-normal normal-case sm:min-w-72"
                      >
                        <Term id={term} className="block text-foreground">
                          {label}
                        </Term>
                        <span className="hidden font-normal sm:block">
                          {explanation}
                        </span>
                      </TableHead>
                      {periods.map((period) => {
                        const value = getValue(period)
                        return (
                          <TableCell
                            key={period.key}
                            className={cn(
                              "text-right tabular-nums",
                              period.key === selectedKey &&
                                "bg-muted/60 font-medium"
                            )}
                          >
                            {isPercent
                              ? formatPercent(value)
                              : formatAmount(value, currency)}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  )
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
