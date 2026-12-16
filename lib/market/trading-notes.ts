import { formatOutOfHundred, formatTimes } from "@/lib/format"

import type { TradingSummary } from "./types"

/** Below this, most of the trading came and went within the day. */
const DAY_TRADING = 0.25
/** Above this, most buyers took the shares home. */
const KEEPING = 0.5
/** A smaller move in price is noise, in percent. */
const FLAT = 1

const BUSY = 1.5
export const UNUSUAL = 3

export interface TradingNote {
  /** Who seems to be behind it, in a few words. */
  label: string
  meaning: string
}

/** Puts a day's trading in words. A hint at what's going on, never proof. */
export function explainTrading({
  changePercent,
  deliveryShare,
}: Pick<TradingSummary, "changePercent" | "deliveryShare">): TradingNote {
  if (deliveryShare === null) {
    return {
      label: "Unknown",
      meaning: "The exchange didn't report how many shares buyers kept.",
    }
  }
  const kept = `Buyers kept ${formatOutOfHundred(deliveryShare * 100, "INR")} of every ₹100 traded`
  if (deliveryShare < DAY_TRADING) {
    return {
      label: "Mostly day traders",
      meaning: `${kept}. The rest was sold again the same day, and excitement like this often fades.`,
    }
  }
  if (deliveryShare < KEEPING) {
    return {
      label: "A mix",
      meaning: `${kept}, so both investors and day traders were at it.`,
    }
  }
  if (changePercent !== null && changePercent > FLAT) {
    return {
      label: "Bought to keep",
      meaning: `${kept}, and they pushed the price up. Someone may be building a stake.`,
    }
  }
  if (changePercent !== null && changePercent < -FLAT) {
    return {
      label: "Holders are leaving",
      meaning: `${kept}, but the price fell: sellers were in more of a hurry. Find out why.`,
    }
  }
  return {
    label: "Changed hands",
    meaning: `${kept}, yet the price barely moved. A large holding may have gone from one investor to another.`,
  }
}

export function describeBusyness({ timesUsual }: TradingSummary) {
  if (timesUsual >= UNUSUAL) return `${formatTimes(timesUsual)} a usual day`
  if (timesUsual >= BUSY) return "Busier than usual"
  return timesUsual < 0.5 ? "Quieter than usual" : "An ordinary day"
}
