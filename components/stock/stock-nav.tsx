"use client"

import Link from "@/components/link"
import { useSelectedLayoutSegment } from "next/navigation"
import { useEffect, useRef } from "react"

import {
  getFinancialsHref,
  getStockHref,
  getStockNewsHref,
  getValuationHref,
} from "@/lib/market/symbol"
import { cn } from "@/lib/utils"
import { IS_PERSONAL_INSTANCE } from "@/lib/config"

export function StockNav({ symbol }: { symbol: string }) {
  const segment = useSelectedLayoutSegment()
  const navRef = useRef<HTMLElement>(null)

  // On a phone, the current tab can be past the edge of the screen.
  useEffect(() => {
    const nav = navRef.current
    const current = nav?.querySelector<HTMLElement>("[aria-current]")
    if (!nav || !current) return
    const navBox = nav.getBoundingClientRect()
    const box = current.getBoundingClientRect()
    if (box.right > navBox.right) nav.scrollLeft += box.right - navBox.right
    else if (box.left < navBox.left) nav.scrollLeft += box.left - navBox.left
  }, [segment])

  const pages = [
    { label: "Overview", href: getStockHref(symbol), segment: null },
    {
      label: "Financial results",
      href: getFinancialsHref(symbol),
      segment: "financials",
    },
    {
      label: IS_PERSONAL_INSTANCE ? "Is it expensive?" : "Valuation",
      href: getValuationHref(symbol),
      segment: "valuation",
    },
    {
      label: "News and big trades",
      href: getStockNewsHref(symbol),
      segment: "news",
    },
  ]

  return (
    <nav
      ref={navRef}
      aria-label="Stock"
      className="flex [scrollbar-width:none] gap-6 overflow-x-auto border-b"
    >
      {pages.map((page) => {
        const isCurrent = page.segment === segment
        return (
          <Link
            key={page.href}
            href={page.href}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "border-b-2 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset",
              isCurrent
                ? "border-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {page.label}
          </Link>
        )
      })}
    </nav>
  )
}
