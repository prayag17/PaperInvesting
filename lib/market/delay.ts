import "server-only"

import { cacheLife } from "next/cache"

import { PRICE_DELAY_DAYS } from "@/lib/config"
import {
  fetchTradedStocks,
  type Day,
  type TradedStock,
} from "@/lib/nse/reports"
import { fetchChart, type ChartWindow } from "@/lib/yahoo/endpoints"

/*
 * Prices from at least `PRICE_DELAY_DAYS` ago, for a public instance. Everything
 * is worked out as of the close of one past session, so the figures on a page
 * agree with each other.
 */

const DAY_SECONDS = 24 * 60 * 60
const IST_OFFSET_SECONDS = 5.5 * 60 * 60
/** Enough to go past the longest run of holidays. */
const LOOKBACK_DAYS = 20

export interface AsOf {
  /** The session whose prices are shown, as `2026-11-13`. */
  day: Day
  /** Unix seconds when its regular trading ended. */
  closedAt: number
}

/** `2026-11-13` → 3:30 pm that day in India, in Unix seconds. */
function getClosingTime(day: Day) {
  return Date.parse(`${day}T15:30:00+05:30`) / 1000
}

function toDay(seconds: number): Day {
  return new Date((seconds + IST_OFFSET_SECONDS) * 1000)
    .toISOString()
    .slice(0, 10)
}

/** Midnight in India at the start of the day. */
function getStartOfDay(day: Day) {
  return Date.parse(`${day}T00:00:00+05:30`) / 1000
}

/** The latest session that closed at least `PRICE_DELAY_DAYS` ago. */
export async function getAsOf(): Promise<AsOf> {
  "use cache"
  cacheLife("hours")

  const cutoff = Math.floor(Date.now() / 1000) - PRICE_DELAY_DAYS * DAY_SECONDS
  // The Nifty has a value for every session, holidays aside.
  const chart = await fetchChart("^NSEI", {
    period1: cutoff - LOOKBACK_DAYS * DAY_SECONDS,
    period2: cutoff,
    interval: "1d",
  })
  const closes = chart.indicators.quote[0]?.close ?? []
  const sessions = (chart.timestamp ?? [])
    .filter((_, index) => closes[index] != null)
    .map(toDay)
    .filter((day) => getClosingTime(day) <= cutoff)

  const day = sessions.at(-1)
  if (!day) throw new Error("No past session to show prices from")
  return { day, closedAt: getClosingTime(day) }
}

/** Every share traded on the NSE in a session, from its end-of-day report. */
export async function getTradedStocksOn(day: Day): Promise<TradedStock[]> {
  "use cache"
  cacheLife("days")

  const stocks = await fetchTradedStocks(day)
  if (!stocks) throw new Error(`The NSE has no report for ${day}`)
  return stocks
}

/** By ticker, such as `RELIANCE`. */
export async function getClosesOn(day: Day) {
  const stocks = await getTradedStocksOn(day)
  return new Map(stocks.map((stock) => [stock.ticker, stock]))
}

/** How far back each of Yahoo's ranges goes, in days. `max` is everything. */
const RANGE_DAYS: Record<string, number> = {
  "5d": 7,
  "1mo": 31,
  "3mo": 92,
  "6mo": 183,
  "1y": 366,
  "2y": 731,
  "5y": 1827,
  "10y": 3653,
}

/** The same stretch of time, but ending with the session that's shown. */
export function endWindowAt(
  window: ChartWindow,
  { day, closedAt }: AsOf
): ChartWindow | null {
  // An hour after the close takes in the closing auction.
  const end = closedAt + 60 * 60
  if ("period1" in window) {
    const period2 = Math.min(window.period2, end)
    return window.period1 < period2 ? { ...window, period2 } : null
  }

  const { range, interval } = window
  let period1: number
  if (range === "1d") period1 = getStartOfDay(day)
  else if (range === "ytd") period1 = getStartOfDay(`${day.slice(0, 4)}-01-01`)
  else if (range === "max") period1 = 0
  else period1 = end - (RANGE_DAYS[range] ?? 366) * DAY_SECONDS
  return { period1, period2: end, interval }
}
