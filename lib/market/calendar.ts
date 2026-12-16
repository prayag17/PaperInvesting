/*
 * When the NSE trades. Works from the clock alone, so it can count down to the
 * next session and doesn't need Yahoo to be up.
 *
 * Times of day are minutes since midnight in India, which has no daylight
 * saving. Everything else is in Unix seconds.
 */

const IST_OFFSET = 5.5 * 60 * 60
const MINUTE = 60
const DAY = 24 * 60 * MINUTE

export type SessionId =
  "preOpen" | "regularTrading" | "closingAuction" | "postClose"

export interface Session {
  id: SessionId
  start: number
  end: number
}

/** As of 7 December 2026, when the closing auction moved to 3:30 pm. */
export const SESSIONS: Session[] = [
  { id: "preOpen", start: 9 * 60, end: 9 * 60 + 15 },
  { id: "regularTrading", start: 9 * 60 + 15, end: 15 * 60 + 30 },
  { id: "closingAuction", start: 15 * 60 + 30, end: 15 * 60 + 40 },
  { id: "postClose", start: 15 * 60 + 50, end: 16 * 60 },
]

export const DAY_START = SESSIONS[0].start
export const DAY_END = SESSIONS[SESSIONS.length - 1].end
const TRADING_START = SESSIONS[1].start

/** Trades show up in Yahoo's data well before this on a normal day. */
const TRADES_EXPECTED_BY = TRADING_START + 30

/** Closed on these dates every year. */
const FIXED_HOLIDAYS: Record<string, string> = {
  "01-26": "Republic Day",
  "04-14": "Ambedkar Jayanti",
  "05-01": "Maharashtra Day",
  "08-15": "Independence Day",
  "10-02": "Gandhi Jayanti",
  "12-25": "Christmas",
}

/**
 * Holidays that move, such as Holi and Diwali. The NSE announces them each
 * December for the year ahead: add the year here, even if it's empty, once its
 * circular is out. Until then `getMarketStatus` spots them by the lack of
 * trades. Those of 2026 have all passed.
 */
const MOVING_HOLIDAYS: Record<string, Record<string, string>> = {
  "2026": {},
}

export interface MarketStatus {
  /** `matching` is the pause between the closing auction and post-close. */
  state: SessionId | "matching" | "closed"
  /** Why it's closed. */
  reason: "overnight" | "weekend" | "holiday" | "noTrades" | null
  holiday: string | null
  /** The stretch of time to draw: today's sessions, or the whole closure. */
  start: number
  end: number
  /** When the state changes. For `closed`, when regular trading starts. */
  changesAt: number
  /** The next weekday closure, if its year has been announced. */
  nextHoliday: { name: string; date: number } | null
}

export function getCurrentTime() {
  return Math.floor(Date.now() / 1000)
}

/** Midnight in India at the start of the day. */
function startOfDay(seconds: number) {
  return Math.floor((seconds + IST_OFFSET) / DAY) * DAY - IST_OFFSET
}

/** `2026-12-25` */
function toDateKey(day: number) {
  return new Date((day + IST_OFFSET) * 1000).toISOString().slice(0, 10)
}

function isWeekend(day: number) {
  const weekday = new Date((day + IST_OFFSET) * 1000).getUTCDay()
  return weekday === 0 || weekday === 6
}

function getHoliday(day: number) {
  const key = toDateKey(day)
  const date = key.slice(5)
  return (
    MOVING_HOLIDAYS[key.slice(0, 4)]?.[date] ?? FIXED_HOLIDAYS[date] ?? null
  )
}

export function getMinuteOfDay(seconds: number) {
  return (seconds - startOfDay(seconds)) / MINUTE
}

/**
 * `feed` is what Yahoo last told us. A session without trades must be a holiday
 * that we don't know about.
 */
export function getMarketStatus(
  now: number,
  feed?: { lastTradeAt: number; checkedAt: number }
): MarketStatus {
  const today = startOfDay(now)
  const minute = getMinuteOfDay(now)

  const hasNoTrades =
    feed !== undefined &&
    feed.lastTradeAt > 0 &&
    feed.lastTradeAt < today &&
    feed.checkedAt >= today + TRADES_EXPECTED_BY * MINUTE

  const isTradingDay = (day: number) =>
    !isWeekend(day) && !getHoliday(day) && !(day === today && hasNoTrades)

  const findTradingDay = (from: number, step: number) => {
    let day = from
    while (!isTradingDay(day)) day += step
    return day
  }

  const nextHoliday = findNextHoliday(today)

  if (isTradingDay(today) && minute >= DAY_START && minute < DAY_END) {
    const session = SESSIONS.find(
      ({ start, end }) => minute >= start && minute < end
    )
    const changesAt =
      session?.end ?? SESSIONS.find(({ start }) => start > minute)!.start
    return {
      state: session?.id ?? "matching",
      reason: null,
      holiday: null,
      start: today + DAY_START * MINUTE,
      end: today + DAY_END * MINUTE,
      changesAt: today + changesAt * MINUTE,
      nextHoliday,
    }
  }

  const hasEnded = minute >= DAY_END
  const previous = findTradingDay(hasEnded ? today : today - DAY, -DAY)
  const next = findTradingDay(hasEnded ? today + DAY : today, DAY)
  const opensAt = next + TRADING_START * MINUTE
  const holiday = isWeekend(today) ? null : getHoliday(today)

  return {
    state: "closed",
    reason: isWeekend(today)
      ? "weekend"
      : holiday
        ? "holiday"
        : hasNoTrades
          ? "noTrades"
          : "overnight",
    holiday,
    start: previous + DAY_END * MINUTE,
    end: opensAt,
    changesAt: opensAt,
    nextHoliday,
  }
}

function findNextHoliday(today: number) {
  for (let day = today + DAY; ; day += DAY) {
    if (!(toDateKey(day).slice(0, 4) in MOVING_HOLIDAYS)) return null
    const name = isWeekend(day) ? null : getHoliday(day)
    if (name) return { name, date: day }
  }
}
