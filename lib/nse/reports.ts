import "server-only"

/*
 * Files that the National Stock Exchange publishes for download every day.
 * Unlike its website, they're meant to be read by programs.
 */

const BASE_URL = "https://nsearchives.nseindia.com"
const TIMEOUT_MS = 20_000
const MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ")

export const ANNOUNCEMENTS_FEED = `${BASE_URL}/content/RSS/Online_announcements.xml`

/** A day as `2026-12-11`. */
export type Day = string

export interface TradedStock {
  ticker: string
  previousClose: number
  open: number
  high: number
  low: number
  close: number
  volume: number
  /** In rupees. */
  value: number
  /** Shares that buyers kept past the end of the day. */
  delivered: number | null
}

export type DealKind = "block" | "bulk"

export interface ReportedDeal {
  kind: DealKind
  day: Day
  ticker: string
  company: string
  client: string
  side: "buy" | "sell"
  quantity: number
  price: number
}

export interface IndexValuation {
  name: string
  close: number | null
  change: number | null
  changePercent: number | null
  peRatio: number | null
}

/** Ordinary shares, whether or not they can be traded within the day. */
const SHARE_SERIES = new Set(["EQ", "BE", "BZ"])

/** `null` when there was no trading, or the file isn't out yet. */
export async function fetchTradedStocks(
  day: Day
): Promise<TradedStock[] | null> {
  const rows = await fetchCsv(
    `/products/content/sec_bhavdata_full_${toFileDate(day)}.csv`
  )
  // On holidays the exchange serves the day before under the new name.
  if (!rows || parseDay(rows[0]?.[2]) !== day) return null

  return rows.flatMap((row): TradedStock[] => {
    const [ticker, series, , previousClose, open, high, low] = row
    const [close, , volume, valueInLakhs, , delivered] = row.slice(8)
    if (!SHARE_SERIES.has(series)) return []
    return [
      {
        ticker,
        previousClose: Number(previousClose),
        open: Number(open),
        high: Number(high),
        low: Number(low),
        close: Number(close),
        volume: Number(volume),
        value: Number(valueInLakhs) * 1e5,
        delivered: toNumber(delivered),
      },
    ]
  })
}

/** Close and P/E of every index of the exchange. `null` without trading. */
export async function fetchIndexValuations(
  day: Day
): Promise<IndexValuation[] | null> {
  const rows = await fetchCsv(
    `/content/indices/ind_close_all_${toFileDate(day)}.csv`
  )
  return (
    rows?.map((row) => ({
      name: row[0],
      close: toNumber(row[5]),
      change: toNumber(row[6]),
      changePercent: toNumber(row[7]),
      peRatio: toNumber(row[10]),
    })) ?? null
  )
}

/** Big trades of the latest session. The exchange doesn't offer older ones. */
export async function fetchReportedDeals(
  kind: DealKind
): Promise<ReportedDeal[]> {
  const rows = await fetchCsv(`/content/equities/${kind}.csv`)
  return (rows ?? []).flatMap((row): ReportedDeal[] => {
    const [date, ticker, company, client, side, quantity, price] = row
    const day = parseDay(date)
    // A day without any says so in a row of its own.
    if (!day || !toNumber(quantity) || !toNumber(price)) return []
    return [
      {
        kind,
        day,
        ticker,
        company,
        client,
        side: side.toUpperCase() === "SELL" ? "sell" : "buy",
        quantity: Number(quantity),
        price: Number(price),
      },
    ]
  })
}

/** Rows without the header. `null` if there's no such file. */
async function fetchCsv(path: string) {
  const response = await fetch(new URL(path, BASE_URL), {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error(`The NSE responded with ${response.status} for ${path}`)
  }
  const lines = (await response.text()).trim().split(/\r?\n/)
  return lines.slice(1).map(splitRow)
}

/** Handles quotes, since names can contain commas. */
function splitRow(line: string) {
  return Array.from(line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g), (match) =>
    (match[2] ?? match[1]).trim()
  )
}

function toNumber(value: string | undefined) {
  const number = Number(value)
  return value && !Number.isNaN(number) ? number : null
}

/** `11-Dec-2026` → `2026-12-11` */
function parseDay(date: string | undefined): Day | null {
  const [day, month, year] = date?.toUpperCase().split("-") ?? []
  const index = MONTHS.indexOf(month)
  if (index < 0) return null
  return `${year}-${String(index + 1).padStart(2, "0")}-${day.padStart(2, "0")}`
}

/** `2026-12-11` → `11122026` */
function toFileDate(day: Day) {
  return day.split("-").reverse().join("")
}
