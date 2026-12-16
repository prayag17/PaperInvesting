const SYMBOL_PATTERN = /^[A-Z0-9&_-]{1,30}\.(NS|BO)$/

/**
 * Turns user input such as `reliance` or `M%26M.NS` into a Yahoo symbol, taking
 * NSE for granted when no exchange is given. Returns `null` if it can't be one.
 */
export function parseSymbol(input: string) {
  let symbol: string
  try {
    symbol = decodeURIComponent(input).trim().toUpperCase()
  } catch {
    return null
  }
  if (!symbol.includes(".")) symbol += ".NS"
  return SYMBOL_PATTERN.test(symbol) ? symbol : null
}

/** `RELIANCE.NS` → `RELIANCE` */
export function getTicker(symbol: string) {
  return symbol.replace(/\.(NS|BO)$/, "")
}

export function getLogoSrc(symbol: string) {
  return `/api/stocks/${encodeURIComponent(symbol)}/logo`
}

/** Names Yahoo's exchange code, or returns `null` outside India. */
export function toExchange(code: string) {
  if (code === "NSI") return "NSE"
  if (code === "BSE") return "BSE"
  return null
}

export function getStockHref(symbol: string) {
  return `/stocks/${encodeURIComponent(symbol)}` as const
}

export function getValuationHref(symbol: string) {
  return `${getStockHref(symbol)}/valuation` as const
}

export function getStockNewsHref(symbol: string) {
  return `${getStockHref(symbol)}/news` as const
}

export function getFinancialsHref(symbol: string) {
  return `${getStockHref(symbol)}/financials` as const
}
