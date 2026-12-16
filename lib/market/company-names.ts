import { getTicker } from "./symbol"

/*
 * Works out which listed companies a headline is about. Names overlap a lot in
 * India: Reliance Power has nothing to do with Reliance Industries. So a name
 * counts once there's enough of it to point at a single company, and anything
 * that stays ambiguous is left out.
 */

export interface Company {
  symbol: string
  name: string
  marketCap: number
}

export interface CompanyMention {
  symbol: string
  name: string
  /** Where in the headline the name starts. */
  position: number
}

export type CompanyMatcher = (headline: string) => CompanyMention[]

/** What the press calls companies that go by another name on the exchange. */
const NICKNAMES: Record<string, string> = {
  airtel: "BHARTIARTL",
  "coal india": "COALINDIA",
  dmart: "DMART",
  "ge shipping": "GESHIP",
  hul: "HINDUNILVR",
  indigo: "INDIGO",
  lic: "LICI",
  lt: "LT",
  maruti: "MARUTI",
  mm: "M&M",
  nykaa: "NYKAA",
  paytm: "PAYTM",
  pnb: "PNB",
  policybazaar: "POLICYBZR",
  ril: "RELIANCE",
  sbi: "SBIN",
  "sun pharma": "SUNPHARMA",
  "vodafone idea": "IDEA",
  zomato: "ETERNAL",
}

/** After a name, these mean a sister company, a fund or the family instead. */
const OTHER_ENTITIES = new Set(
  "alternate amc capital caps family foundation fund funds group institutional mf mutual payments pe research securities sons trust trusts ventures wealth".split(
    " "
  )
)

/** Places, which start the names of many companies. */
const PLACES = new Set(
  "andhra asia asian assam bengal bihar chennai delhi goa gujarat gulf hyderabad india indian jammu karnataka kerala kolkata madras maharashtra mumbai nadu north orissa pune punjab rajasthan south tamil telangana uttar west".split(
    " "
  )
)

/** Can follow a shortened name in a headline that capitalizes every word. */
const HEADLINE_WORDS =
  /^(q[1-4]|fy\d+|h[12]|results?|shares?|stocks?|net|profit|revenue|sales|board|to|gets|wins|bags|promoters?|ceo|cfo|ipo|ofs|qip|bank|india|industries|labs|pharma|tech)$/

/** Names and tickers that usually mean something else in a headline. */
const AMBIGUOUS_WORDS = new Set([
  "abc",
  "bse",
  "esg",
  "gold",
  "idea",
  "mcx",
  "nifty",
])

/** How much bigger a company has to be to own a shared name, like Reliance. */
const DOMINANCE = 10

const LEGAL_SUFFIX = /[\s,]+(limited|ltd\.?)\s*$/i

interface Word {
  /** Lowercase, without punctuation. */
  text: string
  position: number
  isCapitalized: boolean
  isAllCaps: boolean
}

function toWords(text: string): Word[] {
  // Keeps `M&M`, `Dr.Reddy's` and `J.K.` in one piece.
  const matches = text.matchAll(/[\p{L}\p{N}]+(?:[&'’.][\p{L}\p{N}]+)*/gu)
  return Array.from(matches, (match) => {
    const word = match[0].replace(/['’]s$/i, "").replace(/[&'’.]/g, "")
    return {
      text: word.toLowerCase(),
      position: match.index,
      // Also true of `eClerx`.
      isCapitalized: /^(?:\p{Ll}?\p{Lu}|\p{N})/u.test(word),
      isAllCaps: /^[\p{Lu}\p{N}]+$/u.test(word),
    }
  })
}

/** `L&T Technology Services Limited` → `lt technology services` */
export function normalizeCompanyName(name: string) {
  return toWords(name.replace(LEGAL_SUFFIX, "").replace(/^the\s+/i, ""))
    .map(({ text }) => text)
    .join(" ")
}

/**
 * `corpus` is any ordinary prose. Words that turn up there in lowercase, such
 * as `page` or `global`, are too common to identify a company on their own.
 */
export function createCompanyMatcher(
  companies: Company[],
  corpus: string[]
): CompanyMatcher {
  const commonWords = new Set(
    corpus.flatMap((text) =>
      toWords(text)
        .filter(({ isCapitalized }) => !isCapitalized)
        .map(({ text }) => text)
    )
  )

  /** Every company whose name starts with these words, biggest first. */
  const byPrefix = new Map<string, Company[]>()
  const byFullName = new Map<string, Company>()
  const byTicker = new Map<string, Company>()

  for (const company of companies.toSorted(
    (a, b) => b.marketCap - a.marketCap
  )) {
    const name = normalizeCompanyName(company.name)
    const words = name.split(" ")
    for (let length = 1; length <= words.length; length++) {
      const prefix = words.slice(0, length).join(" ")
      const sharers = byPrefix.get(prefix)
      if (sharers) sharers.push(company)
      else byPrefix.set(prefix, [company])
    }
    if (!byFullName.has(name)) byFullName.set(name, company)

    const ticker = getTicker(company.symbol)
    if (ticker.length >= 3 && !AMBIGUOUS_WORDS.has(ticker.toLowerCase())) {
      byTicker.set(tickerKey(ticker), company)
    }
  }

  function findAt(words: Word[], start: number) {
    if (!words[start].isCapitalized) return null

    // The longest run of words that some company's name starts with.
    let length = 0
    let prefix = ""
    for (let end = start + 1; end <= words.length; end++) {
      const longer = words
        .slice(start, end)
        .map(({ text }) => text)
        .join(" ")
      if (!byPrefix.has(longer)) break
      prefix = longer
      length = end - start
    }

    for (const nickname of [2, 1]) {
      if (nickname < length) break
      const run = words.slice(start, start + nickname)
      const ticker = NICKNAMES[run.map(({ text }) => text).join(" ")]
      const company = ticker && byTicker.get(tickerKey(ticker))
      // Two letters, as in `L&T`, could be anything unless they're capitals.
      const isCertain = run[0].text.length > 2 || run[0].isAllCaps
      if (company && isCertain && !isOtherEntity(words[start + nickname])) {
        return { company, length: nickname }
      }
    }

    const next = words[start + length]
    if (length > 0) {
      const sharers = byPrefix.get(prefix)!
      const isVague =
        (length === 1 &&
          (prefix.length < 3 ||
            commonWords.has(prefix) ||
            AMBIGUOUS_WORDS.has(prefix))) ||
        prefix.split(" ").every((word) => PLACES.has(word))
      if (sharers.length === 1) {
        const isCertain =
          byFullName.has(prefix) ||
          (length > 1
            ? !isOtherEntity(next)
            : standsAlone(words[start - 1], next))
        if (!isVague && isCertain) return { company: sharers[0], length }
      } else if (length > 1 && byFullName.has(prefix)) {
        return { company: byFullName.get(prefix)!, length }
      } else if (
        !isVague &&
        standsAlone(words[start - 1], next) &&
        sharers[0].marketCap > sharers[1].marketCap * DOMINANCE
      ) {
        return { company: sharers[0], length }
      }
    }

    const company = words[start].isAllCaps
      ? byTicker.get(words[start].text)
      : undefined
    return company && !isOtherEntity(words[start + 1])
      ? { company, length: 1 }
      : null
  }

  return (headline) => {
    const words = toWords(headline)
    const mentions = new Map<string, CompanyMention>()
    for (let index = 0; index < words.length;) {
      const match = findAt(words, index)
      if (match) {
        const { symbol, name } = match.company
        if (!mentions.has(symbol)) {
          const { position } = words[index]
          mentions.set(symbol, { symbol, name, position })
        }
      }
      index += match?.length ?? 1
    }
    return [...mentions.values()]
  }
}

function tickerKey(ticker: string) {
  return ticker.replace(/[&-]/g, "").toLowerCase()
}

/**
 * Whether a single word is a company's short name, rather than a part of
 * something longer, such as a person or an unlisted sister company.
 */
function standsAlone(previous: Word | undefined, next: Word | undefined) {
  if (previous?.isCapitalized) return false
  // Headlines like to end with the name of the person they quote.
  if (!next) return !previous
  return !next.isCapitalized || HEADLINE_WORDS.test(next.text)
}

function isOtherEntity(word: Word | undefined) {
  return (
    word !== undefined && word.isCapitalized && OTHER_ENTITIES.has(word.text)
  )
}
