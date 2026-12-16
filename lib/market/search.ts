import "server-only"

import MiniSearch from "minisearch"
import { cacheLife } from "next/cache"

import { fetchScreener, fetchSearch } from "@/lib/yahoo/endpoints"
import type { ScreenerFilter, YahooQuote } from "@/lib/yahoo/types"

import { NSE_STOCKS, SECTORS } from "./screener-params"
import { getTicker, toExchange } from "./symbol"
import type { SearchResult } from "./types"

/*
 * Full-text search over every stock on the NSE. Yahoo's own search only matches
 * the start of a name and returns a handful of results, so we build an index
 * and use Yahoo to fill in what it lacks: BSE listings, ETFs and former names.
 */

const CRORE = 1e7
const MAX_RESULTS = 20
const YAHOO_PAGE_SIZE = 250

/** Left out of initials, as in SBI for State Bank of India. */
const MINOR_WORDS = new Set(["and", "of", "the"])

export interface ListedStock {
  symbol: string
  name: string
  sector: string | null
  marketCap: number
  /** To work out the market cap at another price. `null` without a price. */
  shares: number | null
}

interface StockDirectory {
  fetchedAt: number
  stocks: ListedStock[]
}

/** Every stock on the NSE. */
export async function getStockDirectory(): Promise<StockDirectory> {
  "use cache"
  cacheLife("days")

  // The screener filters by sector but doesn't return it, so go through them
  // one by one. Some stocks have none and only turn up in the full list.
  const sectors = Object.entries(SECTORS).filter(([key]) => key !== "all")
  const [all, ...bySector] = await Promise.all([
    fetchAll(NSE_STOCKS),
    ...sectors.map(([, name]) =>
      fetchAll([...NSE_STOCKS, { operator: "eq", operands: ["sector", name] }])
    ),
  ])

  const sectorBySymbol = new Map(
    bySector.flatMap((quotes, index) =>
      quotes.map((quote) => [quote.symbol, sectors[index][1]] as const)
    )
  )

  return {
    fetchedAt: Date.now(),
    stocks: all.map((quote) => ({
      symbol: quote.symbol,
      name: quote.longName ?? quote.shortName ?? quote.symbol,
      sector: sectorBySymbol.get(quote.symbol) ?? null,
      marketCap: quote.marketCap ?? 0,
      shares:
        quote.marketCap && quote.regularMarketPrice
          ? quote.marketCap / quote.regularMarketPrice
          : null,
    })),
  }
}

async function fetchAll(filters: ScreenerFilter[]): Promise<YahooQuote[]> {
  const fetchPage = (page: number) =>
    fetchScreener({
      filters,
      sortField: "ticker",
      sortType: "ASC",
      size: YAHOO_PAGE_SIZE,
      offset: page * YAHOO_PAGE_SIZE,
    })

  const first = await fetchPage(0)
  const pageCount = Math.ceil(first.total / YAHOO_PAGE_SIZE)
  const rest = await Promise.all(
    Array.from({ length: Math.max(pageCount - 1, 0) }, (_, index) =>
      fetchPage(index + 1)
    )
  )
  // Pages can overlap if the list changes in between.
  const quotes = [first, ...rest].flatMap((page) => page.quotes)
  return [...new Map(quotes.map((quote) => [quote.symbol, quote])).values()]
}

/** Joins up `M&M`, `L&T` and `Reddy's`, and splits on everything else. */
function tokenize(text: string) {
  return text
    .toLowerCase()
    .replace(/[&'’.]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

/** `Hindustan Unilever Limited` → `hul` */
function getInitials(name: string) {
  const words = tokenize(name).filter((word) => !MINOR_WORDS.has(word))
  return words.length > 1 ? words.map((word) => word[0]).join("") : ""
}

type StockIndex = MiniSearch<ListedStock>

function createIndex(stocks: ListedStock[]): StockIndex {
  const index: StockIndex = new MiniSearch({
    idField: "symbol",
    fields: ["ticker", "name", "initials", "sector"],
    storeFields: ["symbol", "name", "sector", "marketCap"],
    tokenize,
    extractField: (stock, field) => {
      if (field === "ticker") return getTicker(stock.symbol)
      if (field === "initials") return getInitials(stock.name)
      return stock[field as keyof ListedStock] as string
    },
    searchOptions: {
      boost: { ticker: 4, name: 2, initials: 2 },
      prefix: true,
      // Typos are only worth guessing at in longer words.
      fuzzy: (term) => (term.length > 3 ? 0.2 : false),
      // Of two similar matches, people usually mean the bigger company.
      boostDocument: (_symbol, _term, stock) =>
        1 + Math.log10(1 + Number(stock?.marketCap ?? 0) / CRORE) / 3,
    },
  })
  index.addAll(stocks)
  return index
}

// The directory is cached by Next.js, but an index can't be serialized.
let currentIndex: { fetchedAt: number; index: StockIndex } | undefined

async function getIndex() {
  const { fetchedAt, stocks } = await getStockDirectory()
  if (currentIndex?.fetchedAt !== fetchedAt) {
    currentIndex = { fetchedAt, index: createIndex(stocks) }
  }
  return currentIndex.index
}

async function searchIndex(query: string): Promise<SearchResult[]> {
  const index = await getIndex()
  // Prefer stocks that match every word, but settle for some of them.
  const matches = index.search(query, { combineWith: "AND" })
  const hits = matches.length > 0 ? matches : index.search(query)

  return hits.slice(0, MAX_RESULTS).map((hit) => ({
    symbol: hit.symbol,
    name: hit.name,
    exchange: "NSE",
    sector: hit.sector,
  }))
}

async function searchYahoo(query: string): Promise<SearchResult[]> {
  const results = await fetchSearch(query)
  return results.flatMap((result): SearchResult[] => {
    const exchange = toExchange(result.exchange)
    if (!exchange || result.quoteType !== "EQUITY") return []
    return [
      {
        symbol: result.symbol,
        name: result.longname ?? result.shortname ?? result.symbol,
        exchange,
        sector: result.sector ?? null,
      },
    ]
  })
}

export async function searchStocks(query: string): Promise<SearchResult[]> {
  "use cache"
  cacheLife("hours")

  const [indexed, yahoo] = await Promise.allSettled([
    searchIndex(query),
    searchYahoo(query),
  ])
  // Either will do on its own.
  if (indexed.status === "rejected" && yahoo.status === "rejected") {
    throw indexed.reason
  }

  const results = new Map<string, SearchResult>()
  for (const source of [indexed, yahoo]) {
    if (source.status === "rejected") continue
    for (const result of source.value) {
      if (!results.has(result.symbol)) results.set(result.symbol, result)
    }
  }
  return [...results.values()].slice(0, MAX_RESULTS)
}
