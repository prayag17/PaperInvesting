import "server-only"

import { cacheLife } from "next/cache"

import { fetchIndexValuations } from "@/lib/nse/reports"
import { fetchQuotes, fetchScreener } from "@/lib/yahoo/endpoints"
import type { ScreenerFilter, YahooQuote } from "@/lib/yahoo/types"

import { getStockProfile, NSE_STOCKS } from "./data"
import { IDEAS, IDEAS_MIN_MARKET_CAP, type IdeaId } from "./ideas"
import { median } from "./statistics"
import { getTicker, toExchange } from "./symbol"
import type { IndustryComparison, Peer, ValuationContext } from "./types"

const CRORE = 1e7
const DAY_SECONDS = 24 * 60 * 60
const IST_OFFSET_SECONDS = 5.5 * 60 * 60

/** Most Yahoo returns at once. The largest companies come first. */
const GROUP_SIZE = 250
/** Tiny companies have erratic prices and profits, which says little. */
const MIN_MARKET_CAP = 500 * CRORE
/** With fewer, one odd company decides what's typical. */
const MIN_COMPANIES = 4
const PEERS = 8
const DAYS_BACK = 10

/** What there is to compare a stock's P/E with. */
export async function getValuationContext(
  symbol: string
): Promise<ValuationContext> {
  const [industry, marketPeRatio] = await Promise.all([
    getIndustryComparison(symbol),
    // Only a yardstick, so carry on without it.
    getMarketPeRatio().catch((error) => {
      console.error(error)
      return null
    }),
  ])
  return { industry, marketPeRatio }
}

/** `null` if the company's line of business is unknown, or it's one of a kind. */
export async function getIndustryComparison(
  symbol: string
): Promise<IndustryComparison | null> {
  "use cache"
  cacheLife("hours")

  const [profile, [quote]] = await Promise.all([
    getStockProfile(symbol),
    fetchQuotes([symbol]),
  ])
  const stock = quote && toPeer(quote)
  if (!profile || !stock) return null

  for (const scope of ["industry", "sector"] as const) {
    const name = profile[scope]
    if (!name) continue
    const companies = await getCompanies(scope, name)
    const peRatios = companies.flatMap(({ peRatio }) => peRatio ?? [])
    if (peRatios.length < MIN_COMPANIES) continue

    return {
      name,
      scope,
      peRatio: median(peRatios),
      priceToBook: median(
        companies.flatMap(({ priceToBook }) => priceToBook ?? [])
      ),
      returnOnEquity: median(
        companies.flatMap(({ returnOnEquity }) => returnOnEquity ?? [])
      ),
      profitable: peRatios.length,
      total: companies.length,
      peers: findClosest(stock, companies),
    }
  }
  return null
}

async function getCompanies(
  scope: IndustryComparison["scope"],
  name: string
): Promise<Peer[]> {
  "use cache"
  cacheLife("hours")

  const filters: ScreenerFilter[] = [
    ...NSE_STOCKS,
    // The screener spells `Banks - Regional` with a dash of its own.
    { operator: "eq", operands: [scope, name.replace(" - ", "—")] },
    { operator: "gte", operands: ["intradaymarketcap", MIN_MARKET_CAP] },
  ]
  const { quotes } = await fetchScreener({
    filters,
    sortField: "intradaymarketcap",
    sortType: "DESC",
    size: GROUP_SIZE,
  })
  return quotes.flatMap((quote) => toPeer(quote) ?? [])
}

/** `null` outside India, or without a price. */
export function toPeer(quote: YahooQuote): Peer | null {
  const { regularMarketPrice, marketCap } = quote
  if (!toExchange(quote.exchange) || !regularMarketPrice || !marketCap) {
    return null
  }
  const peRatio = positive(quote.trailingPE)
  const priceToBook = positive(quote.priceToBook)
  return {
    symbol: quote.symbol,
    name: quote.longName ?? quote.shortName ?? quote.symbol,
    price: regularMarketPrice,
    marketCap,
    peRatio,
    priceToBook,
    // Price / book ÷ price / earnings leaves earnings / book.
    returnOnEquity: peRatio && priceToBook ? priceToBook / peRatio : null,
  }
}

/** Companies of a similar size face similar odds. */
function findClosest(stock: Peer, companies: Peer[]) {
  const distance = (peer: Peer) =>
    Math.abs(Math.log(peer.marketCap / stock.marketCap))
  const others = companies
    // The same company can be on both exchanges.
    .filter(({ symbol }) => getTicker(symbol) !== getTicker(stock.symbol))
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, PEERS - 1)
  return [stock, ...others].sort((a, b) => b.marketCap - a.marketCap)
}

/** P/E of the Nifty 50, as the exchange works it out. */
async function getMarketPeRatio(): Promise<number | null> {
  "use cache"
  cacheLife("hours")

  const now = Date.now() / 1000 + IST_OFFSET_SECONDS
  for (let daysAgo = 0; daysAgo < DAYS_BACK; daysAgo++) {
    const date = new Date((now - daysAgo * DAY_SECONDS) * 1000)
    if (date.getUTCDay() % 6 === 0) continue
    const indices = await fetchIndexValuations(date.toISOString().slice(0, 10))
    const nifty = indices?.find(({ name }) => name === "Nifty 50")
    if (nifty?.peRatio) return nifty.peRatio
  }
  return null
}

function positive(value: number | undefined) {
  return value !== undefined && value > 0 ? value : null
}

const IDEA_SIZE = 25

/** Companies that follow all of an idea's rules, largest first. */
export async function getIdeaStocks(
  id: IdeaId
): Promise<{ stocks: Peer[]; total: number }> {
  "use cache"
  cacheLife("hours")

  const { quotes, total } = await fetchScreener({
    filters: [
      ...NSE_STOCKS,
      {
        operator: "gte",
        operands: ["intradaymarketcap", IDEAS_MIN_MARKET_CAP],
      },
      ...IDEAS[id].rules.map(({ filter }) => filter),
    ],
    sortField: "intradaymarketcap",
    sortType: "DESC",
    size: IDEA_SIZE,
  })
  return { stocks: quotes.flatMap((quote) => toPeer(quote) ?? []), total }
}
