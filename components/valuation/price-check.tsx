"use client"

import { useState } from "react"

import {
  CardSkeleton,
  ParagraphSkeleton,
  TextSkeleton,
} from "@/components/loading"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { formatDecimal, formatPercent } from "@/lib/format"
import type { ProfitHistory } from "@/lib/market/financials"
import { cn } from "@/lib/utils"

const TITLE = "What has to go right?"
const DESCRIPTION = "How fast profit must grow for today's price to pay off"
const NOTE =
  "This is arithmetic, not a prediction. It leaves out dividends, which come on top, and new shares, which would shrink your part. High P/Es tend to come down as companies mature, so try both options."

const RETURNS = ["8", "12", "15", "20"]
const PERIODS = ["5", "10", "15"]

/** Few companies keep growing faster than this for a decade. */
const VERY_FAST = 0.2

/**
 * Works backwards from the price to the growth it takes to pay off. A forecast
 * would pretend to know the future; this only asks whether it's plausible.
 */
export function PriceCheck({
  peRatio,
  industryPeRatio,
  history,
}: {
  peRatio: number
  industryPeRatio: number | null
  /** `null` when profit can't be compared over the years. */
  history: ProfitHistory | null
}) {
  const [wanted, setWanted] = useState("12")
  const [period, setPeriod] = useState("10")
  const [laterPe, setLaterPe] = useState(industryPeRatio ? "industry" : "same")

  const years = Number(period)
  const finalPe =
    laterPe === "industry" && industryPeRatio ? industryPeRatio : peRatio
  // Price = P/E × profit, so profit has to make up for a change in the P/E.
  const needed =
    (1 + Number(wanted) / 100) * (peRatio / finalPe) ** (1 / years) - 1

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{TITLE}</h2>
        </CardTitle>
        <CardDescription>{DESCRIPTION}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          <Choice
            label="I want to earn each year"
            value={wanted}
            onChange={setWanted}
            options={RETURNS.map((value) => ({ value, label: `${value}%` }))}
          />
          <Choice
            label="I'll hold it for"
            value={period}
            onChange={setPeriod}
            options={PERIODS.map((value) => ({
              value,
              label: `${value} years`,
            }))}
          />
          {industryPeRatio ? (
            <Choice
              label="By then, its P/E will be"
              value={laterPe}
              onChange={setLaterPe}
              options={[
                {
                  value: "industry",
                  label: `Typical (${formatPe(industryPeRatio)})`,
                },
                { value: "same", label: `As now (${formatPe(peRatio)})` },
              ]}
            />
          ) : null}
        </div>
        <div aria-live="polite" className="flex flex-col gap-2">
          <p className="text-2xl font-semibold tracking-tight text-balance">
            {needed > 0
              ? `Profit must grow ${formatGrowth(needed)} a year for ${years} years`
              : `It pays off even if profit shrinks ${formatGrowth(-needed)} a year`}
          </p>
          <p className="max-w-prose leading-relaxed text-pretty">
            {compare(needed, history)}
          </p>
        </div>
      </CardContent>
      <CardFooter>
        <Note />
      </CardFooter>
    </Card>
  )
}

function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex max-w-full flex-col gap-2">
      <p className="text-muted-foreground">{label}</p>
      <ToggleGroup
        aria-label={label}
        variant="outline"
        size="sm"
        spacing={0}
        value={[value]}
        onValueChange={([next]) => {
          // Empty when the active option is pressed again.
          if (next) onChange(next)
        }}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className="px-3! sm:px-4!"
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

function compare(needed: number, history: ProfitHistory | null) {
  const warning =
    needed > VERY_FAST
      ? " Very few companies keep up more than 20% a year for long."
      : ""
  if (!history) {
    return `There's no steady record of profit to compare that with.${warning}`
  }

  const { growth, years } = history
  const record = `Over the last ${years === 1 ? "year" : `${years} years`}, its profit ${
    growth < 0 ? "shrank" : "grew"
  } ${formatGrowth(Math.abs(growth))} a year`

  if (needed <= 0) return `${record}.`
  if (growth >= needed) {
    return `${record}. It could slow down and still get there, but past growth is no promise.${warning}`
  }
  return growth < 0
    ? `${record}, so things would have to turn around.${warning}`
    : `${record}, so it would have to speed up.${warning}`
}

function formatGrowth(value: number) {
  return formatPercent(Math.round(value * 1000) / 1000)
}

function formatPe(value: number) {
  return formatDecimal(Math.round(value * 10) / 10)
}

function Note() {
  return (
    <p className="max-w-prose text-xs leading-relaxed text-pretty text-muted-foreground">
      {NOTE}
    </p>
  )
}

export function PriceCheckSkeleton() {
  return (
    <CardSkeleton
      title={TITLE}
      description={DESCRIPTION}
      label="the price check"
      contentClassName="flex flex-col gap-6"
      footer={<Note />}
    >
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        {["w-56", "w-64", "w-60"].map((className) => (
          <div key={className} className="flex max-w-full flex-col gap-2">
            <TextSkeleton className="w-36" />
            <Skeleton className={cn("h-9 max-w-full", className)} />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-2xl">
          <TextSkeleton className="w-120" />
        </span>
        <div className="max-w-prose leading-relaxed">
          <ParagraphSkeleton lines={2} />
        </div>
      </div>
    </CardSkeleton>
  )
}
