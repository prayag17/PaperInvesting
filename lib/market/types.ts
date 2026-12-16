/** Shapes shared by the data layer, the API and the UI. */

import type { NewsSignal } from "./news-signals"

export interface Quote {
  /** Yahoo symbol, e.g. `RELIANCE.NS`. */
  symbol: string
  name: string
  exchange: "NSE" | "BSE"
  price: number
  change: number
  changePercent: number
  previousClose: number | null
  open: number | null
  dayHigh: number | null
  dayLow: number | null
  volume: number | null
  averageVolume: number | null
  marketCap: number | null
  peRatio: number | null
  fiftyTwoWeekHigh: number | null
  fiftyTwoWeekLow: number | null
  isMarketOpen: boolean
  /** Unix seconds of the last trade. */
  updatedAt: number
}

export interface IndexQuote {
  symbol: string
  name: string
  price: number
  change: number
  changePercent: number
}

export interface HeadlineIndex extends IndexQuote {
  /** Values through the latest session. Empty if they're unavailable. */
  trend: number[]
}

export interface Indices {
  headline: HeadlineIndex[]
  /** Best performing first. */
  sectors: IndexQuote[]
  isMarketOpen: boolean
  /** Unix seconds of the last update. */
  updatedAt: number
}

export interface Movers {
  gainers: Quote[]
  losers: Quote[]
  mostActive: Quote[]
  breadth: { advances: number; declines: number; unchanged: number }
}

export interface ScreenerPage {
  stocks: Quote[]
  total: number
  page: number
  pageSize: number
}

export interface Candle {
  /** Unix seconds at which the candle opened. */
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface History {
  symbol: string
  interval: string
  /** Close before the first candle. */
  previousClose: number | null
  candles: Candle[]
}

export interface StockProfile {
  sector: string | null
  industry: string | null
  website: string | null
  headquarters: string | null
  employees: number | null
  description: string | null
  valuation: {
    peRatio: number | null
    forwardPeRatio: number | null
    priceToBook: number | null
    priceToSales: number | null
    evToEbitda: number | null
    eps: number | null
    bookValue: number | null
    beta: number | null
  }
  /** Fractions, so 0.12 is 12%. */
  profitability: {
    returnOnEquity: number | null
    returnOnAssets: number | null
    operatingMargin: number | null
    netMargin: number | null
    revenueGrowth: number | null
    earningsGrowth: number | null
  }
  financials: {
    /** Currency the company reports in, which isn't always INR. */
    currency: string
    revenue: number | null
    ebitda: number | null
    freeCashFlow: number | null
    cash: number | null
    debt: number | null
    debtToEquity: number | null
    currentRatio: number | null
  }
  /** Fractions, so 0.12 is 12%. */
  shareholding: {
    dividendYield: number | null
    dividendRate: number | null
    sharesOutstanding: number | null
    insiders: number | null
    institutions: number | null
  }
  analysts: {
    count: number
    recommendation: string | null
    targetMean: number | null
    targetHigh: number | null
    targetLow: number | null
  } | null
}

export type Frequency = "annual" | "quarterly"

/**
 * What a company reported for a year or a quarter, in its own currency. Results
 * and cash flows cover the whole period; the balance sheet is its last day.
 */
export interface FinancialPeriod {
  /** Month the period ended in, as `2026-03`. */
  key: string
  /** Yahoo left the quarter out, so it's the year minus the other three. */
  isDerived: boolean

  revenue: number | null
  /** What it cost to make the goods or provide the services that were sold. */
  costOfRevenue: number | null
  operatingProfit: number | null
  /** Profit before interest and tax, one-offs included. */
  ebit: number | null
  interestExpense: number | null
  pretaxProfit: number | null
  tax: number | null
  /** The shareholders' part of the profit. */
  netProfit: number | null
  /** `netProfit` without one-offs. */
  underlyingProfit: number | null
  /** Gains and losses that aren't part of the usual business, before tax. */
  oneOffs: number | null

  operatingCashFlow: number | null
  freeCashFlow: number | null
  /** Positive when the company paid some. */
  dividendsPaid: number | null

  totalAssets: number | null
  totalLiabilities: number | null
  /** The shareholders' part of the net assets. */
  equity: number | null
  debt: number | null
  /** Including short-term investments. */
  cash: number | null
  currentAssets: number | null
  currentLiabilities: number | null
  receivables: number | null
  /** Adjusted for splits and bonus issues. */
  shares: number | null
}

export interface Financials {
  symbol: string
  /** Currency the company reports in, which isn't always INR. */
  currency: string
  /**
   * Banks, insurers and the like. Borrowing and lending is their trade, so
   * debt and cash flows don't mean what they do elsewhere.
   */
  isLender: boolean
  /** Oldest first, without gaps: a missing period has no values. */
  annual: FinancialPeriod[]
  quarterly: FinancialPeriod[]
  /** Unix seconds at which this was read. */
  fetchedAt: number
}

export interface SearchResult {
  symbol: string
  name: string
  exchange: "NSE" | "BSE"
  sector: string | null
}

export interface NewsItem {
  title: string
  url: string
  /** Who published it. */
  source: string
  /** Unix seconds. */
  publishedAt: number
  /** Sent to the exchange by the company itself. */
  isFiling: boolean
  companies: { symbol: string; name: string }[]
  /** What the headline says happened, and to which of the companies. */
  event: { signal: NewsSignal; symbol: string } | null
}

/** Something that happened to a company, and who reported it. */
export interface NewsFlag {
  signal: NewsSignal
  symbol: string
  name: string
  /** Newest first. */
  items: NewsItem[]
}

export interface MarketNews {
  /** Most serious first, then newest. */
  warnings: NewsFlag[]
  pluses: NewsFlag[]
  headlines: NewsItem[]
  filings: NewsItem[]
}

export interface StockNews {
  warnings: NewsFlag[]
  pluses: NewsFlag[]
  /** Newest first. */
  items: NewsItem[]
  /** When our oldest story of any company is from, in Unix seconds. */
  since: number
}

/** A day's trading against a usual day, which is the median of the last 20. */
export interface TradingSummary {
  day: string
  /** `null` right after a split or bonus issue, when prices don't compare. */
  changePercent: number | null
  /** In rupees. */
  value: number
  usualValue: number
  /** How many usual days' worth of trading it was. */
  timesUsual: number
  /** Fractions of the shares traded that buyers kept past the day. */
  deliveryShare: number | null
  usualDeliveryShare: number | null
}

export interface UnusualStock extends TradingSummary {
  symbol: string
  name: string
  close: number
  marketCap: number
}

export interface DealParty {
  name: string
  /** A fund, bank or insurer, going by its name. */
  isInstitution: boolean
  /** In rupees, less anything traded back the same day. */
  value: number
  quantity: number
}

/** Everyone who reported a big trade in a stock on one day. */
export interface DealGroup {
  day: string
  symbol: string
  name: string
  kinds: ("block" | "bulk")[]
  /** Average price. */
  price: number
  buyers: DealParty[]
  sellers: DealParty[]
  /** Traders who bought and sold about as much the same day. */
  dayTraders: number
  /** The larger of the two sides, in rupees. */
  value: number
  /** Fraction of the company that changed hands, if its size is known. */
  shareOfCompany: number | null
}

export interface MarketActivity {
  /** Latest session, as `2026-12-11`. */
  day: string
  unusual: UnusualStock[]
  /** Newest first, then by value. */
  deals: DealGroup[]
}

export interface StockActivity {
  /** `null` without enough history, or for stocks that aren't on the NSE. */
  summary: TradingSummary | null
  /** Oldest first. */
  sessions: {
    day: string
    value: number
    delivered: number | null
  }[]
  deals: DealGroup[]
}

export interface Peer {
  symbol: string
  name: string
  price: number
  marketCap: number
  peRatio: number | null
  priceToBook: number | null
  /** A fraction, so 0.12 is 12%. */
  returnOnEquity: number | null
}

export interface IndustryComparison {
  /** Name of the group, such as `Banks - Regional`. */
  name: string
  /** Falls back to the sector when the industry has too few companies. */
  scope: "industry" | "sector"
  /** Medians, so that a few extremes don't skew them. */
  peRatio: number | null
  priceToBook: number | null
  returnOnEquity: number | null
  /** How many companies the P/E is based on. */
  profitable: number
  total: number
  /** The closest in size, the stock itself included. Largest first. */
  peers: Peer[]
}

export interface ValuationContext {
  industry: IndustryComparison | null
  /** P/E of the Nifty 50, to compare with the market as a whole. */
  marketPeRatio: number | null
}
