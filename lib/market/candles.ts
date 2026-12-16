import type { YahooChart } from "@/lib/yahoo/types"

import { isIntraday, isSamePeriod } from "./history-params"
import type { Candle } from "./types"

/** Turns Yahoo's columns of prices into candles, leaving out empty periods. */
export function toCandles(chart: YahooChart, interval: string) {
  const times = chart.timestamp ?? []
  const { open, high, low, close, volume } = chart.indicators.quote[0] ?? {}
  const candles: Candle[] = []

  for (let i = 0; i < times.length; i++) {
    const candle = {
      time: times[i],
      open: open?.[i],
      high: high?.[i],
      low: low?.[i],
      close: close?.[i],
    }
    // Yahoo fills in nulls for periods without trades.
    if (!isComplete(candle)) continue

    const previous = candles.at(-1)
    // Intraday data ends with the closing price, as a candle without trades.
    const isClosingPrice =
      isIntraday(interval) && i === times.length - 1 && !volume?.[i]
    if (
      previous &&
      (isClosingPrice || isSamePeriod(previous.time, candle.time, interval))
    ) {
      // Otherwise the last entry can be a live snapshot of the candle before
      // it. Its volume is today's, which that candle already includes.
      previous.high = Math.max(previous.high, candle.high)
      previous.low = Math.min(previous.low, candle.low)
      previous.close = candle.close
    } else {
      candles.push({ ...candle, volume: volume?.[i] ?? 0 })
    }
  }
  return candles
}

function isComplete(
  candle: Record<"open" | "high" | "low" | "close", number | null | undefined>
): candle is Record<"open" | "high" | "low" | "close", number> {
  return (
    candle.open != null &&
    candle.high != null &&
    candle.low != null &&
    candle.close != null
  )
}
