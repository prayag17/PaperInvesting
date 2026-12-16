import Link from "@/components/link"

import { SiteNav } from "./site-nav"
import { StockSearch } from "./stock-search"
import { ThemeToggle } from "./theme-toggle"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="text-sm font-semibold tracking-widest whitespace-nowrap uppercase"
        >
          PaperInvesting
        </Link>
        <SiteNav className="hidden flex-1 px-4 md:flex" />
        <div className="flex items-center gap-2">
          <StockSearch />
          <ThemeToggle />
        </div>
      </div>
      <SiteNav className="overflow-x-auto border-t px-4 py-2.5 sm:px-6 md:hidden" />
    </header>
  )
}
