import "server-only"

import { cacheLife } from "next/cache"

import { addToArchive } from "@/lib/archive"
import { ANNOUNCEMENTS_FEED } from "@/lib/nse/reports"
import { fetchFeed, type FeedItem } from "@/lib/rss"

import { createCompanyMatcher } from "./company-names"
import { findSubject, readFiling, readHeadline } from "./news-signals"
import { getStockDirectory } from "./search"
import { getTicker } from "./symbol"
import type { MarketNews, NewsFlag, NewsItem, StockNews } from "./types"

/*
 * Headlines from publishers' own feeds and filings from the exchange, matched
 * to the companies they're about. We only show headlines, and link to the rest.
 */

const PRESS_FEEDS = [
  {
    source: "The Economic Times",
    url: "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms",
  },
  { source: "Mint", url: "https://www.livemint.com/rss/markets" },
  { source: "Mint", url: "https://www.livemint.com/rss/companies" },
  {
    source: "BusinessLine",
    url: "https://www.thehindubusinessline.com/markets/stock-markets/feeder/default.rss",
  },
  {
    source: "BusinessLine",
    url: "https://www.thehindubusinessline.com/companies/feeder/default.rss",
  },
  {
    source: "Business Standard",
    url: "https://www.business-standard.com/rss/markets-106.rss",
  },
  {
    source: "Business Standard",
    url: "https://www.business-standard.com/rss/companies-101.rss",
  },
  {
    source: "CNBC-TV18",
    url: "https://www.cnbctv18.com/commonfeeds/v1/cne/rss/market.xml",
  },
  {
    source: "CNBC-TV18",
    url: "https://www.cnbctv18.com/commonfeeds/v1/cne/rss/business.xml",
  },
  {
    source: "CNBC-TV18",
    url: "https://www.cnbctv18.com/commonfeeds/v1/cne/rss/earnings.xml",
  },
]

const MAX_AGE_DAYS = 30
const DAY_SECONDS = 24 * 60 * 60

/** How far back the market page looks for warnings and plus points. */
const MARKET_FLAG_DAYS = 7
const MARKET_FLAGS = 12
const MARKET_HEADLINES = 30
const MARKET_FILINGS = 15

/** Paperwork that every company files, whatever happens to it. */
const ROUTINE_FILING =
  /newspaper|net asset value|\bnav\b|analyst|investor meet|con\. call|trading window|loss of (share )?certificate|duplicate share|esop|esos|shareholders meeting|book closure|certificate under|-xbrl|general updates$|regulation 74/i

type Story = Pick<
  NewsItem,
  "title" | "url" | "source" | "publishedAt" | "isFiling"
>

interface NewsPool {
  /** Newest first. */
  items: NewsItem[]
  since: number
}

async function getNewsPool(): Promise<NewsPool> {
  "use cache"
  cacheLife("news")

  const [directory, filings, ...press] = await Promise.allSettled([
    getStockDirectory(),
    fetchFeed(ANNOUNCEMENTS_FEED),
    ...PRESS_FEEDS.map(({ url }) => fetchFeed(url)),
  ])
  // Without names there's nothing to match against, but any feed will do.
  if (directory.status === "rejected") throw directory.reason
  for (const result of [filings, ...press]) {
    if (result.status === "rejected") console.error(result.reason)
  }

  const articles = press.map((result) =>
    result.status === "fulfilled" ? result.value : []
  )
  const stories = await addToArchive<Story>(
    "news",
    [
      ...articles.flatMap((items, index) =>
        items.map(({ title, url, publishedAt }) => ({
          title,
          url,
          publishedAt,
          source: PRESS_FEEDS[index].source,
          isFiling: false,
        }))
      ),
      ...(filings.status === "fulfilled" ? filings.value : []).flatMap(
        toFiling
      ),
    ],
    {
      getId: ({ url }) => url,
      getTime: ({ publishedAt }) => publishedAt,
      maxAgeDays: MAX_AGE_DAYS,
    }
  )
  if (stories.length === 0) throw new Error("No news feed is available")

  const findCompanies = createCompanyMatcher(
    // Funds that trade like shares have no market cap, only similar names.
    directory.value.stocks.filter(({ marketCap }) => marketCap > 0),
    articles.flat().flatMap(({ title, description }) => [title, description])
  )
  // Publishers list a story in several feeds, and under more than one address.
  const unique = new Map<string, Story>()
  for (const story of stories) {
    const key = `${story.source} ${story.title.toLowerCase()}`
    if (!unique.has(key)) unique.set(key, story)
  }

  return {
    since: stories.at(-1)!.publishedAt,
    items: [...unique.values()].map((story) => {
      const mentions = findCompanies(story.title)
      const match = story.isFiling
        ? readFiling(story.title)
        : readHeadline(story.title)
      // A company files about itself, so there's no doubt who it's about.
      const subject = story.isFiling
        ? mentions[0]
        : match && findSubject(match, mentions)
      return {
        ...story,
        companies: (story.isFiling ? mentions.slice(0, 1) : mentions).map(
          ({ symbol, name }) => ({ symbol, name })
        ),
        event:
          match && subject
            ? { signal: match.signal, symbol: subject.symbol }
            : null,
      }
    }),
  }
}

/**
 * `X Limited has informed the Exchange regarding a new plant |SUBJECT: Updates`
 * becomes `X Limited: A new plant`.
 */
function toFiling({ title, description, url, publishedAt }: FeedItem): Story[] {
  const [text, subject = ""] = description.split(/\|\s*SUBJECT:\s*/i)
  const detail = text
    .replace(/^.*?has (informed|submitted)( to)? the Exchange,?\s*/i, "")
    .replace(/^(about|regarding|that|a copy of)\s+/i, "")
    .trim()
  if (!detail || ROUTINE_FILING.test(`${subject.trim()} ${detail}`)) return []

  // Some just repeat the subject, with a reference to the rule behind it.
  const summary = (detail.length > 8 ? detail : subject)
    .replace(/\s*-?\s*\(sub-para[^)]*\)\s*/gi, "")
    .replace(/^'|'(?=\.?$)/g, "")
    .replace(/[\s-]+$/, "")
  return [
    {
      title: `${title}: ${summary[0].toUpperCase()}${summary.slice(1)}`,
      url,
      publishedAt,
      source: "NSE filing",
      isFiling: true,
    },
  ]
}

export async function getMarketNews(): Promise<MarketNews> {
  "use cache"
  cacheLife("news")

  const { items } = await getNewsPool()
  const oldest = Date.now() / 1000 - MARKET_FLAG_DAYS * DAY_SECONDS
  const { warnings, pluses } = toFlags(
    items.filter(({ publishedAt }) => publishedAt >= oldest)
  )
  return {
    warnings: warnings.slice(0, MARKET_FLAGS),
    pluses: pluses.slice(0, MARKET_FLAGS),
    headlines: items
      .filter(({ isFiling, companies }) => !isFiling && companies.length > 0)
      .slice(0, MARKET_HEADLINES),
    filings: items.filter(({ isFiling }) => isFiling).slice(0, MARKET_FILINGS),
  }
}

export async function getStockNews(symbol: string): Promise<StockNews> {
  "use cache"
  cacheLife("news")

  // The directory only has the NSE, but the company is the same on the BSE.
  const listing = `${getTicker(symbol)}.NS`
  const { items, since } = await getNewsPool()
  const relevant = items.filter(({ companies }) =>
    companies.some((company) => company.symbol === listing)
  )
  return {
    ...toFlags(relevant.filter(({ event }) => event?.symbol === listing)),
    items: relevant,
    since,
  }
}

/** Puts reports of the same event together, so that it counts once. */
function toFlags(items: NewsItem[]) {
  const flags = new Map<string, NewsFlag>()
  for (const item of items) {
    if (!item.event) continue
    const { signal, symbol } = item.event
    const key = `${symbol} ${signal.id}`
    const flag = flags.get(key)
    if (flag) {
      flag.items.push(item)
    } else {
      const { name } = item.companies.find(
        (company) => company.symbol === symbol
      )!
      flags.set(key, { signal, symbol, name, items: [item] })
    }
  }

  // Items come newest first, so the flags already do too.
  const sorted = [...flags.values()].sort(
    (a, b) => Number(b.signal.isSerious) - Number(a.signal.isSerious)
  )
  return {
    warnings: sorted.filter(({ signal }) => signal.tone === "warning"),
    pluses: sorted.filter(({ signal }) => signal.tone === "plus"),
  }
}
