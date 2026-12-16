import { CheckIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "@/components/link"
import { Suspense } from "react"

import { Loading, Reveal, TextSkeleton } from "@/components/loading"
import { SectionBoundary } from "@/components/section-boundary"
import { Term } from "@/components/term"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  CompaniesSkeleton,
  CompanyTable,
} from "@/components/valuation/company-table"
import {
  DEFAULT_IDEA,
  IDEAS,
  parseIdea,
  SHOWN_IDEAS,
  type Idea,
  type IdeaId,
} from "@/lib/market/ideas"
import { getIdeaStocks } from "@/lib/market/valuation"
import { IS_PERSONAL_INSTANCE } from "@/lib/config"
import { cn } from "@/lib/utils"

const COPY = IS_PERSONAL_INSTANCE
  ? {
      title: "Find companies to own for years",
      description:
        "Shortlists of Indian companies that earn well, owe little or pay rising dividends, with the rules behind each.",
      intro:
        "There are thousands of stocks, so start with a shortlist. Pick what you're after, then study a few of the companies: their results, their price and their news.",
      caution: "Before you buy: ",
    }
  : {
      title: "Learn how stock screens work",
      description:
        "Common rules of thumb for reading company accounts, and the Indian companies they pick out, to learn how screening works.",
      intro:
        "A screen turns a few rules of thumb into a list of companies. Pick one to see its rules and what they pick out, then open a company to learn what's behind its numbers. Being on a list isn't a reason to buy a share.",
      caution: "What the list can't tell you: ",
    }

export const metadata: Metadata = {
  title: COPY.title,
  description: COPY.description,
}

export default function IdeasPage({ searchParams }: PageProps<"/ideas">) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {COPY.title}
        </h1>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          {COPY.intro}
        </p>
      </div>

      <Suspense fallback={<IdeaSkeleton />}>
        <Reveal>
          {searchParams.then(({ find }) => {
            const id = parseIdea(find)
            return (
              <>
                <IdeaNav current={id} />
                <IdeaCard key={id} id={id} />
              </>
            )
          })}
        </Reveal>
      </Suspense>
    </>
  )
}

function IdeaNav({ current }: { current: IdeaId | null }) {
  return (
    <nav aria-label="Shortlists" className="flex flex-wrap gap-2">
      {SHOWN_IDEAS.map((id) => (
        <Link
          key={id}
          href={id === DEFAULT_IDEA ? "/ideas" : `/ideas?find=${id}`}
          scroll={false}
          aria-current={id === current ? "page" : undefined}
          className={cn(
            "border px-4 py-2 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            id === current
              ? "border-foreground bg-foreground text-background"
              : "bg-card hover:border-foreground"
          )}
        >
          {IDEAS[id].title}
        </Link>
      ))}
    </nav>
  )
}

function IdeaCard({ id }: { id: IdeaId }) {
  const { title, summary, caution, rules }: Idea = IDEAS[id]

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription className="max-w-prose">{summary}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <ul
          aria-label="Rules"
          className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3"
        >
          {rules.map(({ label, term }) => (
            <li key={label} className="flex gap-2">
              <CheckIcon
                aria-hidden
                className="mt-0.5 size-4 shrink-0 text-gain"
              />
              <Term id={term}>{label}</Term>
            </li>
          ))}
        </ul>
        <p className="max-w-prose leading-relaxed text-pretty">
          <span className="font-semibold">{COPY.caution}</span>
          {caution}
        </p>
        <SectionBoundary title="the companies">
          <Suspense fallback={<IdeaStocksSkeleton />}>
            <Reveal>
              <IdeaStocks id={id} />
            </Reveal>
          </Suspense>
        </SectionBoundary>
      </CardContent>
      <CardFooter>
        <p className="max-w-prose text-xs leading-relaxed text-pretty text-muted-foreground">
          Only companies worth over ₹2,000 Cr. The rules go by the latest
          accounts Yahoo Finance has, and say nothing about how a company is
          run. The return on equity shown is worked out from the latest balance
          sheet, so it can differ a little from the rule.
        </p>
      </CardFooter>
    </Card>
  )
}

async function IdeaStocks({ id }: { id: IdeaId }) {
  const { stocks, total } = await getIdeaStocks(id)
  if (stocks.length === 0) {
    return (
      <p className="text-muted-foreground">
        No company meets all of these right now.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">
        {total > stocks.length
          ? `The ${stocks.length} largest of ${total} companies that meet every rule`
          : `All ${total} companies that meet every rule`}
      </p>
      <CompanyTable companies={stocks} />
    </div>
  )
}

function IdeaStocksSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <TextSkeleton className="w-80" />
      <CompaniesSkeleton rows={25} />
    </div>
  )
}

/** The shortlists can show before it's known which one is current. */
function IdeaSkeleton() {
  return (
    <>
      <IdeaNav current={null} />
      <Card size="sm">
        <CardContent className="flex flex-col gap-5">
          <Loading label="shortlist" className="flex flex-col gap-1.5">
            <span className="text-lg">
              <TextSkeleton className="w-56" />
            </span>
            <TextSkeleton className="w-136" />
            <div className="mt-3.5 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <TextSkeleton key={index} className="w-48" />
              ))}
            </div>
          </Loading>
          <IdeaStocksSkeleton />
        </CardContent>
      </Card>
    </>
  )
}
