import type { Metadata } from "next"
import { DM_Sans, Geist_Mono } from "next/font/google"

import "./globals.css"
import { SiteHeader } from "@/components/layout/site-header"
import { QueryProvider } from "@/components/query-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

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
                <p className="mx-auto w-full max-w-7xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
                  Prices and accounts from Yahoo Finance, trades and filings
                  from the NSE. Prices can be delayed by up to 15 minutes.
                </p>
              </footer>
            </div>
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
