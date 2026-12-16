import { formatDecimal, formatOutOfHundred, formatPercent } from "@/lib/format"

export interface GlossaryEntry {
  name: string
  /** Other names it goes by, to recognize it elsewhere. */
  alsoCalled?: string
  meaning: string
  /** What a high or low value tells you, and what to compare it with. */
  howToRead: string
  formula?: string
}

export interface GlossaryGroup {
  title: string
  description: string
  terms: Record<string, GlossaryEntry>
}

/** Every term the app uses, in the order that's easiest to learn them. */
export const GLOSSARY = {
  results: {
    title: "Sales and profit",
    description: "What came in, what it cost, and what was left",
    terms: {
      revenue: {
        name: "Sales",
        alsoCalled: "revenue, turnover or the top line",
        meaning:
          "All the money customers were billed for, before any costs. For a shop, it's the total on every receipt.",
        howToRead:
          "Look for steady growth, faster than prices rise in general. Big sales alone prove little, as a company can sell a lot and still lose money.",
      },
      lenderIncome: {
        name: "Income of a bank or insurer",
        alsoCalled: "total income or net revenue",
        meaning:
          "Banks and insurers don't sell goods. A bank earns the interest borrowers pay, less the interest it pays savers, plus fees. An insurer collects premiums and earns on its investments.",
        howToRead:
          "Look for steady growth. Very fast growth in lending deserves care, as loans handed out in a hurry go bad more often.",
      },
      lenderCosts: {
        name: "Running costs, claims and bad loans",
        alsoCalled: "operating expenses and provisions",
        meaning:
          "Staff and branches, what an insurer pays out, and the money a bank sets aside for loans that may not be repaid.",
        howToRead:
          "A sudden jump often means more borrowers have stopped paying. Look up the bank's gross NPA, its share of bad loans: under 2% is healthy.",
      },
      costOfRevenue: {
        name: "Cost of what it sold",
        alsoCalled: "cost of revenue or cost of goods sold",
        meaning:
          "What it took to make the goods or provide the service: materials, factory work, or the staff who serve clients.",
        howToRead:
          "When this grows faster than sales, the company earns less on each item. It may be unable to pass higher costs on to customers.",
      },
      operatingCosts: {
        name: "Other running costs",
        alsoCalled: "operating expenses",
        meaning:
          "What it takes to keep the business going whatever it sells: offices, marketing, management, and wear on equipment.",
        howToRead:
          "It should grow more slowly than sales. That's how companies become more profitable as they get bigger.",
      },
      operatingProfit: {
        name: "Operating profit",
        alsoCalled: "operating income",
        meaning:
          "What's left of sales after all running costs, but before interest and tax. It shows whether the business itself works.",
        howToRead:
          "If it's negative, the core business loses money, whatever the final profit says.",
        formula: "Sales − cost of what it sold − other running costs",
      },
      ebitda: {
        name: "EBITDA",
        alsoCalled:
          "earnings before interest, tax, depreciation and amortisation",
        meaning:
          "Operating profit before subtracting the yearly wear on buildings and machines. It's a rough idea of what the business earns in cash.",
        howToRead:
          "Useful to compare similar companies. Be careful where machines matter a lot, since worn-out ones do have to be replaced.",
        formula: "Operating profit + wear on equipment",
      },
      interest: {
        name: "Interest",
        alsoCalled: "finance costs",
        meaning: "What the company pays lenders for the money it borrowed.",
        howToRead:
          "It has to be paid in good years and bad. Operating profit of three times the interest or more is comfortable.",
      },
      oneOffs: {
        name: "Other income and one-offs",
        alsoCalled: "exceptional or unusual items",
        meaning:
          "Money that isn't from everyday trade, such as selling a building, gains on investments, or a debt that was written off.",
        howToRead:
          "Don't count on it happening again. A profit that depends on it says little about the business.",
      },
      tax: {
        name: "Tax",
        meaning: "The government's share of the profit.",
        howToRead:
          "Most large Indian companies pay about a quarter of their profit. A much lower bill may not last.",
      },
      coOwners: {
        name: "Co-owners of its subsidiaries",
        alsoCalled: "minority or non-controlling interest",
        meaning:
          "Some of its companies have other owners too. This is their part of the profit, not yours.",
        howToRead:
          "When it's large, much of the group's profit never reaches shareholders of this company.",
      },
      netProfit: {
        name: "Profit",
        alsoCalled: "net income, net profit or the bottom line",
        meaning:
          "What's left for shareholders after every cost, interest and tax. The company can pay it out or put it back into the business.",
        howToRead:
          "Look for growth over several years rather than one good one, and check that cash comes in with it.",
        formula: "Sales − all costs − interest − tax",
      },
      underlyingProfit: {
        name: "Profit without one-offs",
        alsoCalled: "normalised or adjusted profit",
        meaning:
          "Profit with unusual gains and losses taken out, to show what a normal year looks like.",
        howToRead:
          "If it's far below the reported profit, the headline number flatters the company.",
      },
      operatingMargin: {
        name: "Operating margin",
        meaning:
          "The part of every ₹100 of sales that's left after running costs, before interest and tax.",
        howToRead:
          "Compare it with rivals. Software companies often keep over 20%, supermarkets less than 10%. A falling margin means costs are winning.",
        formula: "Operating profit ÷ sales",
      },
      netMargin: {
        name: "Profit margin",
        alsoCalled: "net margin",
        meaning:
          "The part of every ₹100 of sales that ends up as profit for shareholders.",
        howToRead:
          "Steady or rising is good. Compare it with rivals, since what's normal differs a lot between industries.",
        formula: "Profit ÷ sales",
      },
      revenueGrowth: {
        name: "Sales growth",
        alsoCalled: "revenue growth",
        meaning:
          "How much sales in the latest quarter changed from the same quarter a year earlier. That way festivals and seasons don't distort it.",
        howToRead:
          "Above 10% is strong for a large company. Below zero, the business is shrinking.",
      },
      earningsGrowth: {
        name: "Profit growth",
        alsoCalled: "earnings growth",
        meaning:
          "How much profit in the latest quarter changed from the same quarter a year earlier.",
        howToRead:
          "It jumps around more than sales do. It's a good sign when both grow together. When profit leaps alone, look for a one-off.",
      },
    },
  },
  cash: {
    title: "Cash",
    description: "Profit is worked out on paper. Cash is money in the bank",
    terms: {
      operatingCashFlow: {
        name: "Cash from the business",
        alsoCalled: "operating cash flow",
        meaning:
          "The cash that everyday trade really brought in, after paying staff and suppliers. A sale counts as profit at once, but as cash only when the customer pays.",
        howToRead:
          "Over a few years it should at least match profit. If it's far lower, find out why.",
      },
      freeCashFlow: {
        name: "Cash left after investing",
        alsoCalled: "free cash flow",
        meaning:
          "What's left of that cash after buying equipment and buildings. It's free to pay dividends, repay loans or save.",
        howToRead:
          "Positive is healthy. Negative is fine for a while if the company is expanding, but somebody has to fund it.",
        formula: "Cash from the business − spending on equipment",
      },
      dividendsPaid: {
        name: "Dividends paid",
        meaning: "The part of the profit handed to shareholders in cash.",
        howToRead:
          "It should be less than both profit and the cash left after investing. Otherwise it can't last.",
      },
    },
  },
  balance: {
    title: "What it owns and owes",
    description: "The balance sheet, a snapshot of a single day",
    terms: {
      totalAssets: {
        name: "Everything it owns",
        alsoCalled: "total assets",
        meaning:
          "Cash, buildings, machines, goods in stock, unpaid customer bills, and the price paid for other companies.",
        howToRead:
          "More isn't better by itself. What matters is how much profit the company makes with it.",
      },
      totalLiabilities: {
        name: "Everything it owes",
        alsoCalled: "total liabilities",
        meaning:
          "Loans, unpaid suppliers, taxes due. For a bank, it's mostly the deposits of its customers.",
        howToRead:
          "It should be well below what the company owns. The difference belongs to shareholders.",
      },
      equity: {
        name: "Shareholders' money",
        alsoCalled: "equity, net worth or book value",
        meaning:
          "What would be left for the owners if the company sold everything and paid everyone back.",
        howToRead:
          "It should grow as profits are kept. If it's negative, the company owes more than it owns.",
        formula: "Everything it owns − everything it owes",
      },
      debt: {
        name: "Loans",
        alsoCalled: "total debt or borrowings",
        meaning:
          "Money it borrowed and has to pay back with interest. Long leases count too.",
        howToRead:
          "Debt can speed up growth, but makes bad years worse. Judge it against cash and shareholders' money.",
      },
      cash: {
        name: "Cash",
        alsoCalled: "cash and short-term investments",
        meaning: "Money in the bank, and investments that are quick to sell.",
        howToRead:
          "It's a cushion for bad times. With more cash than loans, the company isn't at the mercy of lenders.",
      },
      debtToEquity: {
        name: "Debt to equity",
        meaning:
          "How much the company borrowed compared with what belongs to its shareholders.",
        howToRead:
          "Below 0.5 is cautious, and above 2 is risky for most companies. Banks don't fit this rule, as borrowing is their trade.",
        formula: "Loans ÷ shareholders' money",
      },
      currentRatio: {
        name: "Current ratio",
        meaning:
          "Whether the company can pay the bills due within a year with its cash, goods in stock and the money customers owe it.",
        howToRead:
          "Between 1 and 2 is comfortable. Below 1 it relies on new sales or loans, which is normal for shops that get paid at once.",
        formula: "Due to come in within a year ÷ due to go out within a year",
      },
      receivables: {
        name: "Unpaid customer bills",
        alsoCalled: "receivables or debtors",
        meaning:
          "Sales that have been billed, but that customers haven't paid for yet.",
        howToRead:
          "It should grow in step with sales. If it grows much faster, customers may be struggling, or sales may be pushed too hard.",
      },
    },
  },
  returns: {
    title: "Returns to shareholders",
    description: "What the company does with its owners' money",
    terms: {
      returnOnEquity: {
        name: "Return on equity",
        alsoCalled: "ROE",
        meaning:
          "The profit it makes each year on every ₹100 of shareholders' money. Think of it as the company's own interest rate.",
        howToRead:
          "Compare it with a fixed deposit at 7%. Above 15% for years is the mark of a good business. Heavy loans can push it up too, so check those.",
        formula: "Profit ÷ shareholders' money",
      },
      returnOnAssets: {
        name: "Return on assets",
        alsoCalled: "ROA",
        meaning:
          "The profit it makes on every ₹100 of things it owns, no matter whether loans or shareholders paid for them.",
        howToRead:
          "Above 5% is good for most companies. Banks own huge sums, so for them 1% is already fine.",
        formula: "Profit ÷ everything it owns",
      },
      dividendRate: {
        name: "Dividend per share",
        meaning: "The cash you get each year for every share you own.",
        howToRead:
          "A dividend that rises every year is a sign of confidence. It's never guaranteed, though.",
      },
      dividendYield: {
        name: "Dividend yield",
        meaning:
          "The yearly dividend compared with the share price, like the interest on a deposit.",
        howToRead:
          "Most Indian companies pay 1% to 3%. A very high yield can mean that the price has crashed and the dividend may be next.",
        formula: "Dividend per share ÷ share price",
      },
      sharesOutstanding: {
        name: "Shares outstanding",
        meaning: "How many shares the company is divided into.",
        howToRead:
          "If the number keeps rising, your slice gets smaller. Splits and bonus shares don't count, as you get more shares too.",
      },
      insiders: {
        name: "Held by insiders",
        alsoCalled: "promoter holding, roughly",
        meaning:
          "The part owned by the founders, their families, parent companies and managers.",
        howToRead:
          "A large stake means they win and lose along with you. Check on the exchange's website whether they've pledged it for loans, which is a risk.",
      },
      institutions: {
        name: "Held by institutions",
        meaning:
          "The part owned by professionals, such as mutual funds, insurers and foreign funds.",
        howToRead:
          "A large stake means that experts have studied the company. They can all leave at once, too.",
      },
    },
  },
  valuation: {
    title: "Is the price fair?",
    description:
      "A good company can be a poor buy if you pay too much. These compare the price with what you get for it",
    terms: {
      marketCap: {
        name: "Market cap",
        alsoCalled: "market capitalisation",
        meaning:
          "The price of the whole company: what you'd pay to buy every share.",
        howToRead:
          "Use this to compare companies by size, never the share price. A ₹100 share can belong to a bigger company than a ₹5,000 one.",
        formula: "Share price × number of shares",
      },
      eps: {
        name: "EPS",
        alsoCalled: "earnings per share",
        meaning: "The profit that belongs to a single share.",
        howToRead:
          "Growing over the years is good. It means little on its own, but the share price divided by it gives you the P/E.",
        formula: "Profit ÷ number of shares",
      },
      peRatio: {
        name: "P/E",
        alsoCalled: "price to earnings",
        meaning: "How many rupees you pay for each rupee of yearly profit.",
        howToRead:
          "A high P/E means investors expect fast growth, and disappointment hurts. A low one means a bargain or a company in trouble. Compare it with rivals.",
        formula: "Share price ÷ earnings per share",
      },
      industryPeRatio: {
        name: "Industry P/E",
        alsoCalled: "sector P/E or peer P/E",
        meaning:
          "The P/E in the middle when you line up every company in the same line of business. Half of them cost more than this, half cost less.",
        howToRead:
          "A stock well above it is priced to do better than its rivals; ask whether it will. One well below it is either overlooked or weaker. Never compare across industries: a bank and a paint maker are priced in different ways.",
        formula: "Median P/E of the companies that make a profit",
      },
      forwardPeRatio: {
        name: "Forward P/E",
        meaning:
          "Like the P/E, but with the profit that analysts expect next year instead of last year's.",
        howToRead:
          "Lower than the P/E means that they expect profit to grow. It's a forecast, so it can be wrong.",
        formula: "Share price ÷ expected earnings per share",
      },
      bookValue: {
        name: "Book value",
        alsoCalled: "net worth per share",
        meaning:
          "What would be left for each share if the company sold everything and paid everyone back.",
        howToRead:
          "Most good companies trade well above it, because the business is worth more than its things.",
        formula: "Shareholders' money ÷ number of shares",
      },
      priceToBook: {
        name: "P/B",
        alsoCalled: "price to book",
        meaning:
          "How many rupees you pay for each rupee that belongs to shareholders in the accounts.",
        howToRead:
          "Most useful for banks, where 1 to 3 is common. Below 1, the market doubts what the company owns, or how well it uses it.",
        formula: "Share price ÷ book value per share",
      },
      priceToSales: {
        name: "P/S",
        alsoCalled: "price to sales",
        meaning: "How many rupees you pay for each rupee of yearly sales.",
        howToRead:
          "Handy for companies without a profit, which have no P/E. Only compare it within an industry.",
        formula: "Market cap ÷ yearly sales",
      },
      evToEbitda: {
        name: "EV/EBITDA",
        alsoCalled: "enterprise value to EBITDA",
        meaning:
          "Like the P/E, but for the whole business: the price including its loans, compared with what it earns before interest, tax and wear on equipment.",
        howToRead:
          "Fairer than the P/E when one company has loans and the other doesn't. Lower is cheaper. Around 10 to 15 is common.",
        formula: "(Market cap + loans − cash) ÷ EBITDA",
      },
      beta: {
        name: "Beta",
        meaning: "How strongly the share price tends to move with the market.",
        howToRead:
          "At 1 it moves like the market. Above 1 it swings more, and below 1 it's calmer. It's based on the past.",
      },
      consensus: {
        name: "Analyst consensus",
        meaning:
          "What analysts at banks and brokers recommend on average, from strong buy to sell.",
        howToRead:
          "Treat it as one opinion. Analysts rarely say sell, and tend to change their minds after the price has moved.",
      },
      priceTarget: {
        name: "Price target",
        meaning:
          "Where analysts think the share price will be in about a year.",
        howToRead:
          "It's a guess. A wide gap between the highest and lowest shows that even experts disagree.",
      },
    },
  },
  trading: {
    title: "Trading",
    description: "What happened on the exchange",
    terms: {
      open: {
        name: "Open",
        meaning: "The price of the first trade of the day.",
        howToRead:
          "If it's far from the previous close, news came out overnight.",
      },
      previousClose: {
        name: "Previous close",
        meaning: "The final price of the trading day before.",
        howToRead: "The day's change is measured from here.",
      },
      dayRange: {
        name: "Day high and low",
        meaning: "The highest and lowest prices paid today.",
        howToRead: "Far apart means a nervous day.",
      },
      yearRange: {
        name: "52-week range",
        meaning: "The highest and lowest prices over the past year.",
        howToRead:
          "It shows how far the price can swing. Near its low isn't automatically cheap, and near its high isn't automatically expensive.",
      },
      volume: {
        name: "Volume",
        meaning: "How many shares changed hands today.",
        howToRead:
          "Compare it with the average. A big price move on high volume means many investors agree with it.",
      },
      averageVolume: {
        name: "Average volume",
        meaning: "Shares traded on a typical day over the past three months.",
        howToRead:
          "When it's low, it can be hard to sell quickly at a fair price.",
      },
      unusualTrading: {
        name: "Times a usual day",
        alsoCalled: "volume spike or relative volume",
        meaning:
          "How much money changed hands in a stock, compared with a usual day over the past month.",
        howToRead:
          "Three times or more means something is going on, such as results, a big investor or a rumor. It doesn't say what, or whether it's good, so look for the news behind it.",
        formula: "Value traded ÷ median of the last 20 sessions",
      },
      deliveryShare: {
        name: "Kept past the day",
        alsoCalled: "delivery percentage",
        meaning:
          "Of all the shares traded, the part that buyers took home. The rest was bought and sold again before the market closed.",
        howToRead:
          "High means investors who plan to stay. Low means day traders, whose moves often fade within days. For most stocks, 40% to 60% is normal.",
        formula: "Shares delivered ÷ shares traded",
      },
      blockDeal: {
        name: "Block deal",
        meaning:
          "One large trade, agreed in advance between two big investors and done in a window of its own so that it doesn't upset the price.",
        howToRead:
          "See who is on each side. A well-known long-term fund buying is encouraging. A founder or early backer selling a lot deserves a question.",
      },
      bulkDeal: {
        name: "Bulk deal",
        meaning:
          "Trades by one investor that add up to more than 0.5% of a company's shares in a day. The exchange publishes the name.",
        howToRead:
          "Many come from trading firms that buy and sell the same day, which tells you nothing about the company. Look for names that only bought or only sold.",
      },
    },
  },
  hours: {
    title: "Market hours",
    description: "What happens on the NSE through the day, in Indian time",
    terms: {
      preOpen: {
        name: "Pre-open",
        alsoCalled: "pre-market or the opening auction",
        meaning:
          "Fifteen minutes to find a fair first price. Investors place orders, and the exchange picks the one price at which the most shares can change hands.",
        howToRead:
          "It shows how the market took overnight news. Prices can still move a lot once regular trading starts.",
      },
      regularTrading: {
        name: "Regular trading",
        alsoCalled: "the continuous or normal session",
        meaning:
          "The main part of the day. An order goes through as soon as someone agrees to the other side of it, so prices change by the second.",
        howToRead:
          "The first and last half hours tend to be the busiest, with the biggest swings. Beginners often find the middle of the day calmer.",
      },
      closingAuction: {
        name: "Closing auction",
        alsoCalled: "closing auction session or CAS",
        meaning:
          "Ten minutes in which orders for the larger stocks, those with futures and options, are pooled to settle one closing price.",
        howToRead:
          "The price you see here can differ from the last trade before it. Smaller stocks skip it and stop trading at 3:30 pm.",
      },
      postClose: {
        name: "Post-close",
        alsoCalled: "the closing session",
        meaning:
          "Ten minutes to buy or sell at the closing price that was just settled. The price itself no longer moves.",
        howToRead:
          "It's a last chance to trade today. Your order only goes through if someone wants the other side of it.",
      },
    },
  },
} satisfies Record<string, GlossaryGroup>

type Groups = typeof GLOSSARY
export type TermId = {
  [Group in keyof Groups]: keyof Groups[Group]["terms"]
}[keyof Groups]

const ENTRIES = Object.assign(
  {},
  ...Object.values(GLOSSARY).map(({ terms }) => terms)
) as Record<TermId, GlossaryEntry>

export function getTerm(id: TermId) {
  return ENTRIES[id]
}

const rupees = (value: number) => `₹${formatDecimal(value)}`
const outOfHundred = (value: number) => formatOutOfHundred(value * 100, "INR")

/** Turns a margin or return into rupees, which are easier to picture. */
function describeReturn(value: number, source: string) {
  return value < 0
    ? `It lost ${outOfHundred(-value)} for every ₹100 of ${source}.`
    : `It made ${outOfHundred(value)} for every ₹100 of ${source}.`
}

function describeGrowth(value: number, subject: string) {
  if (value === 0) return `${subject} didn't change from a year earlier.`
  return `${subject} in the latest quarter ${value > 0 ? "rose" : "fell"} ${formatPercent(Math.abs(value))} from a year earlier.`
}

/** Says what a value means in practice. Fractions are out of 1, not 100. */
const READINGS: Partial<Record<TermId, (value: number) => string>> = {
  operatingMargin: (value) =>
    value < 0
      ? `Running the business costs ${outOfHundred(1 - value)} for every ₹100 of sales.`
      : `${outOfHundred(value)} of every ₹100 of sales is left after running costs.`,
  netMargin: (value) => describeReturn(value, "sales"),
  revenueGrowth: (value) => describeGrowth(value, "Sales"),
  earningsGrowth: (value) => describeGrowth(value, "Profit"),
  debtToEquity: (value) =>
    `It borrowed ${outOfHundred(value)} for every ₹100 of shareholders' money.`,
  currentRatio: (value) =>
    `It has ${rupees(value)} at hand or on its way for every ₹1 due within a year.`,
  returnOnEquity: (value) => describeReturn(value, "shareholders' money"),
  returnOnAssets: (value) => describeReturn(value, "things it owns"),
  dividendRate: (value) =>
    `With 100 shares, you'd get about ${rupees(value * 100)} a year.`,
  dividendYield: (value) =>
    `₹10,000 of shares would pay you about ${rupees(Math.round(value * 10_000))} a year.`,
  insiders: (value) =>
    `They own ${outOfHundred(value)} of every ₹100 of the company.`,
  institutions: (value) =>
    `They own ${outOfHundred(value)} of every ₹100 of the company.`,
  eps: (value) =>
    value < 0
      ? `Each share lost ${rupees(-value)} over the past 12 months.`
      : `Each share earned ${rupees(value)} over the past 12 months.`,
  peRatio: (value) =>
    `You pay ${rupees(value)} for every ₹1 of yearly profit. If profit never changed, it would take ${formatDecimal(Math.round(value))} years to add up to the price.`,
  industryPeRatio: (value) =>
    `A typical company in this line of business costs ${rupees(value)} for every ₹1 of yearly profit.`,
  unusualTrading: (value) =>
    `As much money changed hands as on ${formatDecimal(Math.round(value * 10) / 10)} usual days.`,
  deliveryShare: (value) =>
    `Buyers kept ${outOfHundred(value)} of every ₹100 of shares traded.`,
  forwardPeRatio: (value) =>
    `You pay ${rupees(value)} for every ₹1 of profit expected next year.`,
  priceToBook: (value) =>
    `You pay ${rupees(value)} for every ₹1 of shareholders' money in the accounts.`,
  priceToSales: (value) =>
    `You pay ${rupees(value)} for every ₹1 of yearly sales.`,
  evToEbitda: (value) =>
    `The whole business, loans included, costs ${formatDecimal(value)} years of EBITDA.`,
  beta: (value) =>
    value < 0
      ? "It has tended to move against the market."
      : `When the market moved 10%, it has tended to move about ${formatPercent(Math.round(value * 100) / 1000)}.`,
}

/** `null` if the term has nothing to add to the value itself. */
export function explainValue(id: TermId, value: number | null | undefined) {
  if (value === null || value === undefined) return null
  return READINGS[id]?.(value) ?? null
}
