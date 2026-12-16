import "server-only"

import { cacheLife } from "next/cache"

import { YahooError } from "@/lib/yahoo/client"
import {
  fetchChart,
  fetchQuotes,
  fetchScreener,
  fetchSparks,
  fetchSummary,
  fetchTimeseries,
} from "@/lib/yahoo/endpoints"
import type { ScreenerFilter, YahooChart, YahooQuote } from "@/lib/yahoo/types"

import {
  getLatest,
  isLender,
  TIMESERIES_TYPES,
  toFinancialPeriods,
} from "./financials"
import { isIntraday, type HistoryWindow } from "./history-params"
import { SECTORS, type ScreenerParams } from "./screener-params"
import { toExchange } from "./symbol"
import type {
  Candle,
  Financials,
  History,
  IndexQuote,
  Indices,
  Movers,
  Quote,
  ScreenerPage,
  StockProfile,
} from "./types"

/*
 * Cached reads of market data, for Server Components and Route Handlers.
 *
 * "Not found" is a return value here, not an exception: errors lose their class
 * and message when they cross a `use cache` boundary in production.
 */

const CRORE = 1e7
const IST_OFFSET_SECONDS = 5.5 * 60 * 60
const DAY_SECONDS = 24 * 60 * 60

const HEADLINE_INDICES = {
  "^NSEI": "Nifty 50",
  "^BSESN": "Sensex",
  "^NSEBANK": "Nifty Bank",
  "NIFTY_MIDCAP_100.NS": "Nifty Midcap 100",
  "^INDIAVIX": "India VIX",
}

const SECTOR_INDICES = {
  "^CNXAUTO": "Auto",
  "NIFTY_FIN_SERVICE.NS": "Financial services",
  "^CNXFMCG": "FMCG",
  "^CNXIT": "IT",
  "^CNXMEDIA": "Media",
  "^CNXMETAL": "Metal",
  "^CNXPHARMA": "Pharma",
  "^CNXPSUBANK": "PSU bank",
  "^CNXREALTY": "Realty",
  "^CNXENERGY": "Energy",
  "^CNXINFRA": "Infrastructure",
}

export const NSE_STOCKS: ScreenerFilter[] = [
  { operator: "eq", operands: ["region", "in"] },
  { operator: "eq", operands: ["exchange", "NSI"] },
]

/** Without a floor, the biggest moves are all illiquid penny stocks. */
const MOVERS_UNIVERSE: ScreenerFilter[] = [
  ...NSE_STOCKS,
  { operator: "gt", operands: ["intradaymarketcap", 5_000 * CRORE] },
  { operator: "gt", operands: ["dayvolume", 50_000] },
]
const MOVERS_SIZE = 5

const ADVANCING: ScreenerFilter = {
  operator: "gt",
  operands: ["percentchange", 0],
}
const DECLINING: ScreenerFilter = {
  operator: "lt",
  operands: ["percentchange", 0],
}

const SCREENER_PAGE_SIZE = 25

const SORT_FIELDS: Record<ScreenerParams["sort"], string> = {
  price: "intradayprice",
  change: "percentchange",
  volume: "dayvolume",
  marketCap: "intradaymarketcap",
}

const SORT_VALUES: Record<
  ScreenerParams["sort"],
  (quote: Quote) => number | null
> = {
  price: (quote) => quote.price,
  change: (quote) => quote.changePercent,
  volume: (quote) => quote.volume,
  marketCap: (quote) => quote.marketCap,
}

const MOVE_FILTERS: Record<ScreenerParams["move"], ScreenerFilter[]> = {
  all: [],
  gainers: [ADVANCING],
  losers: [DECLINING],
}

const CAP_FILTERS: Record<ScreenerParams["cap"], ScreenerFilter[]> = {
  all: [],
  large: [
    { operator: "gte", operands: ["intradaymarketcap", 1_00_000 * CRORE] },
  ],
  mid: [
    { operator: "gte", operands: ["intradaymarketcap", 30_000 * CRORE] },
    { operator: "lt", operands: ["intradaymarketcap", 1_00_000 * CRORE] },
  ],
  small: [{ operator: "lt", operands: ["intradaymarketcap", 30_000 * CRORE] }],
}

export async function getIndices(): Promise<Indices> {
  "use cache"
  cacheLife("quotes")

  const [quotes, sparks] = await Promise.all([
    fetchQuotes([
      ...Object.keys(HEADLINE_INDICES),
      ...Object.keys(SECTOR_INDICES),
    ]),
    fetchSparks(Object.keys(HEADLINE_INDICES), {
      range: "1d",
      interval: "5m",
    }).catch((error) => {
      // Only a backdrop, so carry on without it.
      console.error(error)
      return null
    }),
  ])
  const bySymbol = new Map(quotes.map((quote) => [quote.symbol, quote]))

  const select = (names: Record<string, string>) =>
    Object.entries(names).flatMap(([symbol, name]): IndexQuote[] => {
      const quote = bySymbol.get(symbol)
      if (quote?.regularMarketPrice === undefined) return []
      return [
        {
          symbol,
          name,
          price: quote.regularMarketPrice,
          change: quote.regularMarketChange ?? 0,
          changePercent: quote.regularMarketChangePercent ?? 0,
        },
      ]
    })

  const nifty = bySymbol.get("^NSEI")
  return {
    headline: select(HEADLINE_INDICES).map((index) => ({
      ...index,
      trend:
        sparks?.[index.symbol]?.close?.filter((value) => value !== null) ?? [],
    })),
    sectors: select(SECTOR_INDICES).sort(
      (a, b) => b.changePercent - a.changePercent
    ),
    isMarketOpen: nifty?.marketState === "REGULAR",
    updatedAt: nifty?.regularMarketTime ?? 0,
  }
}

export async function getMovers(): Promise<Movers> {
  "use cache"
  cacheLife("quotes")

  const [gainers, losers, mostActive] = await Promise.all([
    fetchScreener({
      filters: [...MOVERS_UNIVERSE, ADVANCING],
      sortField: SORT_FIELDS.change,
      sortType: "DESC",
      size: MOVERS_SIZE,
    }),
    fetchScreener({
      filters: [...MOVERS_UNIVERSE, DECLINING],
      sortField: SORT_FIELDS.change,
      sortType: "ASC",
      size: MOVERS_SIZE,
    }),
    fetchScreener({
      filters: MOVERS_UNIVERSE,
      sortField: SORT_FIELDS.volume,
      sortType: "DESC",
      size: MOVERS_SIZE,
    }),
  ])

  return {
    gainers: toQuotes(gainers.quotes),
    losers: toQuotes(losers.quotes),
    mostActive: sortQuotes(toQuotes(mostActive.quotes), "volume", "desc"),
    breadth: {
      advances: gainers.total,
      declines: losers.total,
      unchanged: Math.max(0, mostActive.total - gainers.total - losers.total),
    },
  }
}

export async function getScreenerPage(
  params: ScreenerParams
): Promise<ScreenerPage> {
  "use cache"
  cacheLife("quotes")

  const { move, cap, sector, sort, order, page } = params
  const filters = [...NSE_STOCKS, ...MOVE_FILTERS[move], ...CAP_FILTERS[cap]]
  if (sector !== "all") {
    filters.push({ operator: "eq", operands: ["sector", SECTORS[sector]] })
  }

  const result = await fetchScreener({
    filters,
    sortField: SORT_FIELDS[sort],
    sortType: order === "asc" ? "ASC" : "DESC",
    size: SCREENER_PAGE_SIZE,
    offset: (page - 1) * SCREENER_PAGE_SIZE,
  })

  return {
    stocks: sortQuotes(toQuotes(result.quotes), sort, order),
    total: result.total,
    page,
    pageSize: SCREENER_PAGE_SIZE,
  }
}

/** `null` if there's no such stock. */
export async function getQuote(symbol: string): Promise<Quote | null> {
  "use cache"
  cacheLife("quotes")

  const quotes = await fetchQuotes([symbol])
  return toQuotes(quotes)[0] ?? null
}

/** `null` if there's no such stock. */
export async function getStockProfile(
  symbol: string
): Promise<StockProfile | null> {
  "use cache"
  cacheLife("hours")

  let summary
  try {
    summary = await fetchSummary(symbol, [
      "assetProfile",
      "summaryDetail",
      "defaultKeyStatistics",
      "financialData",
    ])
  } catch (error) {
    if (error instanceof YahooError && error.status === 404) return null
    throw error
  }

  const {
    assetProfile: profile = {},
    summaryDetail: detail = {},
    defaultKeyStatistics: stats = {},
    financialData: financials = {},
  } = summary

  const currency = financials.financialCurrency ?? "INR"
  // Yahoo divides a market cap in rupees by revenue in the reporting currency,
  // so these come out about 90 times too high for companies like Infosys.
  const hasUsableSalesRatios = currency === "INR"

  return {
    sector: profile.sector ?? null,
    industry: profile.industry ?? null,
    website: toHttpUrl(profile.website),
    headquarters:
      [profile.city, profile.country].filter(Boolean).join(", ") || null,
    employees: profile.fullTimeEmployees ?? null,
    description: profile.longBusinessSummary ?? null,
    valuation: {
      peRatio: positive(detail.trailingPE),
      forwardPeRatio: positive(detail.forwardPE),
      priceToBook: positive(stats.priceToBook),
      priceToSales: hasUsableSalesRatios
        ? positive(detail.priceToSalesTrailing12Months)
        : null,
      evToEbitda: hasUsableSalesRatios
        ? positive(stats.enterpriseToEbitda)
        : null,
      eps: stats.trailingEps ?? null,
      bookValue: stats.bookValue ?? null,
      beta: detail.beta ?? null,
    },
    profitability: {
      returnOnEquity: financials.returnOnEquity ?? null,
      returnOnAssets: financials.returnOnAssets ?? null,
      operatingMargin: financials.operatingMargins ?? null,
      netMargin: financials.profitMargins ?? null,
      revenueGrowth: financials.revenueGrowth ?? null,
      earningsGrowth: financials.earningsGrowth ?? null,
    },
    financials: {
      currency,
      revenue: financials.totalRevenue ?? null,
      ebitda: financials.ebitda ?? null,
      freeCashFlow: financials.freeCashflow ?? null,
      cash: financials.totalCash ?? null,
      debt: financials.totalDebt ?? null,
      debtToEquity:
        financials.debtToEquity === undefined
          ? null
          : financials.debtToEquity / 100,
      currentRatio: financials.currentRatio ?? null,
    },
    shareholding: {
      dividendYield: detail.dividendYield ?? null,
      dividendRate: detail.dividendRate ?? null,
      sharesOutstanding: stats.sharesOutstanding ?? null,
      insiders: stats.heldPercentInsiders ?? null,
      institutions: stats.heldPercentInstitutions ?? null,
    },
    analysts: financials.numberOfAnalystOpinions
      ? {
          count: financials.numberOfAnalystOpinions,
          recommendation:
            financials.recommendationKey?.replaceAll("_", " ") ?? null,
          targetMean: financials.targetMeanPrice ?? null,
          targetHigh: financials.targetHighPrice ?? null,
          targetLow: financials.targetLowPrice ?? null,
        }
      : null,
  }
}

/** `null` if there's no such stock, or none of its accounts are available. */
export async function getFinancials(
  symbol: string
): Promise<Financials | null> {
  "use cache"
  cacheLife("hours")

  const [profile, timeseries] = await Promise.all([
    getStockProfile(symbol),
    fetchTimeseries(symbol, TIMESERIES_TYPES),
  ])
  const { currency, annual, quarterly } = toFinancialPeriods(timeseries)
  if (annual.length === 0 && quarterly.length === 0) return null

  return {
    symbol,
    currency: currency ?? profile?.financials.currency ?? "INR",
    isLender: isLender(profile, getLatest(annual)),
    annual,
    quarterly,
    fetchedAt: Math.floor(Date.now() / 1000),
  }
}

export type HistoryResult =
  | { status: "ok"; history: History }
  | { status: "not-found" }
  /** Yahoo won't serve this interval that far back. */
  | { status: "unavailable"; message: string }

export async function getHistory(
  symbol: string,
  window: HistoryWindow
): Promise<HistoryResult> {
  "use cache"
  cacheLife("quotes")

  let chart
  try {
    chart = await fetchChart(symbol, window)
  } catch (error) {
    if (error instanceof YahooError) {
      if (error.status === 404) return { status: "not-found" }
      if (error.status === 400 || error.status === 422) {
        return { status: "unavailable", message: error.message }
      }
    }
    throw error
  }

  return {
    status: "ok",
    history: {
      symbol: chart.meta.symbol,
      interval: window.interval,
      previousClose: positive(chart.meta.chartPreviousClose),
      candles: toCandles(chart, window.interval),
    },
  }
}

export function toQuotes(quotes: YahooQuote[]) {
  return quotes.flatMap((quote): Quote[] => {
    const exchange = toExchange(quote.exchange)
    if (
      !exchange ||
      quote.quoteType !== "EQUITY" ||
      quote.regularMarketPrice === undefined
    ) {
      return []
    }
    return [
      {
        symbol: quote.symbol,
        name: quote.longName ?? quote.shortName ?? quote.symbol,
        exchange,
        price: quote.regularMarketPrice,
        change: quote.regularMarketChange ?? 0,
        changePercent: quote.regularMarketChangePercent ?? 0,
        previousClose: quote.regularMarketPreviousClose ?? null,
        open: quote.regularMarketOpen ?? null,
        dayHigh: quote.regularMarketDayHigh ?? null,
        dayLow: quote.regularMarketDayLow ?? null,
        volume: quote.regularMarketVolume ?? null,
        averageVolume: quote.averageDailyVolume3Month ?? null,
        marketCap: positive(quote.marketCap),
        peRatio: positive(quote.trailingPE),
        fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh ?? null,
        fiftyTwoWeekLow: quote.fiftyTwoWeekLow ?? null,
        isMarketOpen: quote.marketState === "REGULAR",
        updatedAt: quote.regularMarketTime ?? 0,
      },
    ]
  })
}

/**
 * Yahoo sorts by figures that lag the quotes it returns, which leaves close
 * neighbors swapped. Stocks without a value go last.
 */
function sortQuotes(
  quotes: Quote[],
  sort: ScreenerParams["sort"],
  order: ScreenerParams["order"]
) {
  const getValue = SORT_VALUES[sort]
  const missing = order === "asc" ? Infinity : -Infinity
  const direction = order === "asc" ? 1 : -1
  return quotes.toSorted((a, b) => {
    const valueA = getValue(a) ?? missing
    const valueB = getValue(b) ?? missing
    return valueA === valueB ? 0 : (valueA - valueB) * direction
  })
}

function toCandles(chart: YahooChart, interval: string) {
  const times = chart.timestamp ?? []
  const { open, high, low, close, volume } = chart.indicators.quote[0] ?? {}
  const candles: Candle[] = []

  for (let i = 0; i < times.length; i++) {
    const candle = {
      time: times[i],
      open: open?.[i],
      high: high?.[i],
      low: low?.[i],
      close: close?.[i],
    }
    // Yahoo fills in nulls for periods without trades.
    if (!isComplete(candle)) continue

    const previous = candles.at(-1)
    // Intraday data ends with the closing price, as a candle without trades.
    const isClosingPrice =
      isIntraday(interval) && i === times.length - 1 && !volume?.[i]
    if (
      previous &&
      (isClosingPrice || isSamePeriod(previous.time, candle.time, interval))
    ) {
      // Otherwise the last entry can be a live snapshot of the candle before
      // it. Its volume is today's, which that candle already includes.
      previous.high = Math.max(previous.high, candle.high)
      previous.low = Math.min(previous.low, candle.low)
      previous.close = candle.close
    } else {
      candles.push({ ...candle, volume: volume?.[i] ?? 0 })
    }
  }
  return candles
}

function isComplete(
  candle: Record<"open" | "high" | "low" | "close", number | null | undefined>
): candle is Record<"open" | "high" | "low" | "close", number> {
  return (
    candle.open != null &&
    candle.high != null &&
    candle.low != null &&
    candle.close != null
  )
}

function isSamePeriod(a: number, b: number, interval: string) {
  if (isIntraday(interval)) return a === b

  const dayA = Math.floor((a + IST_OFFSET_SECONDS) / DAY_SECONDS)
  const dayB = Math.floor((b + IST_OFFSET_SECONDS) / DAY_SECONDS)
  if (interval === "1wk") return dayB - dayA < 7
  if (interval === "1mo" || interval === "3mo") {
    const dateA = new Date(dayA * DAY_SECONDS * 1000)
    const dateB = new Date(dayB * DAY_SECONDS * 1000)
    const months =
      (dateB.getUTCFullYear() - dateA.getUTCFullYear()) * 12 +
      dateB.getUTCMonth() -
      dateA.getUTCMonth()
    return months < (interval === "1mo" ? 1 : 3)
  }
  return dayA === dayB
}

function positive(value: number | undefined) {
  return value !== undefined && value > 0 ? value : null
}

/** Keeps `javascript:` and the like out of links. */
function toHttpUrl(value: string | undefined) {
  return value && /^https?:\/\//i.test(value) ? value : null
}
