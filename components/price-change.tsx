import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react"

import { formatChange, formatChangePercent } from "@/lib/format"
import { cn } from "@/lib/utils"

/** A move in price, told apart by sign and arrow as well as by color. */
export function PriceChange({
  change,
  changePercent,
  variant = "default",
  className,
}: {
  /** Leave out to show the percentage alone. */
  change?: number
  changePercent: number
  /** `glass` is a frosted chip that stays readable on top of a chart. */
  variant?: "default" | "glass"
  className?: string
}) {
  const Icon =
    changePercent > 0
      ? ArrowUpIcon
      : changePercent < 0
        ? ArrowDownIcon
        : MinusIcon

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium whitespace-nowrap tabular-nums",
        variant === "glass" &&
          "bg-card/40 px-2 py-1 text-sm font-semibold shadow-sm ring-1 ring-foreground/10 backdrop-blur-md ring-inset",
        changePercent > 0 && "text-gain",
        changePercent < 0 && "text-loss",
        changePercent === 0 && "text-muted-foreground",
        className
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {change === undefined
        ? formatChangePercent(changePercent)
        : `${formatChange(change)} (${formatChangePercent(changePercent)})`}
    </span>
  )
}
