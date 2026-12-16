import { isIntraday, isSamePeriod } from "./history-params"
import type { Candle, History, Quote } from "./types"

/** Candle length in seconds, for intervals under a day like `5m` or `1h`. */
function getIntradayStep(interval: string) {
  const amount = Number.parseInt(interval, 10)
  return interval.endsWith("h") ? amount * 60 * 60 : amount * 60
}

/**
 * Folds the latest quote into a price history, so the chart moves with the
 * price between its own, slower, refreshes. Leaves the history alone when the
 * market is closed, or when the quote is older than its last candle.
 */
export function withLivePrice(history: History, quote: Quote | undefined) {
  const last = history.candles.at(-1)
  if (
    !last ||
    !quote?.isMarketOpen ||
    quote.symbol !== history.symbol ||
    quote.updatedAt < last.time
  ) {
    return history
  }

  const { price, updatedAt } = quote
  const { interval } = history
  let time: number
  if (isIntraday(interval)) {
    // Candles line up with the open, so count whole steps on from the last.
    const step = getIntradayStep(interval)
    time = last.time + Math.floor((updatedAt - last.time) / step) * step
  } else {
    time = isSamePeriod(last.time, updatedAt, interval) ? last.time : updatedAt
  }

  if (time === last.time) {
    // The quote's day figures are only exact for daily candles.
    const isDaily = interval === "1d"
    const updated: Candle = {
      ...last,
      high: Math.max(last.high, price, (isDaily && quote.dayHigh) || price),
      low: Math.min(last.low, price, (isDaily && quote.dayLow) || price),
      close: price,
      volume: (isDaily && quote.volume) || last.volume,
    }
    return { ...history, candles: [...history.candles.slice(0, -1), updated] }
  }

  // A new period has begun that the history doesn't include yet.
  const isNewDay = !isIntraday(interval)
  const next: Candle = {
    time,
    open: (isNewDay && quote.open) || price,
    high: (isNewDay && quote.dayHigh) || price,
    low: (isNewDay && quote.dayLow) || price,
    close: price,
    volume: (isNewDay && quote.volume) || 0,
  }
  return { ...history, candles: [...history.candles, next] }
}
