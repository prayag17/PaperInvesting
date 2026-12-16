/**
 * The parts of Yahoo's payloads that we read. Nothing here is documented by
 * Yahoo, and fields are left out when they have no value, so treat everything
 * but the identifiers as optional.
 */

export interface YahooQuote {
  symbol: string
  shortName?: string
  longName?: string
  exchange: string
  quoteType: string
  marketState?: string
  regularMarketPrice?: number
  regularMarketChange?: number
  regularMarketChangePercent?: number
  regularMarketPreviousClose?: number
  regularMarketOpen?: number
  regularMarketDayHigh?: number
  regularMarketDayLow?: number
  regularMarketVolume?: number
  regularMarketTime?: number
  averageDailyVolume3Month?: number
  marketCap?: number
  trailingPE?: number
  priceToBook?: number
  fiftyTwoWeekHigh?: number
  fiftyTwoWeekLow?: number
}

export interface YahooChart {
  meta: {
    symbol: string
    dataGranularity: string
    regularMarketPrice?: number
    chartPreviousClose?: number
  }
  timestamp?: number[]
  indicators: {
    quote: {
      open?: (number | null)[]
      high?: (number | null)[]
      low?: (number | null)[]
      close?: (number | null)[]
      volume?: (number | null)[]
    }[]
  }
}

export interface YahooSummary {
  assetProfile?: {
    sector?: string
    industry?: string
    website?: string
    city?: string
    country?: string
    fullTimeEmployees?: number
    longBusinessSummary?: string
  }
  summaryDetail?: {
    trailingPE?: number
    forwardPE?: number
    priceToSalesTrailing12Months?: number
    dividendYield?: number
    dividendRate?: number
    beta?: number
  }
  defaultKeyStatistics?: {
    priceToBook?: number
    enterpriseToEbitda?: number
    trailingEps?: number
    bookValue?: number
    sharesOutstanding?: number
    heldPercentInsiders?: number
    heldPercentInstitutions?: number
  }
  financialData?: {
    financialCurrency?: string
    totalRevenue?: number
    ebitda?: number
    freeCashflow?: number
    totalCash?: number
    totalDebt?: number
    /** A percentage, unlike every other ratio here. */
    debtToEquity?: number
    currentRatio?: number
    returnOnEquity?: number
    returnOnAssets?: number
    operatingMargins?: number
    profitMargins?: number
    revenueGrowth?: number
    earningsGrowth?: number
    targetMeanPrice?: number
    targetHighPrice?: number
    targetLowPrice?: number
    numberOfAnalystOpinions?: number
    recommendationKey?: string
  }
}

/** One line of the accounts, e.g. `annualNetIncome`, through the years. */
export interface YahooTimeseries {
  meta: { type?: string[] }
  [type: string]:
    | ({
        /** Last day of the period, as `2026-03-31`. */
        asOfDate: string
        currencyCode?: string
        reportedValue?: { raw?: number }
      } | null)[]
    | unknown
}

export interface YahooSearchResult {
  symbol: string
  exchange: string
  quoteType: string
  shortname?: string
  longname?: string
  sector?: string
}

export type ScreenerFilter =
  | { operator: "eq"; operands: [field: string, value: string] }
  | { operator: "gt" | "lt" | "gte"; operands: [field: string, value: number] }
