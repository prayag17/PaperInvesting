"use client"

import { useQuery } from "@tanstack/react-query"
import { useSyncExternalStore } from "react"

import { Term } from "@/components/term"
import { Card } from "@/components/ui/card"
import {
  formatCountdown,
  formatDay,
  formatMinuteOfDay,
  formatTimestamp,
} from "@/lib/format"
import {
  DAY_END,
  DAY_START,
  getCurrentTime,
  getMarketStatus,
  getMinuteOfDay,
  SESSIONS,
  type MarketStatus,
  type SessionId,
} from "@/lib/market/calendar"
import { indicesQuery } from "@/lib/market/queries"
import { cn } from "@/lib/utils"

import { MarketSkyline } from "./market-skyline"
import { IS_DELAYED } from "@/lib/config"

const SESSION_STYLES: Record<SessionId, { name: string; className: string }> = {
  preOpen: { name: "Pre-open", className: "bg-chart-1" },
  regularTrading: { name: "Regular trading", className: "bg-primary" },
  closingAuction: { name: "Closing auction", className: "bg-chart-2" },
  postClose: { name: "Post-close", className: "bg-chart-4" },
}

const COPY: Record<
  Exclude<MarketStatus["state"], "closed">,
  { title: string; countdown: string; detail: string }
> = {
  preOpen: {
    title: "Getting ready to open",
    countdown: "Opens in",
    detail:
      "Orders are being collected to settle each stock's first price. Regular trading starts at 9:15 am.",
  },
  regularTrading: {
    title: "Market open",
    countdown: "Closes in",
    detail:
      "Shares are being bought and sold, and prices change by the second until 3:30 pm.",
  },
  closingAuction: {
    title: "Settling closing prices",
    countdown: "Ends in",
    detail:
      "Regular trading is over. Orders for larger stocks are being pooled to set one closing price.",
  },
  matching: {
    title: "Trading has ended",
    countdown: "Post-close starts in",
    detail:
      "Closing prices are being confirmed. From 3:50 pm, you can still trade at them for ten minutes.",
  },
  postClose: {
    title: "Last orders of the day",
    countdown: "Ends in",
    detail: "Shares can still change hands, but only at today's closing price.",
  },
}

/** Whether the market is open, and how long until that changes. */
export function MarketBanner({ renderedAt }: { renderedAt: number }) {
  const now = useNow(renderedAt)
  // Not a suspense query: the clock works without Yahoo.
  const { data, dataUpdatedAt } = useQuery(indicesQuery)
  const lastTradeAt = data?.updatedAt ?? 0
  // Delayed prices say nothing about whether there's trading today.
  const status = getMarketStatus(
    now,
    IS_DELAYED ? undefined : { lastTradeAt, checkedAt: dataUpdatedAt / 1000 }
  )
  const { state, start, end, changesAt, nextHoliday } = status
  const progress = (now - start) / (end - start)
  const isClosed = state === "closed"
  const { title, countdown, detail } = isClosed
    ? {
        title: "Market closed",
        countdown: "Opens in",
        detail: describeClosure(status, lastTradeAt),
      }
    : COPY[state]

  return (
    <Card className="gap-0 py-0">
      <div data-reveal className="grid lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="flex flex-col justify-center gap-3 p-5">
          <h2 className="flex items-center gap-2.5 text-base font-semibold">
            <StateDot state={state} />
            {title}
          </h2>
          <p className="flex flex-col">
            <span className="text-muted-foreground">{countdown}</span>
            <span
              role="timer"
              className="text-4xl font-semibold tracking-tight tabular-nums"
            >
              {formatCountdown(changesAt - now)}
            </span>
          </p>
          <p className="max-w-prose leading-relaxed text-pretty">{detail}</p>
          {nextHoliday ? (
            <p className="text-xs text-muted-foreground">
              Next holiday: {nextHoliday.name}, {formatDay(nextHoliday.date)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col">
          <MarketSkyline
            state={state}
            progress={progress}
            now={now}
            className="h-40 sm:h-44 lg:h-auto lg:min-h-44 lg:flex-1"
          />
          {isClosed ? (
            <ClosureTrack start={start} end={end} progress={progress} />
          ) : (
            <SessionTrack progress={progress} />
          )}
        </div>
      </div>
      <SessionLegend current={state} />
    </Card>
  )
}

/** The hours don't depend on anything, so these are there while it loads. */
export function SessionLegend({
  current,
}: {
  current?: MarketStatus["state"]
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t p-5 lg:grid-cols-4">
      {SESSIONS.map(({ id, start, end }) => (
        <div key={id} className="flex gap-2.5">
          <span
            aria-hidden
            className={cn(
              "mt-1.5 size-2 shrink-0",
              SESSION_STYLES[id].className
            )}
          />
          <div>
            <dt className={cn(id === current && "font-semibold")}>
              <Term id={id}>{SESSION_STYLES[id].name}</Term>
              {id === current ? " (now)" : null}
            </dt>
            <dd className="text-muted-foreground tabular-nums">
              {formatMinuteOfDay(start)} to {formatMinuteOfDay(end)}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  )
}

function describeClosure(
  { reason, holiday, changesAt }: MarketStatus,
  lastTradeAt: number
) {
  const opening = `Trading starts ${formatDay(changesAt)} at 9:15 am, Indian time.`
  switch (reason) {
    case "weekend":
      return `Closed for the weekend. ${opening}`
    case "holiday":
      return `Closed for ${holiday}. ${opening}`
    case "noTrades":
      return `No trades since ${formatTimestamp(lastTradeAt)}, so today is probably a holiday. ${opening}`
    default:
      return opening
  }
}

function StateDot({ state }: { state: MarketStatus["state"] }) {
  if (state === "closed" || state === "matching") {
    return <span aria-hidden className="size-2.5 bg-muted-foreground" />
  }
  const { className } = SESSION_STYLES[state]
  return (
    <span aria-hidden className="relative size-2.5">
      <span
        className={cn(
          "absolute inset-0 opacity-60 motion-safe:animate-ping",
          className
        )}
      />
      <span className={cn("absolute inset-0", className)} />
    </span>
  )
}

const toPercent = (minute: number) =>
  `${((minute - DAY_START) / (DAY_END - DAY_START)) * 100}%`

/** Today's sessions, filled in up to now. Lines up with the sun above it. */
function SessionTrack({ progress }: { progress: number }) {
  return (
    <div aria-hidden>
      <div className="relative h-2 bg-muted">
        {SESSIONS.map(({ id, start, end }) => (
          <span
            key={id}
            style={{
              left: toPercent(start),
              width: `calc(${toPercent(end)} - ${toPercent(start)})`,
            }}
            className={cn("absolute inset-y-0", SESSION_STYLES[id].className)}
          />
        ))}
        <span
          style={{ left: `${progress * 100}%` }}
          className="absolute inset-y-0 right-0 bg-card/70"
        />
        <NowMarker progress={progress} />
      </div>
      <div className="relative h-8 text-xs text-muted-foreground tabular-nums">
        {[9 * 60 + 15, 12 * 60, 15 * 60 + 30].map((minute) => (
          <span
            key={minute}
            style={{ left: toPercent(minute) }}
            className="absolute top-2 -translate-x-1/2 whitespace-nowrap first:translate-x-0 last:-translate-x-full"
          >
            {formatMinuteOfDay(minute)}
          </span>
        ))}
      </div>
    </div>
  )
}

/** From the last close to the next opening. Lines up with the moon above it. */
function ClosureTrack({
  start,
  end,
  progress,
}: {
  start: number
  end: number
  progress: number
}) {
  return (
    <div aria-hidden>
      <div className="relative h-2 bg-muted">
        <span
          style={{ width: `${progress * 100}%` }}
          className="absolute inset-y-0 left-0 bg-muted-foreground"
        />
        <NowMarker progress={progress} />
      </div>
      <div className="flex h-8 items-center justify-between gap-4 px-3 text-xs text-muted-foreground">
        <span>Closed {formatMoment(start)}</span>
        <span>Opens {formatMoment(end)}</span>
      </div>
    </div>
  )
}

/** `Mon, 9:15 am` */
function formatMoment(seconds: number) {
  return `${formatDay(seconds).slice(0, 3)}, ${formatMinuteOfDay(getMinuteOfDay(seconds))}`
}

function NowMarker({ progress }: { progress: number }) {
  return (
    <span
      style={{ left: `${progress * 100}%` }}
      className="absolute -inset-y-1 w-1 -translate-x-1/2 bg-foreground ring-2 ring-card"
    />
  )
}

function subscribeToSeconds(onChange: () => void) {
  const interval = setInterval(onChange, 1000)
  return () => clearInterval(interval)
}

/** Unix seconds, ticking. Hydrates with the time the server rendered at. */
function useNow(renderedAt: number) {
  return useSyncExternalStore(
    subscribeToSeconds,
    getCurrentTime,
    () => renderedAt
  )
}
