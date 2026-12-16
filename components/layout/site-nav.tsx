"use client"

import Link from "@/components/link"
import { useSelectedLayoutSegment } from "next/navigation"
import { Suspense } from "react"

import { cn } from "@/lib/utils"
import { IS_PERSONAL_INSTANCE } from "@/lib/config"

const PAGES = [
  {
    label: IS_PERSONAL_INSTANCE ? "Find companies" : "Screens",
    href: "/ideas",
    segment: "ideas",
  },
  { label: "News", href: "/news", segment: "news" },
  { label: "Big trades", href: "/activity", segment: "activity" },
  { label: "Learn", href: "/learn", segment: "learn" },
] as const

export function SiteNav({ className }: { className?: string }) {
  // Pages with a symbol in their address don't know their segment while
  // prerendering. The links can show before it's known which one is current.
  return (
    <Suspense fallback={<NavLinks className={className} segment={null} />}>
      <CurrentNavLinks className={className} />
    </Suspense>
  )
}

function CurrentNavLinks({ className }: { className?: string }) {
  return <NavLinks className={className} segment={useSelectedLayoutSegment()} />
}

function NavLinks({
  className,
  segment,
}: {
  className?: string
  segment: string | null
}) {
  return (
    <nav aria-label="Main" className={cn("flex items-center gap-5", className)}>
      {PAGES.map((page) => {
        const isCurrent = page.segment === segment
        return (
          <Link
            key={page.href}
            href={page.href}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "text-sm font-medium whitespace-nowrap hover:text-foreground",
              isCurrent ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {page.label}
          </Link>
        )
      })}
    </nav>
  )
}
