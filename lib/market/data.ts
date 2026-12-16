import "server-only"

import { cacheLife } from "next/cache"

import { IS_DELAYED, IS_PERSONAL_INSTANCE } from "@/lib/config"
import { fetchIndexValuations } from "@/lib/nse/reports"
import { YahooError } from "@/lib/yahoo/client"
import {
  fetchChart,
  fetchQuotes,
  fetchScreener,
  fetchSparks,
  fetchSummary,
  fetchTimeseries,
} from "@/lib/yahoo/endpoints"
import type { ScreenerFilter, YahooQuote } from "@/lib/yahoo/types"

import {
  getLatest,
  isLender,
  TIMESERIES_TYPES,
  toFinancialPeriods,
} from "./financials"
import { toCandles } from "./candles"
import { endWindowAt, getAsOf, getClosesOn, type AsOf } from "./delay"
import type { HistoryWindow } from "./history-params"
import { NSE_STOCKS, SECTORS, type ScreenerParams } from "./screener-params"
import { getStockDirectory } from "./search"
import { getTicker, toExchange } from "./symbol"
import type {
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
const DAY_SECONDS = 24 * 60 * 60

/**
 * Call inside `use cache`. Live prices change by the second; delayed ones once a
 * day, when the session they come from moves on.
 */
function cachePrices() {
  if (IS_DELAYED) cacheLife("hours")
  else cacheLife("quotes")
}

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
  cachePrices()
  if (IS_DELAYED) return getDelayedIndices()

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
  cachePrices()
  if (IS_DELAYED) return getDelayedMovers()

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
  cachePrices()
  if (IS_DELAYED) return getDelayedScreenerPage(params)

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
  cachePrices()
  if (IS_DELAYED) return getDelayedQuote(symbol)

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

  // Ratios to the share price, at the price that's shown.
  const factor = IS_DELAYED ? await getDelayFactor(symbol) : 1
  const atShownPrice = (value: number | null) =>
    value === null || factor === null ? null : value * factor

  return {
    sector: profile.sector ?? null,
    industry: profile.industry ?? null,
    website: toHttpUrl(profile.website),
    headquarters:
      [profile.city, profile.country].filter(Boolean).join(", ") || null,
    employees: profile.fullTimeEmployees ?? null,
    description: profile.longBusinessSummary ?? null,
    valuation: {
      peRatio: atShownPrice(positive(detail.trailingPE)),
      forwardPeRatio: atShownPrice(positive(detail.forwardPE)),
      priceToBook: atShownPrice(positive(stats.priceToBook)),
      priceToSales: hasUsableSalesRatios
        ? atShownPrice(positive(detail.priceToSalesTrailing12Months))
        : null,
      // Debt and cash are part of the enterprise value too, so it doesn't
      // scale with the price.
      evToEbitda:
        hasUsableSalesRatios && !IS_DELAYED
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
      dividendYield:
        detail.dividendYield === undefined || factor === null
          ? null
          : detail.dividendYield / factor,
      dividendRate: detail.dividendRate ?? null,
      sharesOutstanding: stats.sharesOutstanding ?? null,
      insiders: stats.heldPercentInsiders ?? null,
      institutions: stats.heldPercentInstitutions ?? null,
    },
    // Price targets and ratings are recommendations, so only for private use.
    analysts:
      IS_PERSONAL_INSTANCE && financials.numberOfAnalystOpinions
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
  cachePrices()

  const shown = IS_DELAYED ? endWindowAt(window, await getAsOf()) : window
  if (!shown) {
    return {
      status: "unavailable",
      message: "Prices from the past 30 days aren't shown",
    }
  }

  let chart
  try {
    chart = await fetchChart(symbol, shown)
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
      previousClose: IS_DELAYED
        ? await getDelayedPreviousClose(symbol, window)
        : positive(chart.meta.chartPreviousClose),
      candles: toCandles(chart, window.interval),
    },
  }
}

/*
 * Delayed prices, for a public instance: as of the close of one past session.
 * See `./delay`. Live figures that depend on the price, like the market cap and
 * P/E, are scaled to the price that's shown.
 */

/** 52 weeks, and a few days for weekends and holidays. */
const YEAR_DAYS = 371
/** Three months of sessions, as Yahoo's average volume. */
const AVERAGE_SESSIONS = 63

async function getDailyCandles(symbol: string, asOf: AsOf, days: number) {
  const chart = await fetchChart(symbol, {
    period1: asOf.closedAt - days * DAY_SECONDS,
    period2: asOf.closedAt + 60 * 60,
    interval: "1d",
  })
  return chart ? toCandles(chart, "1d") : []
}

async function getDelayedQuote(symbol: string): Promise<Quote | null> {
  const asOf = await getAsOf()
  const [live] = toQuotes(await fetchQuotes([symbol]))
  if (!live) return null

  let candles
  try {
    candles = await getDailyCandles(symbol, asOf, YEAR_DAYS)
  } catch (error) {
    if (error instanceof YahooError && error.status === 404) return null
    throw error
  }
  const last = candles.at(-1)
  // Listed too recently to have a price that's old enough.
  if (!last) return null
  const previous = candles.at(-2)
  const year = candles.filter(
    ({ time }) => time > last.time - 365 * DAY_SECONDS
  )
  const recent = candles.slice(-AVERAGE_SESSIONS)
  const change = previous ? last.close - previous.close : 0
  const factor = last.close / live.price

  return {
    ...live,
    price: last.close,
    change,
    changePercent: previous ? (change / previous.close) * 100 : 0,
    previousClose: previous?.close ?? null,
    open: last.open,
    dayHigh: last.high,
    dayLow: last.low,
    volume: last.volume,
    averageVolume:
      recent.reduce((sum, { volume }) => sum + volume, 0) / recent.length,
    marketCap: live.marketCap && live.marketCap * factor,
    peRatio: live.peRatio && live.peRatio * factor,
    fiftyTwoWeekHigh: Math.max(...year.map(({ high }) => high)),
    fiftyTwoWeekLow: Math.min(...year.map(({ low }) => low)),
    isMarketOpen: false,
    updatedAt: Math.min(asOf.closedAt, live.updatedAt),
  }
}

/**
 * Yahoo fills in today's previous close whatever the window, so it would give
 * away a live price. The session before the one shown is only known for a day.
 */
async function getDelayedPreviousClose(symbol: string, window: HistoryWindow) {
  if (!("range" in window) || window.range !== "1d") return null
  return (await getQuote(symbol))?.previousClose ?? null
}

/** Shown price ÷ live price. `null` if either is unknown. */
async function getDelayFactor(symbol: string) {
  const [shown, [live]] = await Promise.all([
    getQuote(symbol),
    fetchQuotes([symbol]),
  ])
  return shown && live?.regularMarketPrice
    ? shown.price / live.regularMarketPrice
    : null
}

/** As the NSE names them in its reports, for when Yahoo has no history. */
const NSE_INDEX_NAMES: Record<string, string> = {
  "^NSEI": "Nifty 50",
  "^NSEBANK": "Nifty Bank",
  "NIFTY_MIDCAP_100.NS": "Nifty Midcap 100",
  "^INDIAVIX": "India VIX",
  "^CNXAUTO": "Nifty Auto",
  "NIFTY_FIN_SERVICE.NS": "Nifty Financial Services",
  "^CNXFMCG": "Nifty FMCG",
  "^CNXIT": "Nifty IT",
  "^CNXMEDIA": "Nifty Media",
  "^CNXMETAL": "Nifty Metal",
  "^CNXPHARMA": "Nifty Pharma",
  "^CNXPSUBANK": "Nifty PSU Bank",
  "^CNXREALTY": "Nifty Realty",
  "^CNXENERGY": "Nifty Energy",
  "^CNXINFRA": "Nifty Infrastructure",
}

async function getDelayedIndices(): Promise<Indices> {
  const asOf = await getAsOf()
  // Only a fallback, so carry on without it.
  const reported = await fetchIndexValuations(asOf.day).catch((error) => {
    console.error(error)
    return null
  })
  const byName = new Map(
    reported?.map((index) => [index.name.toLowerCase(), index])
  )

  const read = (names: Record<string, string>) =>
    Promise.all(
      Object.entries(names).map(
        async ([symbol, name]): Promise<IndexQuote[]> => {
          // An index that's down shouldn't take the others with it.
          const candles = await getDailyCandles(symbol, asOf, 10).catch(
            (error) => {
              console.error(error)
              return []
            }
          )
          const [previous, last] = candles.slice(-2)
          if (last && previous) {
            const change = last.close - previous.close
            return [
              {
                symbol,
                name,
                price: last.close,
                change,
                changePercent: (change / previous.close) * 100,
              },
            ]
          }
          const nseName = NSE_INDEX_NAMES[symbol]?.toLowerCase()
          const index = nseName ? byName.get(nseName) : undefined
          if (index?.close == null) return []
          return [
            {
              symbol,
              name,
              price: index.close,
              change: index.change ?? 0,
              changePercent: index.changePercent ?? 0,
            },
          ]
        }
      )
    ).then((indices) => indices.flat())

  const [headline, sectors] = await Promise.all([
    read(HEADLINE_INDICES),
    read(SECTOR_INDICES),
  ])
  const trends = await Promise.all(
    headline.map(({ symbol }) =>
      fetchChart(symbol, {
        // From before the session opened.
        period1: asOf.closedAt - 8 * 60 * 60,
        period2: asOf.closedAt + 60 * 60,
        interval: "5m",
      })
        .then((chart) => toCandles(chart, "5m").map(({ close }) => close))
        // Only a backdrop, so carry on without it.
        .catch(() => [])
    )
  )

  return {
    headline: headline.map((index, i) => ({ ...index, trend: trends[i] })),
    sectors: sectors.sort((a, b) => b.changePercent - a.changePercent),
    isMarketOpen: false,
    updatedAt: asOf.closedAt,
  }
}

/** Every NSE stock that traded in the session, from the exchange's report. */
async function getDelayedStocks(asOf: AsOf) {
  const [traded, { stocks }] = await Promise.all([
    getClosesOn(asOf.day),
    getStockDirectory(),
  ])
  return stocks.flatMap((stock) => {
    const day = stock.symbol.endsWith(".NS")
      ? traded.get(getTicker(stock.symbol))
      : undefined
    if (!day) return []
    const change = day.close - day.previousClose
    const quote: Quote = {
      symbol: stock.symbol,
      name: stock.name,
      exchange: "NSE",
      price: day.close,
      change,
      changePercent: day.previousClose ? (change / day.previousClose) * 100 : 0,
      previousClose: day.previousClose,
      open: day.open,
      dayHigh: day.high,
      dayLow: day.low,
      volume: day.volume,
      averageVolume: null,
      marketCap: stock.shares && stock.shares * day.close,
      peRatio: null,
      fiftyTwoWeekHigh: null,
      fiftyTwoWeekLow: null,
      isMarketOpen: false,
      updatedAt: asOf.closedAt,
    }
    return [{ quote, sector: stock.sector }]
  })
}

async function getDelayedMovers(): Promise<Movers> {
  const universe = (await getDelayedStocks(await getAsOf()))
    .map(({ quote }) => quote)
    .filter(
      ({ marketCap, volume }) =>
        (marketCap ?? 0) > 5_000 * CRORE && (volume ?? 0) > 50_000
    )
  const advancing = universe.filter(({ changePercent }) => changePercent > 0)
  const declining = universe.filter(({ changePercent }) => changePercent < 0)

  return {
    gainers: sortQuotes(advancing, "change", "desc").slice(0, MOVERS_SIZE),
    losers: sortQuotes(declining, "change", "asc").slice(0, MOVERS_SIZE),
    mostActive: sortQuotes(universe, "volume", "desc").slice(0, MOVERS_SIZE),
    breadth: {
      advances: advancing.length,
      declines: declining.length,
      unchanged: universe.length - advancing.length - declining.length,
    },
  }
}

const CAP_RANGES: Record<ScreenerParams["cap"], [number, number]> = {
  all: [-Infinity, Infinity],
  large: [1_00_000 * CRORE, Infinity],
  mid: [30_000 * CRORE, 1_00_000 * CRORE],
  small: [0, 30_000 * CRORE],
}

async function getDelayedScreenerPage({
  move,
  cap,
  sector,
  sort,
  order,
  page,
}: ScreenerParams): Promise<ScreenerPage> {
  const [low, high] = CAP_RANGES[cap]
  const stocks = (await getDelayedStocks(await getAsOf()))
    .filter(
      (stock) =>
        (sector === "all" || stock.sector === SECTORS[sector]) &&
        (cap === "all" ||
          (stock.quote.marketCap !== null &&
            stock.quote.marketCap >= low &&
            stock.quote.marketCap < high))
    )
    .map(({ quote }) => quote)
    .filter(
      ({ changePercent }) =>
        move === "all" ||
        (move === "gainers" ? changePercent > 0 : changePercent < 0)
    )
  const start = (page - 1) * SCREENER_PAGE_SIZE

  return {
    stocks: sortQuotes(stocks, sort, order).slice(
      start,
      start + SCREENER_PAGE_SIZE
    ),
    total: stocks.length,
    page,
    pageSize: SCREENER_PAGE_SIZE,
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

function positive(value: number | undefined) {
  return value !== undefined && value > 0 ? value : null
}

/** Keeps `javascript:` and the like out of links. */
function toHttpUrl(value: string | undefined) {
  return value && /^https?:\/\//i.test(value) ? value : null
}
