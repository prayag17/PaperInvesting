import type { Metadata } from "next"
import { DM_Sans, Geist_Mono } from "next/font/google"

import "./globals.css"
import Link from "@/components/link"
import { IS_DELAYED, PRICE_DELAY_DAYS } from "@/lib/config"
import { SiteHeader } from "@/components/layout/site-header"
import { QueryProvider } from "@/components/query-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"
import { Analytics } from "@vercel/analytics/next"

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: { default: "PaperInvesting", template: "%s | PaperInvesting" },
  description: "Prices, movers and charts for stocks listed in India.",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "font-sans antialiased",
        fontMono.variable,
        dmSans.variable
      )}
    >
      <body>
        <QueryProvider>
          <ThemeProvider>
            <div className="flex min-h-svh flex-col">
              <SiteHeader />
              <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-8 sm:px-6">
                {children}
              </main>
              <footer className="border-t">
                <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
                  <p>
                    <span className="font-medium text-foreground">
                      For educational purposes only.
                    </span>{" "}
                    PaperInvesting is not registered with SEBI as an investment
                    adviser or research analyst, and nothing here is investment
                    advice or a recommendation to buy or sell. Talk to a
                    SEBI-registered adviser before you invest.{" "}
                    <Link
                      href="/disclaimer"
                      className="underline underline-offset-4 hover:text-foreground"
                    >
                      Read the full disclaimer
                    </Link>
                  </p>
                  <p>
                    Prices and accounts from Yahoo Finance, trades and filings
                    from the NSE.{" "}
                    {IS_DELAYED
                      ? `Prices and trades are at least ${PRICE_DELAY_DAYS} days old, as SEBI asks of educational sites.`
                      : "Prices can be delayed by up to 15 minutes."}
                  </p>
                </div>
              </footer>
            </div>
            <Analytics />
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
