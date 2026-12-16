import { IS_PERSONAL_INSTANCE } from "@/lib/config"
import type { ScreenerFilter } from "@/lib/yahoo/types"

import type { TermId } from "./glossary"

/*
 * Starting points for someone who wants to own a company for years. Each one
 * is a question to ask of every stock on the NSE, as a few rules of thumb.
 */

const CRORE = 1e7

/** Smaller companies are riskier, and their figures less reliable. */
export const IDEAS_MIN_MARKET_CAP = 2_000 * CRORE

export interface Idea {
  title: string
  /** What these companies have in common. */
  summary: string
  /** What the list can't tell you, and what to check. */
  caution: string
  rules: { label: string; term: TermId; filter: ScreenerFilter }[]
}

const highReturn: Idea["rules"][number] = {
  label: "Earns over 15% on shareholders' money",
  term: "returnOnEquity",
  filter: { operator: "gt", operands: ["returnonequity.lasttwelvemonths", 15] },
}
const lowDebt: Idea["rules"][number] = {
  label: "Loans under half of shareholders' money",
  term: "debtToEquity",
  filter: {
    operator: "lt",
    operands: ["totaldebtequity.lasttwelvemonths", 50],
  },
}
const positiveCash: Idea["rules"][number] = {
  label: "The business brings in cash",
  term: "operatingCashFlow",
  filter: {
    operator: "gt",
    operands: ["cashfromoperations.lasttwelvemonths", 0],
  },
}

export const IDEAS = {
  steady: {
    title: "Solid businesses",
    summary:
      "They earn well on what they have, keep a good part of every sale and owe little. Companies like these can grow from their own profit.",
    caution: IS_PERSONAL_INSTANCE
      ? "Good companies are rarely a secret, so many of these are expensive. Check the price against the industry before you buy."
      : "Good companies are rarely a secret, so many of these have high P/Es. A good business and a good price are separate questions.",
    rules: [
      highReturn,
      lowDebt,
      {
        label: "Keeps over ₹10 of every ₹100 of sales",
        term: "netMargin",
        filter: {
          operator: "gt",
          operands: ["netincomemargin.lasttwelvemonths", 10],
        },
      },
      {
        label: "Profit grew over the past year",
        term: "earningsGrowth",
        filter: {
          operator: "gt",
          operands: ["netincome1yrgrowth.lasttwelvemonths", 0],
        },
      },
      positiveCash,
    ],
  },
  fairPrice: {
    title: "Quality at a fair price",
    summary:
      "They earn well and are still growing, yet you pay less than ₹20 for each ₹1 of yearly profit.",
    caution:
      "There's often a reason for a low price. Look for one-off gains in the profit, and for an industry at the top of its cycle, such as metals or sugar.",
    rules: [
      highReturn,
      {
        label: "P/E under 20",
        term: "peRatio",
        filter: {
          operator: "lt",
          operands: ["peratio.lasttwelvemonths", 20],
        },
      },
      {
        label: "Profit grew over the past year",
        term: "earningsGrowth",
        filter: {
          operator: "gt",
          operands: ["netincome1yrgrowth.lasttwelvemonths", 0],
        },
      },
      lowDebt,
      positiveCash,
    ],
  },
  growing: {
    title: "Growing fast",
    summary:
      "Sales and profit both grew by more than 20% in a year, without piling up loans.",
    caution:
      "One good year isn't a habit. See on the results page whether it grew in the years before, and whether the profit turned into cash.",
    rules: [
      {
        label: "Sales grew over 20%",
        term: "revenueGrowth",
        filter: {
          operator: "gt",
          operands: ["totalrevenues1yrgrowth.lasttwelvemonths", 20],
        },
      },
      {
        label: "Profit grew over 20%",
        term: "earningsGrowth",
        filter: {
          operator: "gt",
          operands: ["netincome1yrgrowth.lasttwelvemonths", 20],
        },
      },
      highReturn,
      lowDebt,
    ],
  },
  dividends: {
    title: "Rising dividends",
    summary:
      "They've raised their dividend at least three years in a row, and pay you more than 1.5% of the share price a year.",
    caution:
      "A dividend is never guaranteed. Make sure it comes out of profit, and remember that you pay income tax on it.",
    rules: [
      {
        label: "Dividend raised 3 years in a row",
        term: "dividendsPaid",
        filter: {
          operator: "gte",
          operands: ["consecutive_years_of_dividend_growth_count", 3],
        },
      },
      {
        label: "Pays over 1.5% a year",
        term: "dividendYield",
        filter: {
          operator: "gt",
          operands: ["forward_dividend_yield", 1.5],
        },
      },
      highReturn,
    ],
  },
  outOfFavor: {
    title: "Good but out of favor",
    summary:
      "The share price fell more than 20% in a year, while the company still earns well and owes little.",
    caution:
      "The market may know something the accounts don't show yet. Read the news and the latest quarter first, and expect to be patient.",
    rules: [
      {
        label: "Price down over 20% in a year",
        term: "yearRange",
        filter: {
          operator: "lt",
          operands: ["fiftytwowkpercentchange", -20],
        },
      },
      highReturn,
      lowDebt,
      positiveCash,
    ],
  },
} as const satisfies Record<string, Idea>

export type IdeaId = keyof typeof IDEAS

/**
 * The ones that go by the share price judge whether it's a good time to buy,
 * so they're for private use only.
 */
export const SHOWN_IDEAS: IdeaId[] = IS_PERSONAL_INSTANCE
  ? (Object.keys(IDEAS) as IdeaId[])
  : ["steady", "growing", "dividends"]

export const DEFAULT_IDEA: IdeaId = "steady"

export function parseIdea(value: unknown): IdeaId {
  return typeof value === "string" && SHOWN_IDEAS.includes(value as IdeaId)
    ? (value as IdeaId)
    : DEFAULT_IDEA
}
