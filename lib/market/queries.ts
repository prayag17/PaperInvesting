import { queryOptions } from "@tanstack/react-query"

import { CHART_RANGES, type ChartRange } from "./history-params"
import { toScreenerSearch, type ScreenerParams } from "./screener-params"
import type {
  History,
  Indices,
  Movers,
  Quote,
  ScreenerPage,
  SearchResult,
} from "./types"

/*
 * Queries against our own API. Server Components prefetch them by overriding
 * `queryFn` with the matching read from `./data`.
 */

const SECOND = 1000
const LIVE_INTERVAL = 15 * SECOND
// Slow, but enough for a page that's left open to notice the market opening.
const IDLE_INTERVAL = 5 * 60 * SECOND

function pollWhile(isMarketOpen: boolean | undefined) {
  return isMarketOpen ? LIVE_INTERVAL : IDLE_INTERVAL
}

/*
 * Doesn't take TanStack Query's abort signal on purpose. Responses are small and
 * worth caching even after the user has moved on, and browser extensions that
 * wrap `fetch` can turn each abort into an unhandled AbortError.
 */
async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error ?? `Request failed (${response.status})`)
  }
  return response.json()
}

export const indicesQuery = queryOptions({
  queryKey: ["market", "indices"],
  queryFn: () => getJson<Indices>("/api/market/indices"),
  staleTime: LIVE_INTERVAL,
  refetchInterval: (query) => pollWhile(query.state.data?.isMarketOpen),
})

export const moversQuery = queryOptions({
  queryKey: ["market", "movers"],
  queryFn: () => getJson<Movers>("/api/market/movers"),
  staleTime: LIVE_INTERVAL,
  refetchInterval: (query) =>
    pollWhile(query.state.data?.mostActive[0]?.isMarketOpen),
})

export function screenerQuery(params: ScreenerParams) {
  return queryOptions({
    queryKey: ["stocks", "screener", params],
    queryFn: () =>
      getJson<ScreenerPage>(`/api/stocks${toScreenerSearch(params)}`),
    staleTime: LIVE_INTERVAL,
    refetchInterval: (query) =>
      pollWhile(query.state.data?.stocks[0]?.isMarketOpen),
  })
}

export function quoteQuery(symbol: string) {
  return queryOptions({
    queryKey: ["stocks", symbol, "quote"],
    queryFn: () => getJson<Quote>(`/api/stocks/${encodeURIComponent(symbol)}`),
    staleTime: LIVE_INTERVAL,
    refetchInterval: (query) => pollWhile(query.state.data?.isMarketOpen),
  })
}

export function historyQuery(symbol: string, chartRange: ChartRange) {
  const { range, interval } = CHART_RANGES[chartRange]
  return queryOptions({
    queryKey: ["stocks", symbol, "history", chartRange],
    queryFn: () =>
      getJson<History>(
        `/api/stocks/${encodeURIComponent(symbol)}/history?range=${range}&interval=${interval}`
      ),
    staleTime: 60 * SECOND,
  })
}

export function searchQuery(query: string) {
  return queryOptions({
    queryKey: ["stocks", "search", query],
    queryFn: () =>
      getJson<SearchResult[]>(
        `/api/stocks/search?q=${encodeURIComponent(query)}`
      ),
    staleTime: 60 * 60 * SECOND,
  })
}
