import {
  CardSkeleton,
  ParagraphSkeleton,
  TextSkeleton,
} from "@/components/loading"
import { Term } from "@/components/term"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDecimal, formatPrice, formatTimes } from "@/lib/format"
import type { TermId } from "@/lib/market/glossary"
import type { ValuationContext } from "@/lib/market/types"
import { IS_PERSONAL_INSTANCE } from "@/lib/config"

const TITLE = "Against its industry"
const DESCRIPTION = IS_PERSONAL_INSTANCE
  ? "What you pay for each ₹1 of yearly profit, known as the P/E"
  : "The share price divided by a year's profit per share, known as the P/E"

/** Within this much of the industry, the difference says little. */
const SIMILAR = 0.15

/** What each rupee of profit costs here, in the industry and in the market. */
export function PeComparison({
  ticker,
  peRatio,
  context: { industry, marketPeRatio },
}: {
  ticker: string
  /** `null` when the company made a loss. */
  peRatio: number | null
  context: ValuationContext
}) {
  const rows: {
    label: string
    term: TermId
    value: number | null
    color: string
  }[] = [
    { label: ticker, term: "peRatio", value: peRatio, color: "var(--chart-1)" },
    {
      label: industry ? `Industry: ${industry.name}` : "Industry",
      term: "industryPeRatio",
      value: industry?.peRatio ?? null,
      color: "var(--chart-5)",
    },
    {
      label: "Nifty 50, India's largest companies",
      term: "peRatio",
      value: marketPeRatio,
      color: "var(--chart-5)",
    },
  ]
  const max = Math.max(...rows.map(({ value }) => value ?? 0))

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{TITLE}</h2>
        </CardTitle>
        <CardDescription>{DESCRIPTION}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <p className="text-2xl font-semibold tracking-tight text-balance">
          {getVerdict(peRatio, industry?.peRatio ?? null)}
        </p>
        <dl className="flex max-w-3xl flex-col gap-4">
          {rows.map(({ label, term, value, color }) => (
            <div key={label} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-4">
                <dt>
                  <Term id={term} value={value}>
                    {label}
                  </Term>
                </dt>
                <dd className="font-semibold whitespace-nowrap tabular-nums">
                  {value === null ? "No P/E" : formatPrice(value)}
                </dd>
              </div>
              <div aria-hidden className="h-3 bg-muted/60">
                {value !== null ? (
                  <div
                    className="h-full rounded-r-xs"
                    style={{
                      width: `${(value / max) * 100}%`,
                      background: color,
                    }}
                  />
                ) : null}
              </div>
            </div>
          ))}
        </dl>
      </CardContent>
      <CardFooter>
        <p className="max-w-prose text-xs leading-relaxed text-pretty text-muted-foreground">
          {industry
            ? `The industry P/E is the one in the middle of ${industry.profitable} profitable companies${
                industry.scope === "sector"
                  ? ` in the whole ${industry.name} sector, because its own industry has too few to compare`
                  : ""
              }, each worth over ₹500 Cr. `
            : "There are too few similar companies on the NSE to work out an industry P/E. "}
          Cheaper isn&apos;t better by itself: a low P/E can also mean that
          investors expect profit to fall.
        </p>
      </CardFooter>
    </Card>
  )
}

function getVerdict(peRatio: number | null, industry: number | null) {
  if (peRatio === null) {
    return "It made no profit over the past year, so it has no P/E to compare"
  }
  if (industry === null) {
    return IS_PERSONAL_INSTANCE
      ? `You pay ${formatPrice(peRatio)} for each ₹1 of profit`
      : `Its P/E is ${formatDecimal(peRatio)}`
  }
  const difference = peRatio / industry - 1
  if (!IS_PERSONAL_INSTANCE) return describeDifference(difference)
  if (Math.abs(difference) < SIMILAR) {
    return "Priced much like the rest of its industry"
  }
  if (difference >= 1) {
    return `Costs ${formatTimes(difference + 1)} as much as a typical company in its industry`
  }
  return difference > 0
    ? `Costs ${Math.round(difference * 100)}% more than a typical company in its industry`
    : `Costs ${Math.round(-difference * 100)}% less than a typical company in its industry`
}

/** The same comparison, without calling it costly or cheap. */
function describeDifference(difference: number) {
  if (Math.abs(difference) < SIMILAR) {
    return "Its P/E is close to the typical one in its industry"
  }
  if (difference >= 1) {
    return `Its P/E is ${formatTimes(difference + 1)} the typical one in its industry`
  }
  return `Its P/E is ${Math.round(Math.abs(difference) * 100)}% ${
    difference > 0 ? "above" : "below"
  } the typical one in its industry`
}

export function PeComparisonSkeleton() {
  return (
    <CardSkeleton
      title={TITLE}
      description={DESCRIPTION}
      label="the comparison"
      contentClassName="flex flex-col gap-6"
      footer={<NoteSkeleton />}
    >
      <span className="text-2xl">
        <TextSkeleton className="w-136" />
      </span>
      <div className="flex max-w-3xl flex-col gap-4">
        {["w-20", "w-48", "w-60"].map((className) => (
          <div key={className} className="flex flex-col gap-1.5">
            <div className="flex justify-between gap-4">
              <TextSkeleton className={className} />
              <TextSkeleton className="w-14" />
            </div>
            <Skeleton className="h-3" />
          </div>
        ))}
      </div>
    </CardSkeleton>
  )
}

function NoteSkeleton() {
  return (
    <div className="w-full max-w-prose text-xs leading-relaxed">
      <ParagraphSkeleton lines={3} />
    </div>
  )
}
