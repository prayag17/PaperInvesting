import Link from "@/components/link"

import { TextSkeleton } from "@/components/loading"
import { formatAge } from "@/lib/format"
import { getStockNewsHref, getTicker } from "@/lib/market/symbol"
import type { NewsItem } from "@/lib/market/types"

import { SignalIcon } from "./news-flags"

/** Headlines that link to their publisher. */
export function StoryList({
  items,
  now,
  showCompanies = false,
}: {
  items: NewsItem[]
  /** Unix seconds. */
  now: number
  showCompanies?: boolean
}) {
  return (
    <ul className="flex flex-col">
      {items.map(({ url, title, source, publishedAt, companies, event }) => (
        <li
          key={url}
          className="flex flex-col gap-1 border-b py-3 first:pt-0 last:border-b-0 last:pb-0"
        >
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-pretty break-words underline-offset-4 hover:underline"
          >
            {title}
          </a>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>
              {source}, {formatAge(publishedAt, now)}
            </span>
            {event ? (
              <span className="inline-flex items-center gap-1">
                <SignalIcon signal={event.signal} className="size-3.5" />
                {event.signal.label}
              </span>
            ) : null}
            {showCompanies
              ? companies.map(({ symbol, name }) => (
                  <Link
                    key={symbol}
                    href={getStockNewsHref(symbol)}
                    title={name}
                    className="font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    {getTicker(symbol)}
                  </Link>
                ))
              : null}
          </p>
        </li>
      ))}
    </ul>
  )
}

export function StoryListSkeleton({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-1 border-b py-3 first:pt-0 last:border-b-0 last:pb-0"
        >
          <TextSkeleton className={index % 3 === 1 ? "w-3/4" : "w-11/12"} />
          <span className="text-xs">
            <TextSkeleton className={index % 2 ? "w-48" : "w-36"} />
          </span>
        </div>
      ))}
    </div>
  )
}
