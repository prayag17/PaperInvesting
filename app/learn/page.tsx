import type { Metadata } from "next"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  getTerm,
  GLOSSARY,
  type GlossaryEntry,
  type GlossaryGroup,
  type TermId,
} from "@/lib/market/glossary"

export const metadata: Metadata = {
  title: "Learn to read a company",
  description:
    "Sales, profit, cash flow, P/E and every other number on this site, explained in plain language.",
}

const STEPS: { question: string; answer: string; terms: TermId[] }[] = [
  {
    question: "Is it growing?",
    answer:
      "Start with sales over several years. A business that customers like sells more each year.",
    terms: ["revenue", "revenueGrowth"],
  },
  {
    question: "Does it make money?",
    answer:
      "See how much of each ₹100 of sales is left as profit, and whether that part grows or shrinks. Leave out one-offs.",
    terms: ["netProfit", "netMargin", "oneOffs"],
  },
  {
    question: "Is the profit real cash?",
    answer:
      "A sale counts as profit before the customer pays. Over a few years, cash should keep up with profit.",
    terms: ["operatingCashFlow", "freeCashFlow"],
  },
  {
    question: "Can it handle its debt?",
    answer:
      "Compare loans with cash and with shareholders' money. One bad year rarely sinks a company, but a loan it can't repay can.",
    terms: ["debt", "debtToEquity", "interest"],
  },
  {
    question: "Is the price fair?",
    answer:
      "Only now look at the share price. See what you pay for each rupee of profit, and compare it with similar companies.",
    terms: ["peRatio", "industryPeRatio", "returnOnEquity", "marketCap"],
  },
]

export default function LearnPage() {
  const groups: [string, GlossaryGroup][] = Object.entries(GLOSSARY)

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Learn to read a company
        </h1>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          Buying a share means owning a small part of a business. Ask these five
          questions in order before you do. Each stock&apos;s Financial results
          page answers the first four.
        </p>
      </div>

      <Card size="sm">
        <CardContent>
          <ol className="grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-5">
            {STEPS.map(({ question, answer, terms }, index) => (
              <li key={question} className="flex flex-col gap-2 border-t pt-3">
                <h2 className="text-base font-semibold">
                  {index + 1}. {question}
                </h2>
                <p className="leading-relaxed text-pretty">{answer}</p>
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {terms.map((id) => (
                    <li key={id}>
                      <a
                        href={`#${id}`}
                        className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      >
                        {getTerm(id).name}
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {groups.map(([id, { title, description, terms }]) => (
        <Card key={id} size="sm">
          <CardHeader>
            <CardTitle>
              <h2>{title}</h2>
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-10 gap-y-6 md:grid-cols-2">
              {Object.entries(terms).map(([id, entry]) => (
                <Entry key={id} id={id} entry={entry} />
              ))}
            </dl>
          </CardContent>
        </Card>
      ))}
    </>
  )
}

function Entry({ id, entry }: { id: string; entry: GlossaryEntry }) {
  return (
    <div
      id={id}
      className="flex scroll-mt-24 flex-col gap-1.5 border-t pt-4 target:border-foreground"
    >
      <dt>
        <span className="text-base font-semibold">{entry.name}</span>
        {entry.alsoCalled ? (
          <span className="block text-xs text-muted-foreground">
            Also called {entry.alsoCalled}
          </span>
        ) : null}
      </dt>
      <dd className="flex max-w-prose flex-col gap-1.5 leading-relaxed">
        <p>{entry.meaning}</p>
        <p className="text-muted-foreground">{entry.howToRead}</p>
        {entry.formula ? (
          <p className="font-medium">
            <span className="sr-only">Formula: </span>
            {entry.formula}
          </p>
        ) : null}
      </dd>
    </div>
  )
}
