import {
  CircleCheckIcon,
  CircleMinusIcon,
  EyeIcon,
  OctagonAlertIcon,
} from "lucide-react"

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
import { formatMonth } from "@/lib/format"
import { getTerm } from "@/lib/market/glossary"
import {
  HEALTH_AREAS,
  type HealthCheck,
  type HealthReport as Report,
  type HealthStatus,
} from "@/lib/market/health"
import { cn } from "@/lib/utils"
import { IS_PERSONAL_INSTANCE } from "@/lib/config"

/** Told apart by icon and label as well as by color. */
const STATUSES = {
  good: { label: "Good", Icon: CircleCheckIcon, color: "text-gain" },
  watch: { label: "Watch", Icon: EyeIcon, color: "text-warning" },
  serious: { label: "Warning", Icon: OctagonAlertIcon, color: "text-loss" },
  unknown: {
    label: "Not checked",
    Icon: CircleMinusIcon,
    color: "text-muted-foreground",
  },
}

const HEALTH = { title: "Health check" }
const WARNINGS = IS_PERSONAL_INSTANCE
  ? {
      title: "Warnings for investors",
      description: "What to look into before buying, most serious first",
    }
  : {
      title: "Points to look into",
      description: "What the accounts flag, most serious first",
    }
const STRENGTHS = { title: "Going well", description: "Checks it passed" }

/** What the accounts say about the company, without the jargon. */
export function HealthReport({
  report,
  isLender,
}: {
  report: Report
  isLender: boolean
}) {
  const { year, warnings, strengths, areas } = report

  return (
    <>
      <Card size="sm">
        <CardHeader>
          <CardTitle>{HEALTH.title}</CardTitle>
          <CardDescription>
            {year
              ? `Based on the year to ${formatMonth(year)} and any newer quarter`
              : "Needs a full year of results"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <h2 className="text-2xl font-semibold tracking-tight text-balance">
            {getVerdict(report)}
          </h2>
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
            {areas.map(({ area, status, summary }) => (
              <div key={area} className="flex flex-col gap-1.5 border-t pt-3">
                <dt className="text-muted-foreground">{HEALTH_AREAS[area]}</dt>
                <dd className="flex flex-col gap-1">
                  <Status status={status} />
                  <span className="text-pretty">{summary}</span>
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {year ? (
        <>
          <Card size="sm">
            <CardHeader>
              <CardTitle>{WARNINGS.title}</CardTitle>
              <CardDescription>{WARNINGS.description}</CardDescription>
            </CardHeader>
            <CardContent>
              {warnings.length > 0 ? (
                <ul className="grid gap-x-10 gap-y-5 lg:grid-cols-2">
                  {warnings.map((check) => (
                    <Warning key={check.id} check={check} />
                  ))}
                </ul>
              ) : (
                <p className="max-w-prose leading-relaxed">
                  None of our checks raised a concern. That says nothing about
                  the share price: a healthy company can still be an expensive
                  one.
                </p>
              )}
            </CardContent>
            <CardFooter>
              <p className="max-w-prose text-xs leading-relaxed text-pretty text-muted-foreground">
                These are rules of thumb applied to reported figures, not
                investment advice. They can&apos;t see auditors&apos; remarks,
                pledged promoter shares or court cases.{" "}
                {isLender
                  ? "Nor can they see bad loans, which matter most for a lender. "
                  : null}
                Read the company&apos;s own report too.
              </p>
            </CardFooter>
          </Card>

          <Card size="sm">
            <CardHeader>
              <CardTitle>{STRENGTHS.title}</CardTitle>
              <CardDescription>{STRENGTHS.description}</CardDescription>
            </CardHeader>
            <CardContent>
              {strengths.length > 0 ? (
                <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                  {strengths.map(({ id, term, title, detail }) => (
                    <li key={id} className="flex gap-3">
                      <CircleCheckIcon
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-gain"
                      />
                      <div className="flex flex-col gap-0.5">
                        <p className="font-medium">{title}</p>
                        <p className="text-pretty text-muted-foreground">
                          {detail}
                        </p>
                        <LearnMore term={term} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">
                  It didn&apos;t pass any of them.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </>
  )
}

function Warning({ check }: { check: HealthCheck }) {
  const { label, Icon, color } = STATUSES[check.status]

  return (
    <li className="flex gap-3 border-t pt-4">
      <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", color)} />
      <div className="flex max-w-prose flex-col gap-1">
        <p className="text-base font-semibold text-pretty">
          <span className="sr-only">{label}: </span>
          {check.title}
        </p>
        <p className="text-pretty">{check.detail}</p>
        <p className="leading-relaxed text-pretty text-muted-foreground">
          {check.meaning}
        </p>
        <LearnMore term={check.term} />
      </div>
    </li>
  )
}

/** Teaches the measure behind a check. */
function LearnMore({ term }: { term: HealthCheck["term"] }) {
  if (!term) return null
  return (
    <Term id={term} className="w-fit text-xs text-muted-foreground">
      About {getTerm(term).name}
    </Term>
  )
}

function Status({ status }: { status: HealthStatus | null }) {
  const { label, Icon, color } = STATUSES[status ?? "unknown"]

  return (
    <span className="flex items-center gap-1.5 text-base font-semibold">
      <Icon aria-hidden className={cn("size-4.5 shrink-0", color)} />
      {label}
    </span>
  )
}

function getVerdict({ year, warnings }: Report) {
  if (!year) return "There isn't a full year of results to check yet"

  const serious = warnings.filter(({ status }) => status === "serious").length
  const watch = warnings.length - serious
  const toWatch = `${watch} ${watch === 1 ? "thing" : "things"} to watch`

  if (serious > 0) {
    const label = `${serious} serious ${serious === 1 ? "warning" : "warnings"}`
    return watch > 0 ? `${label} and ${toWatch}` : label
  }
  if (watch > 2) return toWatch
  if (watch > 0) return `Mostly healthy, with ${toWatch}`
  return "Healthy, with no warnings"
}

export function HealthReportSkeleton() {
  return (
    <>
      <CardSkeleton {...HEALTH} contentClassName="flex flex-col gap-6">
        <span className="text-2xl">
          <TextSkeleton className="w-96" />
        </span>
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(HEALTH_AREAS).map(([area, name]) => (
            <div key={area} className="flex flex-col gap-1.5 border-t pt-3">
              <span className="relative z-1 text-muted-foreground">{name}</span>
              <div className="flex flex-col gap-1">
                <span className="text-base">
                  <TextSkeleton className="w-20" />
                </span>
                <ParagraphSkeleton lines={2} />
              </div>
            </div>
          ))}
        </div>
      </CardSkeleton>
      <CardSkeleton
        {...WARNINGS}
        contentClassName="grid gap-x-10 gap-y-5 lg:grid-cols-2"
      >
        {["w-56", "w-72"].map((className) => (
          <div key={className} className="flex gap-3 border-t pt-4">
            <Skeleton className="mt-0.5 size-5 shrink-0" />
            <div className="flex max-w-prose flex-1 flex-col gap-1">
              <span className="text-base">
                <TextSkeleton className={className} />
              </span>
              <TextSkeleton className="w-11/12" />
              <div className="leading-relaxed">
                <ParagraphSkeleton lines={2} />
              </div>
            </div>
          </div>
        ))}
      </CardSkeleton>
      <CardSkeleton
        {...STRENGTHS}
        contentClassName="grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex gap-3">
            <Skeleton className="mt-0.5 size-4 shrink-0" />
            <div className="flex flex-1 flex-col gap-0.5">
              <TextSkeleton className={index % 2 ? "w-44" : "w-36"} />
              <ParagraphSkeleton lines={2} />
              <span className="text-xs">
                <TextSkeleton className="w-28" />
              </span>
            </div>
          </div>
        ))}
      </CardSkeleton>
    </>
  )
}
