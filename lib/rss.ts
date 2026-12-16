import "server-only"

import { XMLParser } from "fast-xml-parser"

const TIMEOUT_MS = 10_000

const parser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
  htmlEntities: true,
})

export interface FeedItem {
  title: string
  description: string
  url: string
  /** Unix seconds. */
  publishedAt: number
}

/** The latest entries of an RSS feed. Incomplete ones are left out. */
export async function fetchFeed(url: string): Promise<FeedItem[]> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`${url} responded with ${response.status}`)

  const items = parser.parse(await response.text())?.rss?.channel?.item ?? []
  return [items].flat().flatMap((item: Record<string, unknown>): FeedItem[] => {
    const title = toPlainText(item.title)
    const link = String(item.link ?? "").trim()
    const publishedAt = parseDate(String(item.pubDate ?? ""))
    // Keeps `javascript:` and the like out of links.
    if (!title || !/^https?:\/\//i.test(link) || publishedAt === null) return []
    return [
      {
        title,
        description: toPlainText(item.description),
        url: link,
        publishedAt,
      },
    ]
  })
}

/** Publishers put HTML in places that call for text. */
function toPlainText(value: unknown) {
  return String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(amp|quot|apos|#0?39|nbsp);/g, (_, name: string) => {
      if (name === "amp") return "&"
      if (name === "quot") return '"'
      return name === "nbsp" ? " " : "'"
    })
    .replace(/[\s\u200b]+/g, " ")
    .trim()
}

function parseDate(value: string) {
  // The exchange leaves out the time zone: `13-Dec-2026 20:29:19`
  const isLocal = /^\d{1,2}-[a-z]{3}-\d{4} \d{2}:\d{2}/i.test(value)
  const time = Date.parse(
    isLocal ? `${value.replaceAll("-", " ")} GMT+0530` : value
  )
  return Number.isNaN(time) ? null : Math.floor(time / 1000)
}
