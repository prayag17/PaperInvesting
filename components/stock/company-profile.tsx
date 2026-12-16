import { ExternalLinkIcon } from "lucide-react"

import { CardSkeleton } from "@/components/loading"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  formatAmount,
  formatDecimal,
  formatInteger,
  formatPercent,
  formatPrice,
  formatQuantity,
  NO_VALUE,
} from "@/lib/format"
import { getStockProfile } from "@/lib/market/data"
import { getIndustryComparison } from "@/lib/market/valuation"

import { StatList, StatListSkeleton, type Stat } from "./stat-list"

const gridClassName = "grid gap-4 md:grid-cols-2 lg:grid-cols-3"

const VALUATION = {
  title: "Valuation",
  description: "Price against earnings and assets",
}
const PROFITABILITY = {
  title: "Profitability",
  description: "Past 12 months, growth year on year",
}
const SHARES = { title: "Shares", description: "Ownership and dividends" }
const COMPANY = { title: "Company", description: "Business details" }

/** Fundamentals change quarterly at most, so this stays on the server. */
export async function CompanyProfile({ symbol }: { symbol: string }) {
  const [profile, industry] = await Promise.all([
    getStockProfile(symbol),
    // A yardstick for one of the figures, so the rest can do without it.
    getIndustryComparison(symbol).catch((error) => {
      console.error(error)
      return null
    }),
  ])
  if (!profile) return null

  const { valuation, profitability, financials, shareholding, analysts } =
    profile
  const { currency } = financials

  return (
    <div className="flex flex-col gap-4">
      <div className={gridClassName}>
        <StatCard
          {...VALUATION}
          stats={[
            {
              label: "P/E",
              value: formatDecimal(valuation.peRatio),
              term: "peRatio",
              raw: valuation.peRatio,
            },
            {
              label:
                industry?.scope === "sector" ? "Sector P/E" : "Industry P/E",
              value: formatDecimal(industry?.peRatio),
              term: "industryPeRatio",
              raw: industry?.peRatio,
            },
            {
              label: "Forward P/E",
              value: formatDecimal(valuation.forwardPeRatio),
              term: "forwardPeRatio",
              raw: valuation.forwardPeRatio,
            },
            {
              label: "P/B",
              value: formatDecimal(valuation.priceToBook),
              term: "priceToBook",
              raw: valuation.priceToBook,
            },
            {
              label: "P/S",
              value: formatDecimal(valuation.priceToSales),
              term: "priceToSales",
              raw: valuation.priceToSales,
            },
            {
              label: "EV/EBITDA",
              value: formatDecimal(valuation.evToEbitda),
              term: "evToEbitda",
              raw: valuation.evToEbitda,
            },
            {
              label: "EPS",
              value: formatPrice(valuation.eps),
              term: "eps",
              raw: valuation.eps,
            },
            {
              label: "Book value",
              value: formatPrice(valuation.bookValue),
              term: "bookValue",
            },
            {
              label: "Beta",
              value: formatDecimal(valuation.beta),
              term: "beta",
              raw: valuation.beta,
            },
          ]}
        />
        <StatCard
          {...PROFITABILITY}
          stats={[
            {
              label: "Return on equity",
              value: formatPercent(profitability.returnOnEquity),
              term: "returnOnEquity",
              raw: profitability.returnOnEquity,
            },
            {
              label: "Return on assets",
              value: formatPercent(profitability.returnOnAssets),
              term: "returnOnAssets",
              raw: profitability.returnOnAssets,
            },
            {
              label: "Operating margin",
              value: formatPercent(profitability.operatingMargin),
              term: "operatingMargin",
              raw: profitability.operatingMargin,
            },
            {
              label: "Net margin",
              value: formatPercent(profitability.netMargin),
              term: "netMargin",
              raw: profitability.netMargin,
            },
            {
              label: "Revenue growth",
              value: formatPercent(profitability.revenueGrowth),
              term: "revenueGrowth",
              raw: profitability.revenueGrowth,
            },
            {
              label: "Earnings growth",
              value: formatPercent(profitability.earningsGrowth),
              term: "earningsGrowth",
              raw: profitability.earningsGrowth,
            },
          ]}
        />
        <StatCard
          title="Financials"
          description={
            currency === "INR"
              ? "Past 12 months"
              : `Past 12 months, reported in ${currency}`
          }
          stats={[
            {
              label: "Revenue",
              value: formatAmount(financials.revenue, currency),
              term: "revenue",
            },
            {
              label: "EBITDA",
              value: formatAmount(financials.ebitda, currency),
              term: "ebitda",
            },
            {
              label: "Free cash flow",
              value: formatAmount(financials.freeCashFlow, currency),
              term: "freeCashFlow",
            },
            {
              label: "Cash",
              value: formatAmount(financials.cash, currency),
              term: "cash",
            },
            {
              label: "Debt",
              value: formatAmount(financials.debt, currency),
              term: "debt",
            },
            {
              label: "Debt to equity",
              value: formatDecimal(financials.debtToEquity),
              term: "debtToEquity",
              raw: financials.debtToEquity,
            },
            {
              label: "Current ratio",
              value: formatDecimal(financials.currentRatio),
              term: "currentRatio",
              raw: financials.currentRatio,
            },
          ]}
        />
        <StatCard
          {...SHARES}
          stats={[
            {
              label: "Shares outstanding",
              value: formatQuantity(shareholding.sharesOutstanding),
              term: "sharesOutstanding",
            },
            {
              label: "Held by insiders",
              value: formatPercent(shareholding.insiders),
              term: "insiders",
              raw: shareholding.insiders,
            },
            {
              label: "Held by institutions",
              value: formatPercent(shareholding.institutions),
              term: "institutions",
              raw: shareholding.institutions,
            },
            {
              label: "Dividend per share",
              value: formatPrice(shareholding.dividendRate),
              term: "dividendRate",
              raw: shareholding.dividendRate,
            },
            {
              label: "Dividend yield",
              value: formatPercent(shareholding.dividendYield),
              term: "dividendYield",
              raw: shareholding.dividendYield,
            },
          ]}
        />
        {analysts ? (
          <StatCard
            title="Analysts"
            description={`Estimates from ${analysts.count} ${
              analysts.count === 1 ? "analyst" : "analysts"
            }`}
            stats={[
              {
                label: "Consensus",
                value: capitalize(analysts.recommendation) ?? NO_VALUE,
                term: "consensus",
              },
              {
                label: "Average target",
                value: formatPrice(analysts.targetMean),
                term: "priceTarget",
              },
              {
                label: "Highest target",
                value: formatPrice(analysts.targetHigh),
                term: "priceTarget",
              },
              {
                label: "Lowest target",
                value: formatPrice(analysts.targetLow),
                term: "priceTarget",
              },
            ]}
          />
        ) : null}
        <StatCard
          {...COMPANY}
          stats={[
            { label: "Sector", value: profile.sector ?? NO_VALUE },
            { label: "Industry", value: profile.industry ?? NO_VALUE },
            { label: "Headquarters", value: profile.headquarters ?? NO_VALUE },
            { label: "Employees", value: formatInteger(profile.employees) },
          ]}
        />
      </div>

      {profile.description ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle>About</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="gap-8 leading-relaxed text-pretty md:columns-2">
              {profile.description}
            </p>
          </CardContent>
          {profile.website ? (
            <CardFooter>
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <a href={profile.website} target="_blank" rel="noreferrer" />
                }
              >
                Company website
                <ExternalLinkIcon data-icon="inline-end" />
              </Button>
            </CardFooter>
          ) : null}
        </Card>
      ) : null}
    </div>
  )
}

function StatCard({
  title,
  description,
  stats,
}: {
  title: string
  description: string
  stats: Stat[]
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <StatList stats={stats} />
      </CardContent>
    </Card>
  )
}

function capitalize(value: string | null) {
  return value && value[0].toUpperCase() + value.slice(1)
}

export function CompanyProfileSkeleton() {
  const cards = [
    { ...VALUATION, rows: 9 },
    { ...PROFITABILITY, rows: 6 },
    { title: "Financials", rows: 7 },
    { ...SHARES, rows: 5 },
    { title: "Analysts", rows: 4 },
    { ...COMPANY, rows: 4 },
  ]
  return (
    <div className={gridClassName}>
      {cards.map(({ rows, ...card }) => (
        <CardSkeleton key={card.title} {...card}>
          <StatListSkeleton rows={rows} />
        </CardSkeleton>
      ))}
    </div>
  )
}
