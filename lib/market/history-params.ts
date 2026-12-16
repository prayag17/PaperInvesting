/** What the stock page's chart offers. Yahoo limits how far back each interval goes. */
export const CHART_RANGES = {
  "1D": { range: "1d", interval: "5m", label: "1 day" },
  "1W": { range: "5d", interval: "15m", label: "1 week" },
  "1M": { range: "1mo", interval: "1h", label: "1 month" },
  "6M": { range: "6mo", interval: "1d", label: "6 months" },
  "1Y": { range: "1y", interval: "1d", label: "1 year" },
  "5Y": { range: "5y", interval: "1wk", label: "5 years" },
  Max: { range: "max", interval: "1mo", label: "All time" },
} as const

export type ChartRange = keyof typeof CHART_RANGES

const RANGES = new Set("1d 5d 1mo 3mo 6mo 1y 2y 5y 10y ytd max".split(" "))
const INTERVALS = new Set(
  "1m 2m 5m 15m 30m 60m 90m 1h 4h 1d 5d 1wk 1mo 3mo".split(" ")
)

/** Intervals under a day, where the time matters as well as the date. */
export function isIntraday(interval: string) {
  return /^\d+[mh]$/.test(interval)
}

export type HistoryWindow =
  | { range: string; interval: string }
  | { period1: number; period2: number; interval: string }

/**
 * Reads `?range=1y&interval=1d` or `?from=2025-01-01&to=2025-06-30&interval=1d`.
 * `interval` defaults to `1d`, `range` to `1y` and `to` to now.
 */
export function parseHistoryWindow(
  searchParams: URLSearchParams
): HistoryWindow | { error: string } {
  const interval = searchParams.get("interval") ?? "1d"
  if (!INTERVALS.has(interval)) {
    return { error: `interval must be one of: ${[...INTERVALS].join(", ")}` }
  }

  const from = searchParams.get("from")
  if (from === null) {
    if (searchParams.has("to")) return { error: "to needs a from date" }
    const range = searchParams.get("range") ?? "1y"
    if (!RANGES.has(range)) {
      return { error: `range must be one of: ${[...RANGES].join(", ")}` }
    }
    return { range, interval }
  }

  if (searchParams.has("range")) {
    return { error: "Use either range or from and to, not both" }
  }
  const to = searchParams.get("to")
  const period1 = toUnixSeconds(from)
  // Rounded up to the minute so that requests can share a cache entry.
  const period2 =
    to === null ? Math.ceil(Date.now() / 60_000) * 60 : toUnixSeconds(to, true)
  if (period1 === null || period2 === null) {
    return { error: "from and to must be ISO 8601 dates" }
  }
  if (period1 >= period2) return { error: "from must be before to" }
  return { period1, period2, interval }
}

/** A bare date means that day in India; `to` includes the whole of it. */
function toUnixSeconds(value: string, endOfDay = false) {
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(value)
  const time = Date.parse(
    isDate ? `${value}T${endOfDay ? "23:59:59" : "00:00:00"}+05:30` : value
  )
  return Number.isNaN(time) ? null : Math.floor(time / 1000)
}
