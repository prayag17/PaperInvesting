import {
  formatAmount,
  formatMonth,
  formatOutOfHundred,
  formatPercent as formatExactPercent,
  formatTimes,
} from "@/lib/format"

import { getGrowth, getRatio } from "./financials"
import type { FinancialPeriod } from "./types"

/*
 * Each chart lists a good sign and a warning sign to look for. These read the
 * figures to say which of the two the chart actually shows, up to the period
 * picked. The limits match the health check's where the two overlap.
 */

export type SignStatus = "good" | "watch" | "neither"

export interface ChartReading {
  status: SignStatus
  /** The figures behind it, in a sentence. */
  text: string
}

export interface ReadingContext {
  /** Oldest first, as the charts show them. */
  periods: FinancialPeriod[]
  selected: FinancialPeriod
  isLender: boolean
  currency: string
  /** `year` or `quarter`. */
  periodName: string
  /** As it reads in a sentence. */
  describePeriod: (key: string) => string
}

/** Changes smaller than this are noise. */
const STEADY = 0.02

/** Margins at or above this leave a good part for the last bar. */
const GOOD_MARGIN = 0.1
const THIN_MARGIN = 0.05

/** Interest above this share of the operating profit is a big bite. */
const HEAVY_INTEREST = 0.5
/** Other income and one-offs above this share of the profit before tax. */
const HEAVY_OTHER_INCOME = 1 / 3

/** Cash at or above this share of the profit matches it. */
const CASH_MATCHES = 0.9
const CASH_TRAILS = 0.6

/** What's left for the owners, as a share of what it owns. */
const EQUITY_SHARE = {
  // Borrowing and lending is their trade, so they run on far less.
  lender: { plenty: 0.1, little: 0.06 },
  other: { plenty: 0.3, little: 0.15 },
}

/** A decimal is plenty in a sentence: `4.6%` */
function formatPercent(value: number) {
  return formatExactPercent(Math.round(value * 1000) / 1000)
}

/** `grew 12%`, `fell 8%`, `held steady` */
function describeChange(growth: number) {
  if (growth > 2) return `grew to ${formatTimes(growth + 1)} what it was`
  if (growth > STEADY) return `grew ${formatPercent(growth)}`
  if (growth < -STEADY) return `fell ${formatPercent(-growth)}`
  return "held steady"
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

/**
 * The earliest period to compare the picked one with. Quarters only compare
 * with the same quarter of an earlier year, since many businesses are seasonal.
 */
function findStart(
  { periods, selected }: ReadingContext,
  has: (period: FinancialPeriod) => boolean
) {
  const month = selected.key.slice(5)
  return (
    periods.find(
      (period) =>
        period.key < selected.key &&
        period.key.slice(5) === month &&
        has(period)
    ) ?? null
  )
}

export function readSalesAndProfit(context: ReadingContext) {
  const { selected, isLender, currency, describePeriod } = context
  const { revenue, netProfit } = selected
  if (revenue === null || netProfit === null) return null
  const amount = (value: number) => formatAmount(value, currency)

  if (netProfit < 0) {
    return reading(
      "watch",
      `It made a loss of ${amount(-netProfit)} in ${describePeriod(selected.key)}.`
    )
  }

  const start = findStart(
    context,
    (period) => period.revenue !== null && period.netProfit !== null
  )
  if (!start) return null
  const since = `Since ${describePeriod(start.key)}`
  if (start.netProfit! <= 0) {
    return reading(
      "good",
      `${since}, it went from a loss to a profit of ${amount(netProfit)}.`
    )
  }

  const salesGrowth = getGrowth(revenue, start.revenue)
  const profitGrowth = getGrowth(netProfit, start.netProfit)
  if (salesGrowth === null || profitGrowth === null) return null

  const text = `${since}, ${isLender ? "income" : "sales"} ${describeChange(salesGrowth)} and profit ${describeChange(profitGrowth)}.`
  // Keeping pace: its share of each sale didn't slip by more than a tenth.
  const keepsPace = 1 + profitGrowth >= (1 + salesGrowth) * 0.9

  if (salesGrowth < -STEADY || !keepsPace) return reading("watch", text)
  if (salesGrowth > STEADY && profitGrowth > STEADY) {
    return reading("good", text)
  }
  return reading("neither", text)
}

export function readMoneyFlow({
  selected,
  isLender,
  currency,
  describePeriod,
}: ReadingContext) {
  const { revenue, operatingProfit, pretaxProfit, netProfit } = selected
  // The same figures the chart needs to draw.
  if (!revenue || revenue < 0 || pretaxProfit === null || netProfit === null) {
    return null
  }
  const hundred = formatOutOfHundred(100, currency)
  const margin = (netProfit / revenue) * 100
  const when = describePeriod(selected.key)

  if (netProfit < 0) {
    return reading(
      "watch",
      `It lost ${formatOutOfHundred(-margin, currency)} on every ${hundred} of ${isLender ? "income" : "sales"} in ${when}.`
    )
  }

  const kept = `${formatOutOfHundred(margin, currency)} of every ${hundred} reached the last bar`
  if (!isLender && operatingProfit !== null) {
    if (operatingProfit <= 0) {
      return reading(
        "watch",
        `Running the business didn't make money in ${when}. The ${formatOutOfHundred(margin, currency)} that reached the last bar came from other income and one-offs.`
      )
    }
    const interest = selected.interestExpense ?? 0
    if (interest > operatingProfit * HEAVY_INTEREST) {
      return reading(
        "watch",
        `Interest took ${formatPercent(interest / operatingProfit)} of what it earned before interest and tax, and ${kept}.`
      )
    }
    const otherIncome = pretaxProfit - operatingProfit + interest
    if (pretaxProfit > 0 && otherIncome > pretaxProfit * HEAVY_OTHER_INCOME) {
      return reading(
        "watch",
        `${formatPercent(otherIncome / pretaxProfit)} of the profit before tax came from other income and one-offs. ${capitalize(kept)}.`
      )
    }
  }

  const share = margin / 100
  if (share >= GOOD_MARGIN) return reading("good", `${capitalize(kept)}.`)
  if (share < THIN_MARGIN) return reading("watch", `Only ${kept}.`)
  return reading("neither", `${capitalize(kept)}, a thin share.`)
}

export function readMargin(context: ReadingContext) {
  const { selected, isLender, describePeriod } = context
  const getMargin = (period: FinancialPeriod) => {
    const value = getRatio(
      isLender ? period.netProfit : period.operatingProfit,
      period.revenue
    )
    // Above 1 it lives off investments, not sales.
    return value === null || value > 1 ? null : value
  }

  const now = getMargin(selected)
  if (now === null) return null
  const line = isLender ? "The line" : "The line before interest and tax"
  if (now < 0) {
    return reading(
      "watch",
      `${line} is below zero in ${describePeriod(selected.key)}.`
    )
  }

  const start = findStart(context, (period) => getMargin(period) !== null)
  if (!start) return null
  const before = getMargin(start)!
  const text = `${line} went from ${formatPercent(before)} in ${describePeriod(start.key)} to ${formatPercent(now)}.`

  if (now >= before - 0.01) return reading("good", text)
  if (before - now > 0.03 && now < before * 0.85) return reading("watch", text)
  return reading("neither", `${text} A small slip.`)
}

export function readProfitAndCash(context: ReadingContext) {
  const { periods, selected, currency, periodName, describePeriod } = context
  const amount = (value: number) => formatAmount(value, currency)

  if (selected.operatingCashFlow !== null && selected.operatingCashFlow < 0) {
    return reading(
      "watch",
      `Running the business used up ${amount(-selected.operatingCashFlow)} in ${describePeriod(selected.key)}.`
    )
  }

  const shown = periods.filter(
    ({ key, netProfit, operatingCashFlow }) =>
      key <= selected.key && netProfit !== null && operatingCashFlow !== null
  )
  if (shown.length === 0) return null
  const profit = shown.reduce((sum, { netProfit }) => sum + netProfit!, 0)
  const cash = shown.reduce(
    (sum, { operatingCashFlow }) => sum + operatingCashFlow!,
    0
  )
  const over = ` over ${plural(shown.length, periodName)}`

  if (profit <= 0) {
    return cash > 0
      ? reading(
          "good",
          `It brought in ${amount(cash)} in cash despite ${amount(-profit)} in losses${over}.`
        )
      : null
  }

  const text = `${amount(cash)} in cash against ${amount(profit)} in profit${over}.`
  const conversion = cash / profit
  if (conversion >= CASH_MATCHES) return reading("good", text)
  if (conversion < CASH_TRAILS) return reading("watch", text)
  return reading("neither", `${text} Close, but a little short.`)
}

export function readLoansAndCash(context: ReadingContext) {
  const { selected, currency, describePeriod } = context
  const { debt, cash } = selected
  if (debt === null) return null
  const amount = (value: number) => formatAmount(value, currency)
  const end = `at the end of ${formatMonth(selected.key)}`

  if (cash !== null && cash >= debt) {
    return reading(
      "good",
      `${amount(cash)} in cash against ${amount(debt)} in loans ${end}.`
    )
  }

  const above =
    cash === null
      ? `${amount(debt)} in loans ${end}.`
      : `Loans of ${amount(debt)} are above its ${amount(cash)} in cash ${end}.`
  const start = findStart(context, (period) => period.debt !== null)
  if (!start) return reading("neither", above)

  const since = `since ${describePeriod(start.key)}`
  const debtGrowth = getGrowth(debt, start.debt)
  if (debtGrowth !== null && debtGrowth < -STEADY) {
    return reading(
      "good",
      `${above} But loans ${describeChange(debtGrowth)} ${since}.`
    )
  }

  const cashGrowth = getGrowth(cash, start.cash)
  const debtGrew = debtGrowth === null ? debt > 0 : debtGrowth > STEADY
  const changes = [
    debtGrowth === null ? null : `loans ${describeChange(debtGrowth)}`,
    cashGrowth === null ? null : `cash ${describeChange(cashGrowth)}`,
  ].filter((change) => change !== null)
  const trend =
    changes.length > 0
      ? ` ${capitalize(since)}, ${changes.join(" while ")}.`
      : ""

  if (debtGrew && cashGrowth !== null && cashGrowth < -STEADY) {
    return reading("watch", `${above}${trend}`)
  }
  return reading("neither", `${above}${trend}`)
}

export function readBalance({ selected, isLender, currency }: ReadingContext) {
  const { totalAssets, totalLiabilities } = selected
  if (totalAssets === null || totalLiabilities === null || totalAssets <= 0) {
    return null
  }
  const amount = (value: number) => formatAmount(value, currency)
  const left = totalAssets - totalLiabilities
  if (left < 0) {
    return reading("watch", `It owes ${amount(-left)} more than it owns.`)
  }

  const share = left / totalAssets
  const { plenty, little } = EQUITY_SHARE[isLender ? "lender" : "other"]
  const text = `${amount(left)} is left for the owners, ${formatPercent(share)} of everything it owns.`
  if (share >= plenty) return reading("good", text)
  if (share < little) return reading("watch", text)
  return reading("neither", text)
}

/** The limits the signs on each chart name, so the two always agree. */
export function describeEquityShare(isLender: boolean) {
  const { plenty, little } = EQUITY_SHARE[isLender ? "lender" : "other"]
  return { plenty: formatPercent(plenty), little: formatPercent(little) }
}

export function describeMarginLimits(currency: string) {
  return {
    good: formatOutOfHundred(GOOD_MARGIN * 100, currency),
    thin: formatOutOfHundred(THIN_MARGIN * 100, currency),
    hundred: formatOutOfHundred(100, currency),
  }
}

function reading(status: SignStatus, text: string): ChartReading {
  return { status, text }
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
