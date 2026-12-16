import { CircleCheckIcon, EyeIcon, OctagonAlertIcon } from "lucide-react"
import Link from "@/components/link"

import {
  CardSkeleton,
  ParagraphSkeleton,
  TextSkeleton,
} from "@/components/loading"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatAge } from "@/lib/format"
import type { NewsSignal } from "@/lib/market/news-signals"
import { getStockNewsHref } from "@/lib/market/symbol"
import type { NewsFlag } from "@/lib/market/types"
import { cn } from "@/lib/utils"

/** Told apart by shape as well as by color. */
export function SignalIcon({
  signal,
  className,
}: {
  signal: Pick<NewsSignal, "tone" | "isSerious">
  className?: string
}) {
  const [Icon, color, label] =
    signal.tone === "plus"
      ? [CircleCheckIcon, "text-gain", "Plus point"]
      : signal.isSerious
        ? [OctagonAlertIcon, "text-loss", "Serious warning"]
        : [EyeIcon, "text-warning", "Warning"]
  return (
    <>
      <Icon aria-hidden className={cn("shrink-0", color, className)} />
      <span className="sr-only">{label}: </span>
    </>
  )
}

/** Events from the news, with why they matter and where we read it. */
export function NewsFlags({
  title,
  description,
  flags,
  now,
  emptyMessage,
  showCompany = false,
}: {
  title: string
  description: string
  flags: NewsFlag[]
  /** Unix seconds. */
  now: number
  emptyMessage: string
  showCompany?: boolean
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {flags.length === 0 ? (
          <p className="leading-relaxed text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          <ul className="flex flex-col gap-5">
            {flags.map((flag) => (
              <Flag
                key={`${flag.symbol} ${flag.signal.id}`}
                flag={flag}
                now={now}
                showCompany={showCompany}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function Flag({
  flag: { signal, symbol, name, items },
  now,
  showCompany,
}: {
  flag: NewsFlag
  now: number
  showCompany: boolean
}) {
  const [latest, ...others] = items

  return (
    <li className="flex gap-3 border-t pt-4">
      <SignalIcon signal={signal} className="mt-0.5 size-5" />
      <div className="flex max-w-prose min-w-0 flex-col gap-1">
        <h3 className="text-base font-semibold text-pretty">
          {showCompany ? (
            <>
              <Link
                href={getStockNewsHref(symbol)}
                className="underline-offset-4 hover:underline"
              >
                {name}
              </Link>
              : {signal.label.toLowerCase()}
            </>
          ) : (
            signal.label
          )}
        </h3>
        <p className="text-pretty">
          <a
            href={latest.url}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-muted-foreground/60 underline-offset-4 hover:decoration-foreground"
          >
            {latest.title}
          </a>
        </p>
        <p className="text-xs text-muted-foreground">
          {latest.source}, {formatAge(latest.publishedAt, now)}
          {others.length > 0
            ? `, and ${others.length} more ${others.length === 1 ? "report" : "reports"}`
            : null}
        </p>
        <p className="leading-relaxed text-pretty text-muted-foreground">
          {signal.meaning}
        </p>
      </div>
    </li>
  )
}

export function NewsFlagsSkeleton({
  title,
  description,
  rows,
}: {
  title: string
  description: string
  rows: number
}) {
  return (
    <CardSkeleton
      title={title}
      description={description}
      contentClassName="flex flex-col gap-5"
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex gap-3 border-t pt-4">
          <Skeleton className="mt-0.5 size-5 shrink-0" />
          <div className="flex max-w-prose flex-1 flex-col gap-1">
            <span className="text-base">
              <TextSkeleton className={index % 2 ? "w-72" : "w-56"} />
            </span>
            <TextSkeleton className="w-11/12" />
            <span className="text-xs">
              <TextSkeleton className="w-40" />
            </span>
            <div className="leading-relaxed">
              <ParagraphSkeleton lines={2} />
            </div>
          </div>
        </div>
      ))}
    </CardSkeleton>
  )
}
