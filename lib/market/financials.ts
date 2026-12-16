import type { YahooTimeseries } from "@/lib/yahoo/types"

import type {
  FinancialPeriod,
  Financials,
  Frequency,
  StockProfile,
} from "./types"

type Field = Exclude<keyof FinancialPeriod, "key" | "isDerived">

/** Yahoo's name for each figure. */
const FIELDS: Record<Field, string> = {
  revenue: "OperatingRevenue",
  costOfRevenue: "CostOfRevenue",
  operatingProfit: "OperatingIncome",
  ebit: "EBIT",
  interestExpense: "InterestExpense",
  pretaxProfit: "PretaxIncome",
  tax: "TaxProvision",
  netProfit: "NetIncome",
  underlyingProfit: "NormalizedIncome",
  oneOffs: "TotalUnusualItems",

  operatingCashFlow: "OperatingCashFlow",
  freeCashFlow: "FreeCashFlow",
  dividendsPaid: "CashDividendsPaid",

  totalAssets: "TotalAssets",
  totalLiabilities: "TotalLiabilitiesNetMinorityInterest",
  equity: "StockholdersEquity",
  debt: "TotalDebt",
  cash: "CashCashEquivalentsAndShortTermInvestments",
  currentAssets: "CurrentAssets",
  currentLiabilities: "CurrentLiabilities",
  receivables: "AccountsReceivable",
  shares: "OrdinarySharesNumber",
}
const FIELD_NAMES = Object.keys(FIELDS) as Field[]

/** Add up over a year, unlike the balance sheet. */
const FLOWS: Field[] = [
  "revenue",
  "costOfRevenue",
  "operatingProfit",
  "ebit",
  "interestExpense",
  "pretaxProfit",
  "tax",
  "netProfit",
  "underlyingProfit",
  "oneOffs",
  "operatingCashFlow",
  "freeCashFlow",
  "dividendsPaid",
]

const FREQUENCIES: Frequency[] = ["annual", "quarterly"]
const MONTHS_IN: Record<Frequency, number> = { annual: 12, quarterly: 3 }

export const TIMESERIES_TYPES = FREQUENCIES.flatMap((frequency) =>
  Object.values(FIELDS).map((name) => `${frequency}${name}`)
)

export function toFinancialPeriods(timeseries: YahooTimeseries[]) {
  let currency: string | null = null
  const periods = {
    annual: new Map<string, FinancialPeriod>(),
    quarterly: new Map<string, FinancialPeriod>(),
  }
  const byType = new Map(
    timeseries.map((series) => [series.meta.type?.[0], series])
  )

  for (const frequency of FREQUENCIES) {
    for (const field of FIELD_NAMES) {
      const type = `${frequency}${FIELDS[field]}`
      const entries = byType.get(type)?.[type]
      if (!Array.isArray(entries)) continue

      for (const entry of entries) {
        const value = entry?.reportedValue?.raw
        if (typeof value !== "number") continue

        const key = entry.asOfDate.slice(0, 7)
        const period = periods[frequency].get(key) ?? createPeriod(key)
        // Yahoo counts what's paid out as negative.
        period[field] = field === "dividendsPaid" ? Math.abs(value) : value
        periods[frequency].set(key, period)
        currency ??= entry.currencyCode ?? null
      }
    }
  }

  deriveQuarters(periods.annual, periods.quarterly)

  return {
    currency,
    annual: toTimeline(periods.annual, "annual"),
    quarterly: toTimeline(periods.quarterly, "quarterly"),
  }
}

function createPeriod(key: string): FinancialPeriod {
  const values = Object.fromEntries(FIELD_NAMES.map((field) => [field, null]))
  return { key, isDerived: false, ...(values as Record<Field, null>) }
}

/**
 * Yahoo often skips a quarter in the middle. When it has the full year and the
 * other three, what's left is the missing one.
 */
function deriveQuarters(
  annual: Map<string, FinancialPeriod>,
  quarterly: Map<string, FinancialPeriod>
) {
  for (const year of annual.values()) {
    const keys = [0, 3, 6, 9].map((months) => shiftMonths(year.key, -months))
    const missing = keys.filter((key) => !hasResults(quarterly.get(key)))
    if (missing.length !== 1) continue

    const [key] = missing
    const others = keys
      .filter((other) => other !== key)
      .map((other) => quarterly.get(other)!)
    const period = quarterly.get(key) ?? createPeriod(key)

    for (const field of FLOWS) {
      const values = [year[field], ...others.map((other) => other[field])]
      if (period[field] !== null || !values.every((value) => value !== null)) {
        continue
      }
      const [total, ...parts] = values
      period[field] = parts.reduce((rest, part) => rest - part, total)
    }
    // Quarters can come from narrower accounts than the year does, leaving
    // out subsidiaries. The remainder is meaningless then.
    const typical = others.reduce((sum, { revenue }) => sum + revenue!, 0) / 3
    if (
      period.revenue === null ||
      period.revenue < typical / 2 ||
      period.revenue > typical * 2
    ) {
      continue
    }
    quarterly.set(key, { ...period, isDerived: true })
  }
}

function hasResults(period: FinancialPeriod | undefined) {
  return period !== undefined && period.revenue !== null
}

/** Sorts the periods and fills gaps, so that charts space them evenly. */
function toTimeline(
  periods: Map<string, FinancialPeriod>,
  frequency: Frequency
) {
  const keys = [...periods.keys()].sort()
  // Some balance sheets go back further than the results do.
  const first = keys.find((key) => hasResults(periods.get(key)))
  const last = keys.at(-1)
  if (!first || !last) return []

  const timeline: FinancialPeriod[] = []
  let next = first
  for (const key of keys) {
    if (key < first) continue
    // Half a period of leeway, since companies can move the end of their year.
    while (shiftMonths(next, MONTHS_IN[frequency] / 2) < key) {
      timeline.push(createPeriod(next))
      next = shiftMonths(next, MONTHS_IN[frequency])
    }
    timeline.push(periods.get(key)!)
    next = shiftMonths(key, MONTHS_IN[frequency])
  }
  return timeline
}

/** `shiftMonths("2026-03", -3)` → `2025-12` */
export function shiftMonths(key: string, months: number) {
  const [year, month] = key.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1 + months)).toISOString().slice(0, 7)
}

/** The same period a year earlier, if it was reported. */
export function getYearEarlier(
  periods: FinancialPeriod[],
  period: FinancialPeriod
) {
  const key = shiftMonths(period.key, -12)
  return periods.find((other) => other.key === key && hasResults(other)) ?? null
}

/** The latest period with results, rather than just a balance sheet. */
export function getLatest(periods: FinancialPeriod[]) {
  return periods.findLast(hasResults) ?? null
}

/** A fraction, or `null` when there's no meaningful base to grow from. */
export function getGrowth(value: number | null, base: number | null) {
  return value === null || base === null || base <= 0
    ? null
    : (value - base) / base
}

/** A fraction, or `null` when there's nothing to divide by. */
export function getRatio(value: number | null, total: number | null) {
  return value === null || total === null || total <= 0 ? null : value / total
}

const LENDING_INDUSTRIES =
  /^(banks|credit services|mortgage|insurance(?! brokers)|financial conglomerates|capital markets)/i

/** Whether money itself is what the company trades in. */
export function isLender(
  profile: StockProfile | null,
  latest: FinancialPeriod | null
) {
  if (profile?.sector !== "Financial Services") return false
  // Some lenders are filed under asset management. Their loans give them away.
  const hasHeavyDebt = (latest?.debt ?? 0) > (latest?.revenue ?? Infinity)
  return hasHeavyDebt || LENDING_INDUSTRIES.test(profile.industry ?? "")
}

export interface ProfitHistory {
  /** Yearly growth, as a fraction. */
  growth: number
  years: number
}

/**
 * How fast profit grew a year, from the first year on record to the latest.
 * `null` if either was a loss, which leaves nothing to grow from.
 */
export function getProfitHistory({ annual }: Financials): ProfitHistory | null {
  const years = annual.filter(({ netProfit }) => netProfit !== null)
  const first = years.at(0)
  const last = years.at(-1)
  if (!first || !last) return null
  if (first.netProfit! <= 0 || last.netProfit! <= 0) return null

  const count = Number(last.key.slice(0, 4)) - Number(first.key.slice(0, 4))
  if (count < 1) return null
  return {
    growth: (last.netProfit! / first.netProfit!) ** (1 / count) - 1,
    years: count,
  }
}
