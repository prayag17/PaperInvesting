import {
  formatAmount,
  formatDecimal,
  formatMonth,
  formatPercent as formatExactPercent,
  formatQuarter,
} from "@/lib/format"

import {
  getGrowth,
  getLatest,
  getRatio,
  getYearEarlier,
  shiftMonths,
} from "./financials"
import type { TermId } from "./glossary"
import type { FinancialPeriod, Financials } from "./types"

/*
 * Reads a company's accounts the way a careful investor would, as a set of
 * checks in plain language. The limits are common rules of thumb rather than
 * anything official, and a check that lacks the figures it needs is left out
 * instead of guessed at.
 */

export const HEALTH_AREAS = {
  growth: "Is it growing?",
  profit: "Does it make money?",
  cash: "Is the profit real cash?",
  debt: "Can it handle its debt?",
  shareholders: "Is it good to shareholders?",
} as const

export type HealthArea = keyof typeof HEALTH_AREAS

export type HealthStatus = "good" | "watch" | "serious"

export interface HealthCheck {
  id: string
  area: HealthArea
  /** What it measures, to read up on. */
  term?: TermId
  status: HealthStatus
  /** The finding in a few words. */
  title: string
  /** The figures behind it. */
  detail: string
  /** Why an investor should care. Only for warnings. */
  meaning?: string
}

export interface HealthReport {
  /** Year the checks are about, or `null` if there are only quarters. */
  year: string | null
  /** Most serious first. */
  warnings: HealthCheck[]
  strengths: HealthCheck[]
  areas: {
    area: HealthArea
    /** `null` if nothing could be checked. */
    status: HealthStatus | null
    summary: string
  }[]
}

const SEVERITY: Record<HealthStatus, number> = { serious: 0, watch: 1, good: 2 }

/** Listed companies report every quarter, within two months of its end. */
const OVERDUE_AFTER_MONTHS = 9

/** Changes smaller than this are noise. */
const STEADY = 0.02

/** A decimal is plenty in a sentence: `4.6%` */
function formatPercent(value: number) {
  return formatExactPercent(Math.round(value * 1000) / 1000)
}

function formatTimes(value: number) {
  return `${formatDecimal(Math.round(value * 10) / 10)}×`
}

/** `Profit grew 4.6%`, or `Profit grew to 10.8×` when percentages get silly. */
function describeRise(subject: string, growth: number) {
  if (growth > 2) {
    return `${subject} grew to ${formatTimes(growth + 1)} the year before`
  }
  return growth < STEADY
    ? `${subject} held steady`
    : `${subject} grew ${formatPercent(growth)}`
}

interface Context {
  financials: Financials
  /** Latest full year. */
  year: FinancialPeriod
  yearBefore: FinancialPeriod | null
  /** Every year with results, oldest first. */
  years: FinancialPeriod[]
  amount: (value: number) => string
  /** Lenders and insurers don't sell things. */
  sales: "income" | "sales"
  /** The profit is there only thanks to one-offs, so it proves nothing. */
  isProfitOneOff: boolean
}

type Check = (
  context: Context
) => Omit<HealthCheck, "id" | "area" | "term"> | null

const checkReporting: Check = ({ financials }) => {
  const latest = [
    getLatest(financials.annual)?.key,
    getLatest(financials.quarterly)?.key,
  ]
    .filter((key) => key !== undefined)
    .sort()
    .at(-1)
  if (!latest) return null

  const now = new Date(financials.fetchedAt * 1000).toISOString().slice(0, 7)
  // Yahoo lacks the quarters of some companies, banks above all, so an annual
  // report alone gets the benefit of the doubt until the next one is due.
  const hasQuarters = getLatest(financials.quarterly) !== null
  const deadline = shiftMonths(latest, hasQuarters ? OVERDUE_AFTER_MONTHS : 18)
  if (now <= deadline) return null

  return {
    status: "serious",
    title: "No recent results",
    detail: `The last results available are from ${formatMonth(latest)}.`,
    meaning:
      "Listed companies have to report every quarter. A long silence can mean trouble with auditors, lenders or regulators, and everything below is out of date. Look for newer filings on the exchange's website.",
  }
}

const checkSalesGrowth: Check = ({ year, yearBefore, financials, amount }) => {
  const growth = getGrowth(year.revenue, yearBefore?.revenue ?? null)
  if (growth === null) return null

  const subject = financials.isLender ? "Income" : "Sales"
  const detail = `${amount(yearBefore!.revenue!)} → ${amount(year.revenue!)} in a year.`
  if (growth < -STEADY) {
    return {
      status: growth < -0.2 ? "serious" : "watch",
      title: `${subject} fell ${formatPercent(-growth)}`,
      detail,
      meaning: financials.isLender
        ? "What lenders and insurers take in moves with interest rates and markets, so a small fall is common. A lasting one means the business is shrinking."
        : "Falling sales usually mean customers are leaving, prices are dropping, or the whole industry is slowing down. Profit tends to follow.",
    }
  }
  return { status: "good", title: describeRise(subject, growth), detail }
}

const checkProfitGrowth: Check = (context) => {
  const { year, yearBefore, amount, isProfitOneOff } = context
  if (isProfitOneOff || !yearBefore) return null
  if (year.netProfit === null || yearBefore.netProfit === null) return null
  // `checkProfit` already covers a loss.
  if (year.netProfit <= 0) return null

  const detail = `${amount(yearBefore.netProfit)} → ${amount(year.netProfit)} in a year.`
  const growth = getGrowth(year.netProfit, yearBefore.netProfit)
  if (growth === null) {
    return { status: "good", title: "Went from a loss to a profit", detail }
  }
  if (growth < -STEADY) {
    return {
      status: growth < -0.4 ? "serious" : "watch",
      title: `Profit fell ${formatPercent(-growth)}`,
      detail,
      meaning:
        "Over the years a share price tends to follow profit. Find out whether this is a bad year or the start of a decline.",
    }
  }
  return { status: "good", title: describeRise("Profit", growth), detail }
}

const checkLatestQuarter: Check = ({ financials, year, amount }) => {
  const quarter = getLatest(financials.quarterly)
  if (!quarter || quarter.key < year.key || quarter.netProfit === null) {
    return null
  }
  const name = formatQuarter(quarter.key)
  if (quarter.netProfit < 0) {
    return {
      status: "watch",
      title: "Lost money in the latest quarter",
      detail: `A loss of ${amount(-quarter.netProfit)} in ${name}.`,
      meaning:
        "The latest quarter is the freshest look at the business, ahead of the full-year figures.",
    }
  }

  const before = getYearEarlier(financials.quarterly, quarter)
  if (!before) return null
  const sales = getGrowth(quarter.revenue, before.revenue)
  const profit = getGrowth(quarter.netProfit, before.netProfit)
  const compared = `compared with ${formatQuarter(before.key)}.`

  if (profit !== null && profit < -0.2) {
    return {
      status: "watch",
      title: `Latest quarter's profit fell ${formatPercent(-profit)}`,
      detail: `${amount(quarter.netProfit)} in ${name}, ${compared}`,
      meaning:
        "The latest quarter is the freshest look at the business. One weak quarter happens; several in a row are a trend.",
    }
  }
  if (!financials.isLender && sales !== null && sales < -0.1) {
    return {
      status: "watch",
      title: `Latest quarter's sales fell ${formatPercent(-sales)}`,
      detail: `${amount(quarter.revenue!)} in ${name}, ${compared}`,
      meaning:
        "The latest quarter is the freshest look at the business. One weak quarter happens; several in a row are a trend.",
    }
  }
  if (profit !== null && profit > 0) {
    return {
      status: "good",
      title: describeRise("Latest quarter's profit", profit),
      detail: `${amount(quarter.netProfit)} in ${name}, ${compared}`,
    }
  }
  return null
}

const checkProfit: Check = (context) => {
  const { year, years, amount, sales, isProfitOneOff } = context
  if (year.netProfit === null || isProfitOneOff) return null

  if (year.netProfit < 0) {
    const losses = years.filter(({ netProfit }) => (netProfit ?? 0) < 0).length
    return {
      status: "serious",
      title: "Losing money",
      detail: `A loss of ${amount(-year.netProfit)} in the year${
        losses > 1 ? `, and in ${losses} of the last ${years.length} years` : ""
      }.`,
      meaning:
        "It spends more than it earns. Until that changes it lives off savings, loans or new shares, and those run out.",
    }
  }
  const margin = getRatio(year.netProfit, year.revenue)
  return {
    status: "good",
    title: "Makes a profit",
    detail:
      margin === null || margin > 1
        ? `A profit of ${amount(year.netProfit)} in the year.`
        : `A profit of ${amount(year.netProfit)}, or ${formatPercent(margin)} of ${sales}.`,
  }
}

const checkOneOffs: Check = ({ year, amount, isProfitOneOff }) => {
  const { netProfit, underlyingProfit } = year
  if (netProfit === null || netProfit <= 0 || underlyingProfit === null) {
    return null
  }
  if (isProfitOneOff) {
    return {
      status: "serious",
      title: "The profit is a one-off",
      detail: `It reported ${amount(netProfit)}, but without one-off gains ${
        underlyingProfit < 0
          ? `it would have lost ${amount(-underlyingProfit)}`
          : "there would be no profit"
      }.`,
      meaning:
        "Selling a business, a debt being written off or a tax credit can turn a loss into a profit once. The everyday business isn't making money.",
    }
  }
  const share = (netProfit - underlyingProfit) / netProfit
  if (share < 0.25) return null
  return {
    status: "watch",
    title: `${formatPercent(share)} of the profit is unusual`,
    detail: `Of ${amount(netProfit)} in profit, ${amount(netProfit - underlyingProfit)} came from one-offs or investment gains.`,
    meaning:
      "Those gains may not come back next year, so the everyday business earns less than the headline number suggests.",
  }
}

const checkMargin: Check = ({ year, years, financials, sales }) => {
  const getMargin = (period: FinancialPeriod) =>
    getRatio(
      financials.isLender ? period.netProfit : period.operatingProfit,
      period.revenue
    )
  const first = years[0]
  const before = getMargin(first)
  const now = getMargin(year)
  if (first === year || before === null || now === null) {
    return null
  }
  // Above 1 it lives off investments, not sales.
  if (before <= 0 || before > 1 || now > 1) return null

  const detail = `It kept ${formatPercent(before)} of ${sales} in the year to ${formatMonth(first.key)}, and ${formatPercent(now)} now${
    financials.isLender ? "" : ", before interest and tax"
  }.`

  if (before - now > 0.03 && now < before * 0.85) {
    return {
      status: "watch",
      title: financials.isLender
        ? "Keeping less of its income"
        : "Keeping less of every sale",
      detail,
      meaning:
        "Costs are rising faster than prices. It can be a sign of tougher competition, or of spending ahead of growth.",
    }
  }
  if (now - before > 0.01) {
    return {
      status: "good",
      title: financials.isLender
        ? "Keeping more of its income"
        : "Keeping more of every sale",
      detail,
    }
  }
  return null
}

const checkCashConversion: Check = ({ year, years, financials, amount }) => {
  if (financials.isLender || year.operatingCashFlow === null) return null

  if (year.operatingCashFlow < 0) {
    return {
      status: "serious",
      title: "The business is burning cash",
      detail: `Running it used up ${amount(-year.operatingCashFlow)}${
        (year.netProfit ?? 0) > 0
          ? `, while it reported ${amount(year.netProfit!)} in profit`
          : ""
      }.`,
      meaning:
        "A profit on paper can't pay salaries. When cash flows out, customers may not be paying, or goods may not be selling.",
    }
  }

  const complete = years.filter(
    ({ netProfit, operatingCashFlow }) =>
      netProfit !== null && operatingCashFlow !== null
  )
  const profit = complete.reduce((sum, { netProfit }) => sum + netProfit!, 0)
  const cash = complete.reduce(
    (sum, { operatingCashFlow }) => sum + operatingCashFlow!,
    0
  )
  const conversion = getRatio(cash, profit)
  if (conversion === null) return null

  const detail = `${amount(cash)} in cash against ${amount(profit)} in profit${
    complete.length > 1 ? ` over ${complete.length} years` : ""
  }.`
  return conversion < 0.6
    ? {
        status: "watch",
        title: "Profit isn't turning into cash",
        detail,
        meaning:
          "Sales can be booked before customers pay. When cash trails profit for years, the profit deserves a closer look.",
      }
    : { status: "good", title: "Profit turns into cash", detail }
}

const checkFreeCashFlow: Check = ({ year, years, financials, amount }) => {
  if (financials.isLender || year.freeCashFlow === null) return null

  if (year.freeCashFlow < 0) {
    const known = years.filter(({ freeCashFlow }) => freeCashFlow !== null)
    const negative = known.filter(({ freeCashFlow }) => freeCashFlow! < 0)
    return {
      status: "watch",
      title: "Spending more cash than it brings in",
      detail: `${amount(-year.freeCashFlow)} short after investments${
        negative.length > 1
          ? `, and short in ${negative.length} of the last ${known.length} years`
          : ""
      }.`,
      meaning:
        "The gap is filled with savings, loans or new shares. That's normal while building factories or expanding, as long as it pays off later.",
    }
  }
  return {
    status: "good",
    title: "Has cash to spare",
    detail: `${amount(year.freeCashFlow)} left after running and investing in the business.`,
  }
}

const checkReceivables: Check = ({ year, yearBefore, financials }) => {
  if (financials.isLender || !yearBefore) return null
  const sales = getGrowth(year.revenue, yearBefore.revenue)
  const owed = getGrowth(year.receivables, yearBefore.receivables)
  const share = getRatio(year.receivables, year.revenue)
  if (sales === null || owed === null || share === null) return null
  if (share < 0.1 || owed < 0.15 || owed - sales < 0.15) return null

  return {
    status: "watch",
    title: "Customers are slower to pay",
    detail: `Unpaid bills grew ${formatPercent(owed)} while sales ${
      sales < 0
        ? `fell ${formatPercent(-sales)}`
        : `grew ${formatPercent(sales)}`
    }.`,
    meaning:
      "More sales are on credit. Some of that money may never arrive, and pushing goods onto buyers can dress up the sales figure.",
  }
}

const checkNetWorth: Check = ({ year, amount }) => {
  if (year.equity === null || year.equity >= 0) return null
  return {
    status: "serious",
    title: "Owes more than it owns",
    detail: `Shareholders are ${amount(-year.equity)} in the red.`,
    meaning:
      "If it closed today and sold everything, lenders wouldn't be fully repaid and shareholders would get nothing.",
  }
}

const checkDebt: Check = ({ year, financials, amount }) => {
  if (financials.isLender || year.debt === null) return null
  if (year.equity === null || year.equity <= 0) return null
  if (year.cash !== null && year.cash >= year.debt) {
    return {
      status: "good",
      title: "Has more cash than loans",
      detail: `${amount(year.cash)} in cash against ${amount(year.debt)} in loans.`,
    }
  }

  const ratio = year.debt / year.equity
  const detail = `${amount(year.debt)} in loans against ${amount(year.equity)} of shareholders' money.`
  if (ratio > 1) {
    return {
      status: ratio > 2 ? "serious" : "watch",
      title: `Loans are ${formatTimes(ratio)} shareholders' money`,
      detail,
      meaning:
        "Interest is due in good years and bad. Heavy loans leave little room for mistakes, and hurt more when interest rates rise.",
    }
  }
  return { status: "good", title: "Loans are under control", detail }
}

const checkInterest: Check = ({ year, financials, amount }) => {
  const { interestExpense, ebit, debt, cash } = year
  if (financials.isLender || ebit === null || !interestExpense) return null
  // It could pay the loans off.
  if (interestExpense < 0 || (cash ?? 0) >= (debt ?? 0)) return null

  const earned = ebit - (year.oneOffs ?? 0)
  const cover = earned / interestExpense
  const detail = `It ${
    earned < 0 ? `lost ${amount(-earned)}` : `earned ${amount(earned)}`
  } before ${amount(interestExpense)} of interest, leaving one-offs aside.`
  if (cover < 2) {
    return {
      status: cover < 1 ? "serious" : "watch",
      title:
        cover < 1
          ? "Earns too little to pay its interest"
          : "Interest eats most of the profit",
      detail,
      meaning:
        cover < 1
          ? "It needs savings or new loans just to pay for the old ones. That can't go on forever."
          : "A modest dip in business could leave it unable to cover the interest. Above three times is comfortable.",
    }
  }
  return {
    status: "good",
    title: `Earns its interest ${formatTimes(cover)} over`,
    detail,
  }
}

const checkShortTermBills: Check = ({ year, financials, amount }) => {
  if (financials.isLender) return null
  const ratio = getRatio(year.currentAssets, year.currentLiabilities)
  if (ratio === null || ratio >= 1) return null
  return {
    status: "watch",
    title: "Bills due soon exceed what's at hand",
    detail: `${amount(year.currentLiabilities!)} due within a year, against ${amount(year.currentAssets!)} in cash, stock and unpaid bills.`,
    meaning:
      "It relies on new sales or loans to pay on time. That's common for shops, airlines and telecoms, which collect cash quickly, and riskier elsewhere.",
  }
}

const checkReturnOnEquity: Check = ({ year, isProfitOneOff, amount }) => {
  if (isProfitOneOff || year.netProfit === null || year.netProfit <= 0) {
    return null
  }
  const value = getRatio(year.netProfit, year.equity)
  if (value === null) return null
  const detail = `${amount(year.netProfit)} earned on ${amount(year.equity!)} of shareholders' money.`
  return value < 0.07
    ? {
        status: "watch",
        title: `Earns just ${formatPercent(value)} on shareholders' money`,
        detail,
        meaning:
          "A bank's fixed deposit pays about as much without the risk. Good businesses tend to earn 15% or more.",
      }
    : {
        status: "good",
        title: `Earns ${formatPercent(value)} on shareholders' money`,
        detail,
      }
}

const checkDilution: Check = ({ year, yearBefore }) => {
  const growth = getGrowth(year.shares, yearBefore?.shares ?? null)
  if (growth === null || growth < 0.05) return null
  return {
    status: growth > 0.25 ? "serious" : "watch",
    title: `Issued ${formatPercent(growth)} more shares`,
    detail: `In the year to ${formatMonth(year.key)}, not counting splits and bonus shares.`,
    meaning:
      "Each share now owns a smaller slice of the company. That pays off only if the money raised, or the business bought with it, earns enough.",
  }
}

const checkDividends: Check = ({ year, amount }) => {
  const { dividendsPaid, netProfit } = year
  if (!dividendsPaid || netProfit === null) return null
  if (dividendsPaid > Math.max(netProfit, 0)) {
    return {
      status: "watch",
      title: "Pays out more than it earns",
      detail: `${amount(dividendsPaid)} in dividends against ${
        netProfit < 0
          ? `a loss of ${amount(-netProfit)}`
          : `${amount(netProfit)} in profit`
      }.`,
      meaning:
        "The dividend comes out of savings or loans, so it may be cut. Don't count on it staying this high.",
    }
  }
  return {
    status: "good",
    title: "Shares its profit",
    detail: `Paid ${amount(dividendsPaid)} in dividends, ${formatPercent(dividendsPaid / netProfit)} of the profit.`,
  }
}

/** In each area, the first good answer is the one that sums it up. */
const CHECKS: {
  id: string
  area: HealthArea
  term?: TermId
  check: Check
}[] = [
  {
    id: "sales-growth",
    term: "revenue",
    area: "growth",
    check: checkSalesGrowth,
  },
  {
    id: "profit-growth",
    term: "netProfit",
    area: "growth",
    check: checkProfitGrowth,
  },
  {
    id: "latest-quarter",
    term: "earningsGrowth",
    area: "growth",
    check: checkLatestQuarter,
  },
  { id: "profit", term: "netMargin", area: "profit", check: checkProfit },
  { id: "one-offs", term: "oneOffs", area: "profit", check: checkOneOffs },
  { id: "margin", term: "operatingMargin", area: "profit", check: checkMargin },
  {
    id: "cash-conversion",
    term: "operatingCashFlow",
    area: "cash",
    check: checkCashConversion,
  },
  {
    id: "free-cash-flow",
    term: "freeCashFlow",
    area: "cash",
    check: checkFreeCashFlow,
  },
  {
    id: "receivables",
    term: "receivables",
    area: "cash",
    check: checkReceivables,
  },
  { id: "net-worth", term: "equity", area: "debt", check: checkNetWorth },
  { id: "debt", term: "debtToEquity", area: "debt", check: checkDebt },
  { id: "interest", term: "interest", area: "debt", check: checkInterest },
  {
    id: "short-term-bills",
    term: "currentRatio",
    area: "debt",
    check: checkShortTermBills,
  },
  { id: "reporting", area: "shareholders", check: checkReporting },
  {
    id: "return",
    term: "returnOnEquity",
    area: "shareholders",
    check: checkReturnOnEquity,
  },
  {
    id: "dilution",
    term: "sharesOutstanding",
    area: "shareholders",
    check: checkDilution,
  },
  {
    id: "dividends",
    term: "dividendsPaid",
    area: "shareholders",
    check: checkDividends,
  },
]

export function checkHealth(financials: Financials): HealthReport {
  const year = getLatest(financials.annual)
  const results = year ? runChecks(financials, year) : []

  // A stable sort, so equals keep the order of `CHECKS`.
  const ranked = results.toSorted(
    (a, b) => SEVERITY[a.status] - SEVERITY[b.status]
  )

  return {
    year: year?.key ?? null,
    warnings: ranked.filter(({ status }) => status !== "good"),
    strengths: ranked.filter(({ status }) => status === "good"),
    areas: (Object.keys(HEALTH_AREAS) as HealthArea[]).map((area) => {
      const worst = ranked.find((check) => check.area === area)
      return {
        area,
        status: worst?.status ?? null,
        summary: worst?.title ?? explainMissing(area, financials),
      }
    }),
  }
}

function runChecks(financials: Financials, year: FinancialPeriod) {
  const context: Context = {
    financials,
    year,
    yearBefore: getYearEarlier(financials.annual, year),
    years: financials.annual.filter(({ revenue }) => revenue !== null),
    amount: (value) => formatAmount(value, financials.currency),
    sales: financials.isLender ? "income" : "sales",
    isProfitOneOff:
      (year.netProfit ?? 0) > 0 &&
      year.underlyingProfit !== null &&
      year.underlyingProfit <= 0,
  }
  return CHECKS.flatMap(({ id, area, term, check }): HealthCheck[] => {
    const result = check(context)
    return result
      ? [{ id, area, term: toLenderTerm(term, financials), ...result }]
      : []
  })
}

/** The same question takes another measure for a lender. */
function toLenderTerm(term: TermId | undefined, { isLender }: Financials) {
  if (!isLender) return term
  if (term === "revenue") return "lenderIncome"
  return term === "operatingMargin" ? "netMargin" : term
}

function explainMissing(area: HealthArea, financials: Financials) {
  if (financials.isLender && (area === "cash" || area === "debt")) {
    return "Not a useful question for banks, lenders and insurers"
  }
  return "Not enough figures to tell"
}
