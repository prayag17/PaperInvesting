import "server-only"

import { cacheLife } from "next/cache"

import { addToArchive } from "@/lib/archive"
import { IS_DELAYED } from "@/lib/config"
import {
  fetchReportedDeals,
  fetchTradedStocks,
  type Day,
  type ReportedDeal,
  type TradedStock,
} from "@/lib/nse/reports"

import { getAsOf } from "./delay"
import { getStockDirectory, type ListedStock } from "./search"
import { median } from "./statistics"
import { getTicker } from "./symbol"
import type {
  DealGroup,
  DealParty,
  MarketActivity,
  StockActivity,
  TradingSummary,
  UnusualStock,
} from "./types"

/*
 * Spots unusual trading from the exchange's end-of-day reports. Amounts are in
 * rupees rather than shares, because a split multiplies the number of shares.
 */

const CRORE = 1e7
const DAY_SECONDS = 24 * 60 * 60
const IST_OFFSET_SECONDS = 5.5 * 60 * 60

/** The latest session, and the ones that make up a usual day. */
const SESSIONS = 21
/** Newer listings don't have a usual day yet. */
const MIN_SESSIONS = 11
/** Enough to go past weekends and holidays. */
const MAX_DAYS_BACK = 45
const PARALLEL_REQUESTS = 5

/** What it takes to stand out. Below the floor, one trade is enough to. */
const UNUSUAL_TIMES = 3
const UNUSUAL_VALUE = 10 * CRORE
const UNUSUAL_LIMIT = 30

/** A bigger fall is a split or bonus issue, which the reports don't adjust. */
const MAX_FALL = 0.25

const DEALS_MAX_AGE_DAYS = 90
/** Someone who sells this much of what they bought was only passing through. */
const DAY_TRADE_OVERLAP = 0.9

const INSTITUTION =
  /\b(fund|funds|mutual|mf|insurance|assurance|pension|provident|superannuation|bank|sovereign|monetary authority|government|investment authority|sicav|ucits|etf|goldman sachs|morgan stanley|societe generale|bnp paribas|citigroup|jp ?morgan|nomura|vanguard|blackrock|fidelity)\b/i

interface SessionReport {
  day: Day
  stocks: Map<string, TradedStock>
}

/** Past sessions never change, so they're kept for as long as the app runs. */
const reports = new Map<Day, Promise<SessionReport | null>>()

function getSession(day: Day) {
  const known = reports.get(day)
  if (known) return known

  const report = fetchTradedStocks(day).then((stocks) => {
    // It may still be published later today.
    if (!stocks) reports.delete(day)
    return (
      stocks && {
        day,
        stocks: new Map(stocks.map((stock) => [stock.ticker, stock])),
      }
    )
  })
  reports.set(day, report)
  report.catch(() => reports.delete(day))
  return report
}

/** Newest first. On a public instance, up to the session whose prices are shown. */
async function getSessions(): Promise<SessionReport[]> {
  const latest = IS_DELAYED ? (await getAsOf()).closedAt : Date.now() / 1000
  const now = latest + IST_OFFSET_SECONDS
  const weekdays = Array.from(
    { length: MAX_DAYS_BACK },
    (_, index) => new Date((now - index * DAY_SECONDS) * 1000)
  )
    .filter((date) => date.getUTCDay() % 6 !== 0)
    .map((date) => date.toISOString().slice(0, 10))

  const sessions: SessionReport[] = []
  for (
    let start = 0;
    start < weekdays.length && sessions.length < SESSIONS;
    start += PARALLEL_REQUESTS
  ) {
    const batch = weekdays.slice(start, start + PARALLEL_REQUESTS)
    for (const session of await Promise.all(batch.map(getSession))) {
      if (session) sessions.push(session)
    }
  }
  if (sessions.length === 0) throw new Error("No trading reports available")

  const recent = sessions.slice(0, SESSIONS)
  const oldest = recent.at(-1)!.day
  for (const day of reports.keys()) if (day < oldest) reports.delete(day)
  return recent
}

/** `null` if it didn't trade in the latest session, or is too new to compare. */
function summarize(
  ticker: string,
  sessions: SessionReport[]
): TradingSummary | null {
  const [{ day, stocks }, ...earlier] = sessions
  const latest = stocks.get(ticker)
  const history = earlier.flatMap((session) => session.stocks.get(ticker) ?? [])
  if (!latest || history.length < MIN_SESSIONS - 1) return null

  const usualValue = median(history.map(({ value }) => value))
  if (!usualValue) return null
  const change = latest.close / latest.previousClose - 1

  return {
    day,
    changePercent: change < -MAX_FALL ? null : change * 100,
    value: latest.value,
    usualValue,
    timesUsual: latest.value / usualValue,
    deliveryShare: getDeliveryShare(latest),
    usualDeliveryShare: median(
      history.flatMap((stock) => getDeliveryShare(stock) ?? [])
    ),
  }
}

function getDeliveryShare({ delivered, volume }: TradedStock) {
  return delivered === null || volume === 0 ? null : delivered / volume
}

export async function getMarketActivity(): Promise<MarketActivity> {
  "use cache"
  cacheLife("hours")

  const [sessions, { stocks: directory }, deals] = await Promise.all([
    getSessions(),
    getStockDirectory(),
    getDeals(),
  ])

  const unusual = directory.flatMap((stock): UnusualStock[] => {
    const ticker = getTicker(stock.symbol)
    const summary = summarize(ticker, sessions)
    if (
      !summary ||
      // Funds that trade like shares have no market cap.
      !stock.marketCap ||
      summary.timesUsual < UNUSUAL_TIMES ||
      summary.value < UNUSUAL_VALUE
    ) {
      return []
    }
    const { close } = sessions[0].stocks.get(ticker)!
    return [
      {
        ...summary,
        symbol: stock.symbol,
        name: stock.name,
        close,
        // Today's market cap would give away today's price.
        marketCap:
          IS_DELAYED && stock.shares ? stock.shares * close : stock.marketCap,
      },
    ]
  })

  return {
    day: sessions[0].day,
    unusual: unusual
      .sort((a, b) => b.timesUsual - a.timesUsual)
      .slice(0, UNUSUAL_LIMIT),
    deals,
  }
}

export async function getStockActivity(symbol: string): Promise<StockActivity> {
  "use cache"
  cacheLife("hours")

  const ticker = getTicker(symbol)
  // The exchange reports its own trades, so the BSE's aren't in here.
  const isOnNse = symbol.endsWith(".NS")
  const [sessions, deals] = await Promise.all([
    isOnNse ? getSessions() : [],
    getDeals(),
  ])

  return {
    summary: sessions.length > 0 ? summarize(ticker, sessions) : null,
    sessions: sessions
      .flatMap(({ day, stocks }) => {
        const stock = stocks.get(ticker)
        if (!stock) return []
        const share = getDeliveryShare(stock)
        return [
          {
            day,
            value: stock.value,
            delivered: share === null ? null : share * stock.value,
          },
        ]
      })
      .reverse(),
    deals: deals.filter((deal) => getTicker(deal.symbol) === ticker),
  }
}

async function getDeals(): Promise<DealGroup[]> {
  "use cache"
  cacheLife("hours")

  const [{ stocks }, block, bulk] = await Promise.all([
    getStockDirectory(),
    fetchReportedDeals("block"),
    fetchReportedDeals("bulk"),
  ])
  const deals = await addToArchive<ReportedDeal>("deals", [...block, ...bulk], {
    // A client can report several trades at different prices.
    getId: (deal) =>
      [
        deal.kind,
        deal.day,
        deal.ticker,
        deal.client,
        deal.side,
        deal.quantity,
        deal.price,
      ].join("|"),
    getTime: ({ day }) => Date.parse(`${day}T18:00:00+05:30`) / 1000,
    maxAgeDays: DEALS_MAX_AGE_DAYS,
  })

  const listed = new Map(
    stocks.map((stock) => [getTicker(stock.symbol), stock] as const)
  )
  // The archive still collects new deals; they're shown once they're old enough.
  const shownUntil = IS_DELAYED ? (await getAsOf()).day : null
  const shown = shownUntil
    ? deals.filter(({ day }) => day <= shownUntil)
    : deals
  const groups = Map.groupBy(shown, ({ day, ticker }) => `${day} ${ticker}`)
  return [...groups.values()]
    .map((group) => toDealGroup(group, listed.get(group[0].ticker)))
    .sort((a, b) => b.day.localeCompare(a.day) || b.value - a.value)
}

function toDealGroup(
  deals: ReportedDeal[],
  stock: ListedStock | undefined
): DealGroup {
  const { day, ticker, company } = deals[0]
  const buyers: DealParty[] = []
  const sellers: DealParty[] = []
  let dayTraders = 0

  for (const [client, trades] of Map.groupBy(deals, ({ client }) => client)) {
    const bought = sum(trades.filter(({ side }) => side === "buy"))
    const sold = sum(trades.filter(({ side }) => side === "sell"))
    const larger = Math.max(bought.quantity, sold.quantity)
    const smaller = Math.min(bought.quantity, sold.quantity)
    if (smaller >= larger * DAY_TRADE_OVERLAP) {
      dayTraders++
      continue
    }
    const isBuyer = bought.quantity > sold.quantity
    const { quantity, value } = isBuyer ? bought : sold
    const kept = larger - smaller
    const party = {
      name: toTitleCase(client),
      isInstitution: INSTITUTION.test(client),
      quantity: kept,
      value: (value / quantity) * kept,
    }
    if (isBuyer) buyers.push(party)
    else sellers.push(party)
  }

  const byValue = (a: DealParty, b: DealParty) => b.value - a.value
  const total = sum(deals)
  const value = Math.max(sumValues(buyers), sumValues(sellers))
  return {
    day,
    symbol: stock?.symbol ?? `${ticker}.NS`,
    name: stock?.name ?? company,
    kinds: [...new Set(deals.map(({ kind }) => kind))],
    price: total.value / total.quantity,
    buyers: buyers.sort(byValue),
    sellers: sellers.sort(byValue),
    dayTraders,
    value,
    shareOfCompany: stock?.marketCap ? value / stock.marketCap : null,
  }
}

function sum(deals: ReportedDeal[]) {
  let quantity = 0
  let value = 0
  for (const deal of deals) {
    quantity += deal.quantity
    value += deal.quantity * deal.price
  }
  return { quantity, value }
}

function sumValues(parties: DealParty[]) {
  return parties.reduce((total, { value }) => total + value, 0)
}

/** The exchange shouts: `SMALLCAP WORLD FUND INC` → `Smallcap World Fund Inc` */
function toTitleCase(name: string) {
  return name
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/(^|[\s(.&/-])\p{L}/gu, (match) => match.toUpperCase())
    .replace(
      /\b(Llp|Llc|Hdfc|Icici|Sbi|Uti|Hrti|Vcc|Mf|Ii|Iii|Plc|Aif|Lic|Bnp|Huf)\b/g,
      (match) => match.toUpperCase()
    )
}
