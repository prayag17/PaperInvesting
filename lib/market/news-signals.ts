/*
 * Reads headlines for events that matter to someone who holds a share for
 * years. These are plain patterns rather than a language model, so they can
 * misread a headline. The app always shows the headline next to the flag.
 *
 * Share price moves, broker targets and tips don't count: they're opinions
 * about the price, not news about the business.
 */

import { IS_PERSONAL_INSTANCE } from "@/lib/config"

export type SignalTone = "warning" | "plus"

export interface NewsSignal {
  id: string
  tone: SignalTone
  isSerious: boolean
  /** What kind of event it is, in a few words. */
  label: string
  /** Why it matters and what to check next. */
  meaning: string
}

interface Rule extends NewsSignal {
  pattern: RegExp
  /** Looks like a match, but means something else. */
  except?: RegExp
  /**
   * The company can come after the event, as in "LIC buys a stake in Tata
   * Power". Otherwise it has to come before, as in "Tata Power wins an order".
   */
  hasTarget?: boolean
}

/** An event, and where in the text it's mentioned. */
export interface SignalMatch {
  signal: NewsSignal
  position: number
  /** Where the part of the sentence that reports the event ends. */
  clauseEnd: number
  hasTarget: boolean
}

const RAISED =
  "rises?|rose|jump(?:s|ed)?|surges?d?|soar(?:s|ed)?|grows?|grew|climb(?:s|ed)?|up|doubles?|triples?|zooms?|increases?d?|gains?|swells?|spikes?"
const FELL =
  "falls?|fell|drop(?:s|ped)?|slump(?:s|ed)?|plunges?d?|tanks?|declines?d?|slips?|slid(?:es)?|down|tumbles?d?|halves|shrinks?|dips?|decreases?d?|contracts?"
const PROFIT = "net profit|profit after tax|profits?|pat|earnings|net income"
const RATERS =
  "crisil|icra|care ratings?|care edge|fitch|moody'?s|s&p global|india ratings|ind-ra|acuite|brickwork|infomerics"
const BOSSES =
  "ceo|cfo|coo|md|managing director|chief executive|chief financial officer|whole-time director|chairman|chairperson"

const FILLER = "[^.;|]{0,50}?"

function words(source: string) {
  return new RegExp(`\\b(?:${source})`, "i")
}

/** The first rule that fits wins, so the gravest come first. */
const RULES: Rule[] = [
  {
    id: "resolved",
    tone: "plus",
    isSerious: false,
    label: "A dispute was settled",
    meaning:
      "An uncertainty is gone, which lets the company plan again. Check what it cost: settling can still mean a large one-time payment.",
    pattern: words(
      `clean chit|(?:quash|dismiss|set aside|sets aside|drops?)(?:es|ed|s)?\\b${FILLER}\\b(?:order|case|plea|petition|demand|penalty|probe|charges)\\b|(?:settles?|settled)\\b${FILLER}\\b(?:dispute|case|litigation|lawsuit)\\b|wins?\\b${FILLER}\\b(?:arbitration|court case|legal battle)\\b`
    ),
  },
  {
    id: "fraud",
    hasTarget: true,
    tone: "warning",
    isSerious: true,
    label: "Fraud or accounting concerns",
    meaning: IS_PERSONAL_INSTANCE
      ? "If the accounts can't be trusted, no other number about the company can be either. Wait for an independent report before buying, however cheap it looks."
      : "If the accounts can't be trusted, no other number about the company can be either, until an independent report is out.",
    pattern: words(
      "frauds?\\b|scam\\b|forged|forgery|embezzl|siphon|diversion of funds|money[- ]laundering|misappropriat|falsif|cooked books|(?:accounting|financial) (?:irregularit|lapse|discrepanc|fraud)|forensic (?:audit|review|probe)|whistle-?blower|insider[- ]trading"
    ),
    except:
      /\b(anti-?fraud|fraud[- ](detection|prevention|management|risk|protection|analytics|and credit)|(detect|prevent|curb|fight|tackle|combat|against|led)\w* (\w+ )?frauds?)/i,
  },
  {
    id: "auditor",
    hasTarget: true,
    tone: "warning",
    isSerious: true,
    label: "The auditor left or objected",
    meaning:
      "Auditors check the accounts on your behalf. One that leaves early, or signs with reservations, may have seen something it didn't like. Read the reason it gave.",
    pattern: words(
      `auditors?\\b${FILLER}\\b(?:resign|quit|steps? down|qualified|adverse|disclaimer|red flag|concern)|resign(?:s|ed|ation)\\b${FILLER}\\bauditors?\\b`
    ),
  },
  {
    id: "default",
    hasTarget: true,
    tone: "warning",
    isSerious: true,
    label: "Trouble repaying its loans",
    meaning:
      "When a company can't repay, lenders come first and shareholders often get nothing. Many of these shares never recover.",
    pattern: words(
      `insolvency|bankruptcy|liquidation|wilful defaulter|defaults? (?:on|in)\\b|defaulted|loan default|debt restructuring|missed?\\b${FILLER}\\brepayment`
    ),
    except:
      /insolvency (resolution )?(code|law|board)|exits? insolvency|acquir|resolution plan|buys?/i,
  },
  {
    id: "investigation",
    hasTarget: true,
    tone: "warning",
    isSerious: true,
    label: "Under investigation",
    meaning:
      "Investigations take years and can end in fines, bans or nothing at all. Find out what's alleged, and whether it concerns the whole business or a small part.",
    pattern: words(
      `(?:ed|cbi|sfio|cci|enforcement directorate|income[- ]tax(?: department)?|i-t|dri|dggi)\\b${FILLER}\\b(?:raids?|search(?:es)?|probes?|summons?|surveys?|attach|arrest|notice)|raids?\\b|sebi\\b${FILLER}\\b(?:bars|bans|debars|probes?|investigat|show[- ]cause|penalt|fines)|show[- ]cause notice|(?:orders?|launch(?:es)?|opens?)\\b[^.;|]{0,15}?\\b(?:probe|investigation)\\b|(?:under|faces?) (?:probe|investigation|scrutiny)`
    ),
    except: /\b(closes|ends|drops) (the )?(probe|investigation)/i,
  },
  {
    id: "rating-down",
    hasTarget: true,
    tone: "warning",
    isSerious: true,
    label: "Credit rating cut",
    meaning:
      "Rating agencies judge whether a company can repay its loans. A cut makes new loans dearer, and is often an early sign of money trouble.",
    pattern: words(
      `(?:${RATERS})\\b${FILLER}\\b(?:downgrad|cuts?|lowers?|revises?\\b${FILLER}\\bnegative)|credit rating\\b${FILLER}\\b(?:downgrad|cut|lowered)|downgrad\\w*\\b${FILLER}\\bcredit rating`
    ),
  },
  {
    id: "drug-regulator",
    hasTarget: true,
    tone: "warning",
    isSerious: false,
    label: "Drug regulator raised issues",
    meaning:
      "The US is the biggest market for many Indian drug makers. Problems found at a factory can block its sales there until they're fixed, which can take a year or more.",
    pattern: words(
      `(?:us ?)?fda\\b${FILLER}\\b(?:warning letter|import alert|observations?|form[- ]?483|oai|rejects?|complete response)|(?:observations?|form[- ]?483|warning letter)\\b${FILLER}\\bfda\\b`
    ),
    except: /\b(zero|no|nil|without( any)?) (form[- ]?483|observations?)/i,
  },
  {
    id: "profit-down",
    tone: "warning",
    isSerious: false,
    label: "Profit fell",
    meaning:
      "Over the years a share price tends to follow profit. One weak quarter happens; look for several in a row.",
    pattern: words(
      `(?:${PROFIT})\\b(?:(?!\\b(?:${RAISED})\\b)[^.;|]){0,35}?\\b(?:${FELL})\\b|(?:${FELL}|lower)\\b (?:in )?(?:net )?(?:profit|pat)\\b`
    ),
  },
  {
    id: "loss",
    tone: "warning",
    isSerious: false,
    label: "Made a loss",
    meaning:
      "It spent more than it earned. See on the results page whether that's new, and whether it has the cash to last until things improve.",
    pattern: words(
      `(?:net )?loss\\b${FILLER}\\b(?:widens?|widened|rises?|rose|doubles?|grows?)|(?:posts?|reports?|swings? to|slips? (?:in)?to|reported)\\b[^.;|]{0,25}?\\bloss\\b`
    ),
    except: /loss (narrows?|shrinks?|reduces?|falls?|declines?)/i,
  },
  {
    id: "pledge",
    hasTarget: true,
    tone: "warning",
    isSerious: false,
    label: "Promoters pledged shares",
    meaning:
      "The owners borrowed against their own shares. If the price falls, the lender can sell them, which pushes the price down further.",
    pattern: words(
      `pledg(?:es?|ed|ing)\\b${FILLER}\\b(?:shares?|stake|equity)\\b|(?:shares?|stake)\\b${FILLER}\\bpledged\\b|creation of pledge`
    ),
    except: /\b(releas|revo[ck]|invocation lifted)/i,
  },
  {
    id: "insiders-sell",
    hasTarget: true,
    tone: "warning",
    isSerious: false,
    label: "A big owner is selling",
    meaning:
      "Promoters and early backers know the business best. They sell for many reasons, such as taxes or a fund closing, but ask why now and how much they keep.",
    pattern: words(
      `(?:promoters?|founders?|parent|private equity|co-founder)\\b${FILLER}\\b(?:sells?|selling|sold|offloads?|trims?|pares?|to sell|exits?|dilutes?)\\b|(?:sells?|offloads?|trims?|pares?|exits?)\\b[^.;|]{0,30}?\\bstake\\b|offer for sale|\\bofs\\b`
    ),
    except: /\bipo\b|\bdrhp\b/i,
  },
  {
    id: "boss-leaves",
    hasTarget: true,
    tone: "warning",
    isSerious: false,
    label: "A top manager is leaving",
    meaning:
      "A planned handover is normal. A sudden exit, above all of the finance chief, deserves a closer look at the latest results.",
    pattern: words(
      `(?:${BOSSES})\\b${FILLER}\\b(?:resigns?|resigned|resignation|quits?|steps? down|stepped down|sacked|removed|ousted)|(?:resigns?|resigned|resignation|steps? down|quits?)\\b${FILLER}\\b(?:${BOSSES})\\b`
    ),
  },
  {
    id: "operations",
    tone: "warning",
    isSerious: false,
    label: "Operations disrupted",
    meaning:
      "Lost production means lost sales for a while. Insurance and a quick restart can limit the damage, so check how long it's expected to last.",
    pattern: words(
      `(?:fire|explosion|blast) (?:at|in|breaks?)\\b|disruption of operations|(?:halts?|suspends?|stops?|shuts?)\\b[^.;|]{0,25}?\\b(?:production|operations|plants?|manufacturing)\\b|production (?:hit|halt|cut|loss)|workers?'? strike|cyber ?attack|data breach|ransomware|recalls?\\b[^.;|]{0,30}?\\b(?:vehicles?|cars?|units|products?|drugs?|bottles)`
    ),
  },
  {
    id: "legal",
    hasTarget: true,
    tone: "warning",
    isSerious: false,
    label: "Penalty or legal dispute",
    meaning:
      "Compare the amount with a year's profit. Most penalties and tax demands are small or get overturned; a few are large enough to hurt.",
    pattern: words(
      `penalt(?:y|ies)\\b|fined\\b|lawsuits?\\b|sues\\b|sued\\b|(?:gst|tax)\\b[^.;|]{0,20}?\\b(?:demand|notice)|arbitration claim|pendency of (?:any )?litigation|(?:court|tribunal|nclat|nclt)\\b${FILLER}\\b(?:against|rejects|orders)\\b`
    ),
  },
  {
    id: "contract-lost",
    tone: "warning",
    isSerious: false,
    label: "Lost an order",
    meaning:
      "Orders are next year's sales. Compare the size of this one with everything else on its books.",
    pattern: words(
      `(?:orders?|contracts?|tender|deal)\\b[^.;|]{0,25}?\\b(?:cancel|terminat|scrapped|called off)|(?:cancels?|terminates?|loses?)\\b[^.;|]{0,25}?\\b(?:order|contract)\\b`
    ),
  },
  {
    id: "dilution",
    hasTarget: true,
    tone: "warning",
    isSerious: false,
    label: "Issuing new shares",
    meaning:
      "New shares raise money, but each existing one then owns a smaller slice. Check what the money is for: growth can pay it back, plugging holes rarely does.",
    pattern: words(
      `qip\\b|qualified institution\\w* placement|rights issue|preferential (?:share )?(?:issue|allotment)|fund[- ]?raising via equity`
    ),
  },
  {
    id: "rating-up",
    hasTarget: true,
    tone: "plus",
    isSerious: false,
    label: "Credit rating raised",
    meaning:
      "Agencies that judge whether a company can repay its loans trust it more. New loans get cheaper, which leaves more profit.",
    pattern: words(
      `(?:${RATERS})\\b${FILLER}\\b(?:upgrad|raises?)|credit rating\\b${FILLER}\\b(?:upgrad|raised)|upgrad\\w*\\b${FILLER}\\bcredit rating`
    ),
  },
  {
    id: "profit-up",
    tone: "plus",
    isSerious: false,
    label: "Profit grew",
    meaning:
      "Growing profit is what lifts a share over the years. Check that it came from selling more, rather than from a one-off gain.",
    pattern: words(
      `(?:${PROFIT})\\b(?:(?!\\b(?:${FELL})\\b)[^.;|]){0,35}?\\b(?:${RAISED})\\b|(?:turns?|returns? to|swings? to)\\b[^.;|]{0,12}?\\b(?:profit|profitable)\\b|higher (?:net )?profit\\b`
    ),
  },
  {
    id: "loss-down",
    tone: "plus",
    isSerious: false,
    label: "Losing less than before",
    meaning:
      "It's moving in the right direction but still spends more than it earns. Check how long its cash will last at this pace.",
    pattern: words(
      "loss(?:es)? (?:narrows?|narrowed|shrinks?|reduces?|falls?)"
    ),
  },
  {
    id: "order-win",
    tone: "plus",
    isSerious: false,
    label: "Won new business",
    meaning:
      "Orders turn into sales over the coming months or years. Compare the amount with a year's sales to see whether it's big or just a headline.",
    pattern: words(
      `(?:wins?|won|bags?|bagged|secures?|secured|receives?|received|gets|lands|awarded|clinches)\\b[^.;|]{0,70}?\\b(?:orders?|contracts?|projects?|deals?|loa|letter of (?:award|intent))\\b|(?:signs?|signed|inks?)\\b[^.;|]{0,40}?\\b(?:orders?|contracts?|ppas?|power purchase agreements?)\\b|bagging/receiving of orders`
    ),
    except: /\b(tax|court|gst|demand|penalty|stop[- ]work) orders?\b/i,
  },
  {
    id: "approval",
    tone: "plus",
    isSerious: false,
    label: "Got a key approval",
    meaning:
      "It can now sell something new or go ahead with a plan. An approval opens the door; sales still have to follow.",
    pattern: words(
      `(?:us ?)?fda\\b${FILLER}\\b(?:approv|nod|clears?|clearance)|(?:approval|nod)\\b[^.;|]{0,20}?\\b(?:us ?)?fda\\b|(?:zero|no|nil) (?:form[- ]?483|observations?)|(?:gets?|receives?|secures?)\\b[^.;|]{0,30}?\\b(?:approval|nod|clearance|licen[cs]e)\\b`
    ),
  },
  {
    id: "debt-cut",
    tone: "plus",
    isSerious: false,
    label: "Paying off its loans",
    meaning:
      "Less debt means less interest to pay and more room for mistakes in a bad year.",
    pattern: words(
      `(?:prepay|repay|pares?|cuts?|reduces?|trims?|clears?)\\w*\\b[^.;|]{0,25}?\\bdebt\\b|debt[- ]free|becomes? net cash`
    ),
  },
  {
    id: "payout",
    tone: "plus",
    isSerious: false,
    label: "Returning money to shareholders",
    meaning:
      "A dividend or buyback is real cash leaving the company for its owners. It's a good sign when it comes out of profit, not out of loans.",
    pattern: words(
      `buy-?backs?\\b|(?:declares?|announces?|recommends?|approves?)\\b[^.;|]{0,40}?\\bdividend\\b|(?:interim|special|final) dividend`
    ),
  },
  {
    id: "insiders-buy",
    hasTarget: true,
    tone: "plus",
    isSerious: false,
    label: "Owners or big funds are buying",
    meaning:
      "People who know the business well are putting in more of their own money. It's encouraging, not a guarantee.",
    pattern: words(
      `(?:promoters?|founders?|parent|lic|mutual funds?)\\b${FILLER}\\b(?:buys?|raises?|hikes?|increases?|ups?|acquires?)\\b[^.;|]{0,20}?\\b(?:stake|shares|holding)\\b|releas\\w* of pledge|pledge\\b[^.;|]{0,20}?\\breleased`
    ),
  },
  {
    id: "expansion",
    tone: "plus",
    isSerious: false,
    label: "Expanding",
    meaning:
      "New factories and markets can bring growth for years, but they cost money first. Check that it can pay for them without heavy loans.",
    pattern: words(
      `(?:commissions?|commissioned|commences?|inaugurates?|opens?|sets? up|to set up|to build)\\b[^.;|]{0,40}?\\b(?:plants?|factory|facility|unit|capacity|hospital|data cent(?:er|re))\\b|(?:expands?|doubles?|to double|adds?|raises?)\\b[^.;|]{0,25}?\\bcapacity\\b|capacity expansion|(?:to invest|invests?)\\b[^.;|]{0,12}?(?:₹|rs\\.?|\\$)|commercial production`
    ),
  },
]

/** Roundups, tips, forecasts and price talk, which aren't events. */
const NOT_AN_EVENT =
  /\b(stocks? (to|in) (buy|watch|focus|news|radar)|stocks? picks?|(top|best) \d* ?(stocks|picks|gainers|losers)|\d+ (other )?(\w+ )?(stocks|shares|ipos)|these \d* ?stocks|should (you|investors)|buy,? (or )?sell|buy or|target price|price target|multibagger|penny stock|technical(s| pick| view)|outlook|preview|market (live|wrap|today)|live updates|earnings today|results today|q[1-4] results (today|live)|brokerages?|upside|wealth creat|ipo (gmp|subscription|allotment)|explained|explainer|opinion|interview|top ?\d+@\d+|denies|denied|refutes?|no plans?|rumou?rs?|tech query|among (key )?(issues|gainers|losers|stocks))\b/i
/** Before an event, these make it a hope rather than a fact. */
const FORECAST =
  /\b(may|might|could|likely to|expected to|expects|forecast|estimates?|seen (rising|falling)|poll|targets?|aims?|eyes|plans|sees|hopes)\b/

/** `null` if the headline doesn't report an event we know how to read. */
export function readHeadline(headline: string): SignalMatch | null {
  // Questions sell papers, but report nothing.
  if (headline.includes("?") || NOT_AN_EVENT.test(headline)) return null
  const match = readFiling(headline)
  if (!match || FORECAST.test(headline.slice(0, match.position))) return null
  return match
}

/** Filings state facts, so there are no tips or forecasts to keep out. */
export function readFiling(text: string): SignalMatch | null {
  for (const { pattern, except, hasTarget = false, ...signal } of RULES) {
    const match = pattern.exec(text)
    if (match && !except?.test(text)) {
      const matchEnd = match.index + match[0].length
      const clauseLength = text.slice(matchEnd).search(/[,;|]\s/)
      const clauseEnd =
        clauseLength === -1 ? text.length : matchEnd + clauseLength
      return { signal, position: match.index, clauseEnd, hasTarget }
    }
  }
  return null
}

/**
 * The company an event happened to, out of those in the headline. One named
 * after a comma often only plays a part in the story, so it doesn't count: no
 * flag is better than a warning about the wrong company.
 */
export function findSubject<T extends { position: number }>(
  { position, clauseEnd, hasTarget }: SignalMatch,
  mentions: T[]
): T | null {
  const before = mentions.filter((mention) => mention.position <= position)
  if (!hasTarget) return before[0] ?? null
  const after = mentions.filter(
    (mention) => mention.position > position && mention.position < clauseEnd
  )
  return after[0] ?? before.at(-1) ?? null
}

/** Everything the app looks for, to explain itself. */
export const SIGNAL_KINDS: NewsSignal[] = RULES.map(
  ({ id, tone, isSerious, label, meaning }) => ({
    id,
    tone,
    isSerious,
    label,
    meaning,
  })
)
