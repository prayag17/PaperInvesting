/** Screener filters, as they appear in both the page's and the API's URL. */

import type { ScreenerFilter } from "@/lib/yahoo/types"

/** Every stock that trades on the NSE, as Yahoo's screener puts it. */
export const NSE_STOCKS: ScreenerFilter[] = [
  { operator: "eq", operands: ["region", "in"] },
  { operator: "eq", operands: ["exchange", "NSI"] },
]

export const MOVES = {
  all: "All",
  gainers: "Gainers",
  losers: "Losers",
} as const

export const CAPS = {
  all: "Any market cap",
  large: "Large (over ₹1 L Cr)",
  mid: "Mid (₹30,000 Cr – ₹1 L Cr)",
  small: "Small (under ₹30,000 Cr)",
} as const

export const SECTORS = {
  all: "All sectors",
  "basic-materials": "Basic Materials",
  "communication-services": "Communication Services",
  "consumer-cyclical": "Consumer Cyclical",
  "consumer-defensive": "Consumer Defensive",
  energy: "Energy",
  "financial-services": "Financial Services",
  healthcare: "Healthcare",
  industrials: "Industrials",
  "real-estate": "Real Estate",
  technology: "Technology",
  utilities: "Utilities",
} as const

/** Not P/E: Yahoo sorts by a different P/E from the one it returns. */
export const SORTS = {
  price: "Price",
  change: "Change",
  volume: "Volume",
  marketCap: "Market cap",
} as const

const ORDERS = { asc: "Ascending", desc: "Descending" } as const

export interface ScreenerParams {
  move: keyof typeof MOVES
  cap: keyof typeof CAPS
  sector: keyof typeof SECTORS
  sort: keyof typeof SORTS
  order: keyof typeof ORDERS
  page: number
}

export const DEFAULT_SCREENER_PARAMS: ScreenerParams = {
  move: "all",
  cap: "all",
  sector: "all",
  sort: "marketCap",
  order: "desc",
  page: 1,
}

const MAX_PAGE = 400

/** Anything missing or unknown falls back to its default. */
export function parseScreenerParams(
  searchParams: Pick<URLSearchParams, "get">
): ScreenerParams {
  function pick<T extends string>(
    key: string,
    options: Record<T, string>,
    fallback: T
  ) {
    const value = searchParams.get(key)
    return value !== null && Object.hasOwn(options, value)
      ? (value as T)
      : fallback
  }

  const defaults = DEFAULT_SCREENER_PARAMS
  const page = Number(searchParams.get("page"))

  return {
    move: pick("move", MOVES, defaults.move),
    cap: pick("cap", CAPS, defaults.cap),
    sector: pick("sector", SECTORS, defaults.sector),
    sort: pick("sort", SORTS, defaults.sort),
    order: pick("order", ORDERS, defaults.order),
    page:
      Number.isInteger(page) && page > 0
        ? Math.min(page, MAX_PAGE)
        : defaults.page,
  }
}

/** Leaves defaults out to keep URLs short. Includes the `?` when needed. */
export function toScreenerSearch(params: ScreenerParams) {
  const searchParams = new URLSearchParams()
  for (const key of Object.keys(params) as (keyof ScreenerParams)[]) {
    if (params[key] !== DEFAULT_SCREENER_PARAMS[key]) {
      searchParams.set(key, String(params[key]))
    }
  }
  return searchParams.size > 0 ? `?${searchParams}` : ""
}
