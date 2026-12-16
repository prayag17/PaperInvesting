import { Skeleton } from "@/components/ui/skeleton"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

/*
 * Placeholders take the shape and size of what they stand in for, so nothing
 * jumps when it arrives. Text that's known up front, like a card's title, is
 * shown right away instead.
 */

/** Sweeps a highlight over the placeholders inside. */
export function Loading({
  label,
  className,
  children,
}: {
  /** What's on its way, for screen readers. */
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div>
      {/* Chrome doesn't clip this inside the animated element. */}
      <span className="sr-only">Loading {label}</span>
      <div aria-hidden className={cn("shimmer", className)}>
        {children}
      </div>
    </div>
  )
}

/**
 * Fades in what replaces a placeholder. Render it inside `<Suspense>`. Doesn't
 * affect the layout, and leaves the cards themselves still.
 */
export function Reveal({ children }: { children: React.ReactNode }) {
  return <div className="contents reveal">{children}</div>
}

/** Text as wide as `className` says, on a line as tall as the parent's. */
export function TextSkeleton({ className }: { className?: string }) {
  return (
    <span className="flex h-lh max-w-full min-w-0 items-center">
      <Skeleton className={cn("h-[0.7em] max-w-full", className)} />
    </span>
  )
}

/** A card with its title already in place. */
export function CardSkeleton({
  title,
  description,
  label = title.toLowerCase(),
  footer = null,
  contentClassName,
  children,
}: {
  title: string
  /** Leave out if it depends on what's loading. */
  description?: React.ReactNode
  label?: string
  footer?: React.ReactNode
  contentClassName?: string
  children: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {description ?? <TextSkeleton className="w-60" />}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        <Loading label={label} className={contentClassName}>
          {children}
        </Loading>
      </CardContent>
      {footer ? <CardFooter>{footer}</CardFooter> : null}
    </Card>
  )
}

const NAME_WIDTHS = ["w-20", "w-24", "w-16", "w-28", "w-18"]
const DETAIL_WIDTHS = ["w-40", "w-32", "w-44", "w-36", "w-28"]

/** A logo beside a ticker and a company name. */
export function CompanySkeleton({ index = 0 }: { index?: number }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <Skeleton className="size-10 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col">
        <TextSkeleton className={NAME_WIDTHS[index % NAME_WIDTHS.length]} />
        <TextSkeleton className={DETAIL_WIDTHS[index % DETAIL_WIDTHS.length]} />
      </div>
    </div>
  )
}

/**
 * A table of companies, with a column of figures for each class name. Those can
 * hide a column on phones, or be empty.
 */
export function CompanyTableSkeleton({
  rows,
  columns,
  rowClassName,
}: {
  rows: number
  columns: string[]
  rowClassName?: string
}) {
  return (
    <div>
      <div className="flex h-12 items-center gap-6 border-b px-3 text-xs">
        <span className="flex-1">
          <TextSkeleton className="w-14" />
        </span>
        {columns.map((className, index) => (
          <Cell key={index} className={className} bar="w-14" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div
          key={row}
          className={cn(
            "flex items-center gap-6 border-b p-3 last:border-b-0",
            rowClassName
          )}
        >
          <CompanySkeleton index={row} />
          {columns.map((className, index) => (
            <Cell
              key={index}
              className={className}
              bar={(row + index) % 3 === 0 ? "w-12" : "w-16"}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

function Cell({ className, bar }: { className: string; bar: string }) {
  return (
    <span className={cn("flex w-16 shrink-0 justify-end lg:w-28", className)}>
      <TextSkeleton className={bar} />
    </span>
  )
}

/** Lines of text, the last one shorter. */
export function ParagraphSkeleton({ lines }: { lines: number }) {
  return (
    <div>
      {Array.from({ length: lines }, (_, index) => (
        <TextSkeleton
          key={index}
          className={lines > 1 && index === lines - 1 ? "w-3/5" : "w-full"}
        />
      ))}
    </div>
  )
}

/** Percentages of the height, in the rough shape of a price chart. */
const BARS = [
  38, 44, 41, 52, 48, 57, 63, 55, 60, 68, 64, 72, 66, 58, 62, 70, 77, 73, 81,
  76, 69, 74, 83, 88, 80, 85, 78, 84, 91, 87,
]

/** A chart about to be drawn. Fills its parent unless given a height. */
export function ChartSkeleton({
  bars = BARS.length,
  className,
}: {
  bars?: number
  className?: string
}) {
  return (
    <div className={cn("flex h-full items-end gap-[1.5%] border-b", className)}>
      {BARS.slice(-bars).map((height, index) => (
        <Skeleton
          key={index}
          className="min-w-0 flex-1"
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  )
}
