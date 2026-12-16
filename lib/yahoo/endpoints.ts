import "server-only"

import { yahooRequest } from "./client"
import type {
  ScreenerFilter,
  YahooChart,
  YahooQuote,
  YahooSearchResult,
  YahooSummary,
  YahooTimeseries,
} from "./types"

/** Unknown symbols are left out of the result rather than reported. */
export async function fetchQuotes(symbols: string[]) {
  const data = await yahooRequest<{
    quoteResponse: { result: YahooQuote[] }
  }>("/v7/finance/quote", { params: { symbols: symbols.join(",") } })
  return data.quoteResponse.result
}

export type ChartWindow =
  | { range: string; interval: string }
  /** Unix seconds. */
  | { period1: number; period2: number; interval: string }

export async function fetchChart(symbol: string, window: ChartWindow) {
  const data = await yahooRequest<{ chart: { result: YahooChart[] } }>(
    `/v8/finance/chart/${encodeURIComponent(symbol)}`,
    { params: window }
  )
  return data.chart.result[0]
}

/** Closing prices alone, for several symbols at once. */
export async function fetchSparks(
  symbols: string[],
  { range, interval }: { range: string; interval: string }
) {
  return yahooRequest<Record<string, { close?: (number | null)[] }>>(
    "/v8/finance/spark",
    { params: { symbols: symbols.join(","), range, interval } }
  )
}

export async function fetchSummary(
  symbol: string,
  modules: (keyof YahooSummary)[]
) {
  const data = await yahooRequest<{
    quoteSummary: { result: YahooSummary[] }
  }>(`/v10/finance/quoteSummary/${encodeURIComponent(symbol)}`, {
    params: { modules: modules.join(","), formatted: "false" },
  })
  return data.quoteSummary.result[0]
}

/**
 * Lines of the company's accounts over time. Names are a frequency and a field,
 * such as `annualNetIncome`. Unknown symbols get a result without values.
 */
export async function fetchTimeseries(symbol: string, types: string[]) {
  const data = await yahooRequest<{
    timeseries: { result?: YahooTimeseries[] | null }
  }>(
    `/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}`,
    {
      params: {
        type: types.join(","),
        // Both are required. Yahoo goes back four years or so regardless.
        period1: 0,
        period2: Math.floor(Date.now() / 1000),
      },
    }
  )
  return data.timeseries.result ?? []
}

export async function fetchScreener({
  filters,
  sortField,
  sortType,
  size,
  offset = 0,
}: {
  filters: ScreenerFilter[]
  sortField: string
  sortType: "ASC" | "DESC"
  size: number
  offset?: number
}) {
  const data = await yahooRequest<{
    finance: { result: { total: number; quotes: YahooQuote[] }[] }
  }>("/v1/finance/screener", {
    params: { formatted: "false", lang: "en-US", region: "US" },
    body: {
      size,
      offset,
      sortField,
      sortType,
      quoteType: "EQUITY",
      query: { operator: "AND", operands: filters },
      userId: "",
      userIdType: "guid",
    },
  })
  return data.finance.result[0]
}

export async function fetchSearch(query: string) {
  const data = await yahooRequest<{ quotes: YahooSearchResult[] }>(
    "/v1/finance/search",
    { params: { q: query, quotesCount: 20, newsCount: 0, region: "IN" } }
  )
  return data.quotes
}
