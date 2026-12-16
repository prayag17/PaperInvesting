"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { SearchIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState, useTransition } from "react"

import { CompanySkeleton, Loading } from "@/components/loading"
import { NavigationBar, RefreshBar } from "@/components/progress-bar"
import { StockLogo } from "@/components/stock-logo"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { searchQuery } from "@/lib/market/queries"
import { getStockHref, getTicker } from "@/lib/market/symbol"

export function StockSearch() {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isNavigating, startNavigation] = useTransition()

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey) &&
        !event.repeat
      ) {
        event.preventDefault()
        setIsOpen((open) => !open)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <>
      <NavigationBar isActive={isNavigating} />
      <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
        <SearchIcon data-icon="inline-start" />
        Search<span className="hidden sm:inline">stocks</span>
        <Kbd className="hidden sm:inline-flex">Ctrl K</Kbd>
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          className="top-24 translate-y-0 overflow-hidden p-0 sm:max-w-xl"
          showCloseButton={false}
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Search stocks</DialogTitle>
            <DialogDescription>
              Find a company listed on the NSE or BSE
            </DialogDescription>
          </DialogHeader>
          <SearchCommand
            onSelect={(symbol) => {
              setIsOpen(false)
              startNavigation(() => router.push(getStockHref(symbol)))
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Separate from the dialog so that every opening starts afresh. */
function SearchCommand({ onSelect }: { onSelect: (symbol: string) => void }) {
  const [input, setInput] = useState("")
  const term = useDebouncedValue(input.trim().toLowerCase(), 200)
  const { data, isError, isPending, isPlaceholderData } = useQuery({
    ...searchQuery(term),
    enabled: term.length > 0,
    placeholderData: keepPreviousData,
  })
  const results = term ? (data ?? []) : []

  let message: string | null = null
  if (!term)
    message =
      "Try a name, symbol, initials or sector, like “sbi” or “tata technology”"
  else if (isError) message = "Search isn't available right now"
  else if (!isPending && results.length === 0)
    message = `No stocks match “${term}”`

  return (
    // Yahoo has already matched and ranked the results.
    <Command shouldFilter={false}>
      <CommandInput
        placeholder="Name, symbol, initials or sector"
        maxLength={50}
        value={input}
        onValueChange={setInput}
      />
      <div className="relative">
        <RefreshBar isActive={term.length > 0 && isPlaceholderData} />
        <CommandList className="max-h-[60svh]">
          {term && isPending ? (
            <SearchSkeleton />
          ) : message ? (
            <p
              role="status"
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              {message}
            </p>
          ) : (
            <CommandGroup heading="Stocks">
              {results.map((result) => (
                <CommandItem
                  key={result.symbol}
                  value={result.symbol}
                  onSelect={() => onSelect(result.symbol)}
                >
                  <StockLogo symbol={result.symbol} />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{result.name}</span>
                    <span className="truncate text-muted-foreground">
                      {[getTicker(result.symbol), result.sector]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                  <CommandShortcut>{result.exchange}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </div>
    </Command>
  )
}

/** Waits a moment, as the first results are usually quick. */
function SearchSkeleton() {
  return (
    <div
      role="status"
      className="animate-in delay-150 fill-mode-both [--shimmer:var(--popover)] fade-in"
    >
      <Loading label="results" className="flex flex-col gap-4 px-4 py-5">
        {Array.from({ length: 4 }, (_, index) => (
          <CompanySkeleton key={index} index={index} />
        ))}
      </Loading>
    </div>
  )
}
