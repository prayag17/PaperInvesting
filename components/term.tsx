"use client"

import Link from "@/components/link"

import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { explainValue, getTerm, type TermId } from "@/lib/market/glossary"
import { cn } from "@/lib/utils"

/** A label that explains itself when it's pressed. */
export function Term({
  id,
  value,
  className,
  children,
}: {
  id: TermId
  /** The figure beside the label, to explain in practical terms. */
  value?: number | null
  className?: string
  children: React.ReactNode
}) {
  const { name, alsoCalled, meaning, howToRead, formula } = getTerm(id)
  const reading = explainValue(id, value)

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "text-left underline decoration-muted-foreground/60 decoration-dotted underline-offset-4 outline-none hover:decoration-foreground hover:decoration-solid focus-visible:ring-[3px] focus-visible:ring-ring/50",
          className
        )}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 gap-3 leading-relaxed">
        <div className="flex flex-col gap-0.5">
          <PopoverTitle className="text-base tracking-normal normal-case">
            {name}
          </PopoverTitle>
          {alsoCalled ? (
            <p className="text-xs text-muted-foreground">
              Also called {alsoCalled}
            </p>
          ) : null}
        </div>
        <PopoverDescription className="mt-0 text-foreground">
          {meaning}
        </PopoverDescription>
        {reading ? (
          <div className="bg-muted p-3">
            <p className="text-xs text-muted-foreground">Here</p>
            <p className="font-medium">{reading}</p>
          </div>
        ) : null}
        <div>
          <p className="text-xs text-muted-foreground">How to read it</p>
          <p>{howToRead}</p>
        </div>
        {formula ? (
          <div>
            <p className="text-xs text-muted-foreground">
              How it&apos;s worked out
            </p>
            <p>{formula}</p>
          </div>
        ) : null}
        <Link
          href={`/learn#${id}`}
          className="w-fit text-xs font-medium underline underline-offset-4"
        >
          See every term
        </Link>
      </PopoverContent>
    </Popover>
  )
}
