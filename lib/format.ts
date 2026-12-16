const LOCALE = "en-IN"
const CRORE = 1e7
const LAKH_CRORE = 1e12

/** Shown in place of values that Yahoo doesn't have. */
export const NO_VALUE = "—"

const price = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const signedPrice = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
})
const signedPercent = new Intl.NumberFormat(LOCALE, {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
})
const percent = new Intl.NumberFormat(LOCALE, {
  style: "percent",
  maximumFractionDigits: 2,
})
const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 })
const dateTime = new Intl.DateTimeFormat(LOCALE, {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
})

// `Intl` can't decide between "Sep" and "Sept", and a server and a browser that
// disagree break hydration.
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")

type Value = number | null | undefined

/** Formats with `format`, or returns a dash if there's nothing to format. */
function optional(format: (value: number) => string) {
  return (value: Value) =>
    value === null || value === undefined ? NO_VALUE : format(value)
}

/** `1,284.70` */
export const formatNumber = optional((value) => price.format(value))

/** `₹1,284.70` */
export const formatPrice = optional((value) =>
  value < 0 ? `−₹${price.format(-value)}` : `₹${price.format(value)}`
)

/** `+5.90` */
export const formatChange = optional((value) => signedPrice.format(value))

/** Takes a percentage: 1.5 → `+1.50%` */
export const formatChangePercent = optional((value) =>
  signedPercent.format(value / 100)
)

/** Takes a fraction: 0.015 → `1.5%` */
export const formatPercent = optional((value) => percent.format(value))

export const formatInteger = optional((value) => integer.format(value))

export const formatDecimal = optional((value) => decimal.format(value))

/** Volumes and share counts: `1.36 Cr`, `4.59 L` */
export const formatQuantity = optional((value) => {
  if (value >= CRORE) return `${decimal.format(value / CRORE)} Cr`
  if (value >= 1e5) return `${decimal.format(value / 1e5)} L`
  return integer.format(value)
})

/** Large sums of rupees: `₹17.39 L Cr`, `₹11,214 Cr` */
export const formatRupees = optional((value) => {
  const sign = value < 0 ? "−" : ""
  const amount = Math.abs(value)
  if (amount >= LAKH_CRORE) {
    return `${sign}₹${decimal.format(amount / LAKH_CRORE)} L Cr`
  }
  const crores = amount / CRORE
  return `${sign}₹${(crores >= 100 ? integer : decimal).format(crores)} Cr`
})

/** Like `formatRupees`, for companies that report in another currency. */
export function formatAmount(value: Value, currency: string) {
  if (currency === "INR") return formatRupees(value)
  return optional((amount) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 2,
    }).format(amount)
  )(value)
}

/** Unix seconds → `Fri, 11 Dec, 3:39 pm IST` */
export function formatTimestamp(seconds: number) {
  return `${dateTime.format(seconds * 1000)} IST`
}

/**
 * Formats the ticks of an axis that reaches `max`. Unlike `formatAmount`, it
 * sticks to one unit: `₹0.5 L Cr`, `₹1 L Cr`.
 */
export function createAmountTickFormatter(max: number, currency: string) {
  if (currency !== "INR") {
    return (value: number) => formatAmount(value, currency)
  }
  const [unit, suffix] =
    max >= LAKH_CRORE ? [LAKH_CRORE, "L Cr"] : [CRORE, "Cr"]
  return (value: number) => {
    const sign = value < 0 ? "−" : ""
    return value === 0
      ? "₹0"
      : `${sign}₹${decimal.format(Math.abs(value) / unit)} ${suffix}`
  }
}

/** A part of every 100 in the currency: `₹18.4`, `−$2.5` */
export function formatOutOfHundred(value: number, currency: string) {
  return new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  })
    .format(Math.round(value * 10) / 10 || 0)
    .replace("-", "−")
}

/** `2026-03` → `Mar 2026` */
export function formatMonth(key: string) {
  const [year, month] = key.split("-")
  return `${MONTHS[Number(month) - 1]} ${year}`
}

/** A quarter by its last month: `2026-09` → `Jul–Sep 2026` */
export function formatQuarter(key: string) {
  const first = (Number(key.split("-")[1]) + 9) % 12
  return `${MONTHS[first]}–${formatMonth(key)}`
}

const WEEKDAYS =
  "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ")
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000

/** Unix seconds → `Monday, 14 Dec`, in India */
export function formatDay(seconds: number) {
  const date = new Date(seconds * 1000 + IST_OFFSET_MS)
  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`
}

/** Minutes since midnight → `3:30 pm` */
export function formatMinuteOfDay(minutes: number) {
  const hour = Math.floor(minutes / 60)
  const minute = String(Math.floor(minutes % 60)).padStart(2, "0")
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? "am" : "pm"}`
}

/** `1d 18h 5m`, `2h 14m`, and by the second within the last hour: `9m 05s` */
export function formatCountdown(seconds: number) {
  const days = Math.floor(seconds / 86_400)
  const hours = Math.floor((seconds % 86_400) / 3_600)
  const minutes = Math.floor((seconds % 3_600) / 60)
  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m ${String(Math.floor(seconds % 60)).padStart(2, "0")}s`
}

/** `2026-12-11` → `11 Dec` */
export function formatDate(day: string) {
  const [, month, date] = day.split("-").map(Number)
  return `${date} ${MONTHS[month - 1]}`
}

/** How long ago something happened: `5 min ago`, `3 hours ago`, `2 days ago` */
export function formatAge(seconds: number, now: number) {
  const minutes = Math.max(0, Math.floor((now - seconds) / 60))
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? "1 day ago" : `${days} days ago`
}

/** How many times as much: `4.2×`, `31×` */
export function formatTimes(value: number) {
  return `${value >= 10 ? integer.format(value) : decimal.format(Math.round(value * 10) / 10)}×`
}
