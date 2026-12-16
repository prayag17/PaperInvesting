import type { Metadata } from "next"

import { Card, CardContent } from "@/components/ui/card"
import { IS_DELAYED, PRICE_DELAY_DAYS } from "@/lib/config"

export const metadata: Metadata = {
  title: "Disclaimer",
  description:
    "PaperInvesting is for learning only. It isn't registered with SEBI and doesn't give investment advice.",
}

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "For learning only",
    body: [
      "PaperInvesting is a personal, noncommercial project made only for educational purposes: to help people learn how to read stock prices, company accounts and market news.",
    ],
  },
  {
    title: "Not a SEBI-registered adviser",
    body: [
      "The maker of this site is not registered with the Securities and Exchange Board of India (SEBI) as an investment adviser under the SEBI (Investment Advisers) Regulations, 2013, or as a research analyst under the SEBI (Research Analysts) Regulations, 2014, and is not a stockbroker or any other SEBI intermediary.",
    ],
  },
  {
    title: "Not investment advice",
    body: [
      "Nothing on this site is investment, financial, tax or legal advice, or a recommendation or offer to buy, sell or hold any security. Screens, signals, valuations, health reports, news flags and lists of companies only show what the data says, applied the same way to every stock. They don't consider your goals, finances or appetite for risk.",
      "Investments in the securities market are subject to market risks. Read all related documents carefully, and talk to a SEBI-registered investment adviser before you make any investment decision. You alone are responsible for the decisions you make.",
    ],
  },
  ...(IS_DELAYED
    ? [
        {
          title: "Prices are a month old",
          body: [
            `As SEBI requires of educational platforms, every share price, index level, trade and figure worked out from a price on this site is from a trading session at least ${PRICE_DELAY_DAYS} days in the past. Nothing here shows where a price is today, or where it may go.`,
          ],
        },
      ]
    : []),
  {
    title: "Data can be wrong or late",
    body: [
      "Prices, company accounts, trades, filings and news come from third parties, including Yahoo Finance, the NSE and newspapers' RSS feeds. They are shown as received, and can be incomplete or wrong. Check anything important against the exchange or the company's own filings.",
    ],
  },
  {
    title: "No liability",
    body: [
      "This site is provided as is, without any warranty. As far as the law allows, its maker is not liable for any loss or damage, direct or indirect, that comes from using it or relying on anything it shows.",
    ],
  },
  {
    title: "Trademarks and sources",
    body: [
      "Company names, logos and trademarks belong to their owners and are used only to identify the companies. Mentioning a company doesn't mean it endorses this site, or that this site endorses it.",
    ],
  },
]

export default function DisclaimerPage() {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Disclaimer
        </h1>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          By using this site, you agree that you have read and understood what
          follows.
        </p>
      </div>
      <Card>
        <CardContent className="flex max-w-prose flex-col gap-6">
          {SECTIONS.map(({ title, body }) => (
            <section key={title} className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold">{title}</h2>
              {body.map((paragraph) => (
                <p key={paragraph} className="leading-relaxed text-pretty">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </CardContent>
      </Card>
    </>
  )
}
