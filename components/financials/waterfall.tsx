import type { CSSProperties, ReactNode } from "react"

import { Term } from "@/components/term"
import type { TermId } from "@/lib/market/glossary"
import { cn } from "@/lib/utils"

export interface WaterfallStep {
  label: string
  /** Makes the label explain itself. */
  term?: TermId
  /** A total starts from zero. A change starts where the last step ended. */
  type: "total" | "change"
  value: number
  color: string
  /** The figure to read off, with an optional second one beside it. */
  display: string
  note?: string
}

/** What a step took away: its own color, faded and striped. */
function takenAway(color: string) {
  return `repeating-linear-gradient(-45deg, color-mix(in oklab, ${color} 75%, transparent) 0 2px, color-mix(in oklab, ${color} 22%, transparent) 2px 6px)`
}

/** Money coming in looks the same whichever step brings it. */
function changeFill(value: number, color: string) {
  return value > 0 ? "var(--chart-3)" : takenAway(color)
}

/**
 * How one amount turns into another, step by step, from top to bottom. Every
 * bar starts from zero and shows what's left after its step, so reading down
 * the bars shrink as costs take their part and grow when money comes in.
 */
export function Waterfall({
  steps,
  formatLeft,
  legend,
}: {
  steps: WaterfallStep[]
  /** Labels what's left after each change, as in `₹25.6 left`. */
  formatLeft?: (value: number) => string
  /** Names the kinds of bar in between the totals, above the chart. */
  legend?: { left: string }
}) {
  const ends = steps.reduce<number[]>(
    (ends, { type, value }) => [
      ...ends,
      type === "total" ? value : (ends.at(-1) ?? 0) + value,
    ],
    []
  )
  const low = Math.min(0, ...ends)
  const high = Math.max(0, ...ends)
  const toPercent = (value: number) =>
    high === low ? 0 : ((value - low) / (high - low)) * 100
  const span = (from: number, to: number) => {
    const start = toPercent(Math.min(from, to))
    return {
      left: `${start}%`,
      width: `${toPercent(Math.max(from, to)) - start}%`,
    }
  }

  const totals = steps.filter(({ type }) => type === "total")
  // What's left keeps the color of where it started, only quieter.
  const first = totals[0]?.color
  const leftColor = first
    ? `color-mix(in oklab, ${first} 55%, var(--card))`
    : "var(--muted-foreground)"
  return (
    <div className="flex flex-col gap-4">
      {legend ? (
        <ul
          aria-hidden
          className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
        >
          {/* In the order they appear: the start, the steps, then the end. */}
          {totals.slice(0, 1).map(({ label, color }) => (
            <LegendItem key={label} background={color}>
              {label}
            </LegendItem>
          ))}
          <LegendItem background={leftColor}>{legend.left}</LegendItem>
          {steps.map(({ label, type, value, color }) =>
            type === "change" && value !== 0 ? (
              <LegendItem key={label} background={changeFill(value, color)}>
                {label}
              </LegendItem>
            ) : null
          )}
          {totals.slice(1).map(({ label, color }) => (
            <LegendItem key={label} background={color}>
              {label}
            </LegendItem>
          ))}
        </ul>
      ) : null}

      <ol className="flex flex-col gap-3.5">
        {steps.map(
          ({ label, term, type, value, color, display, note }, index) => {
            const end = ends[index]
            const from = type === "total" ? 0 : (ends[index - 1] ?? 0)
            const isTotal = type === "total"

            return (
              <li key={label} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-4">
                  <span className={isTotal ? "font-semibold" : undefined}>
                    {term ? <Term id={term}>{label}</Term> : label}
                  </span>
                  <span className="flex items-baseline gap-2 text-right whitespace-nowrap tabular-nums">
                    {note ? (
                      <span className="text-xs text-muted-foreground">
                        {note}
                      </span>
                    ) : null}
                    <span className="min-w-14 font-semibold">{display}</span>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div aria-hidden className="relative h-3 flex-1 bg-muted/60">
                    {isTotal ? (
                      <Bar style={{ ...span(0, end), background: color }} />
                    ) : (
                      <>
                        <Bar
                          style={{ ...span(0, end), background: leftColor }}
                        />
                        <Bar
                          style={{
                            ...span(from, end),
                            background: changeFill(value, color),
                          }}
                        />
                      </>
                    )}
                    {low < 0 ? (
                      <div
                        className="absolute -inset-y-1 w-px bg-foreground/60"
                        style={{ left: `${toPercent(0)}%` }}
                      />
                    ) : null}
                  </div>
                  {formatLeft ? (
                    <span
                      className={cn(
                        "min-w-20 text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums",
                        isTotal && "invisible"
                      )}
                    >
                      {isTotal ? null : formatLeft(end)}
                    </span>
                  ) : null}
                </div>
              </li>
            )
          }
        )}
      </ol>
    </div>
  )
}

function Bar({ style }: { style: CSSProperties }) {
  return (
    <div
      className="absolute inset-y-0 min-w-0.5 rounded-xs transition-[left,width] duration-300 motion-reduce:transition-none"
      style={style}
    />
  )
}

function LegendItem({
  background,
  children,
}: {
  background: string
  children: ReactNode
}) {
  return (
    <li className="flex items-center gap-1.5">
      <span className="size-3 rounded-xs" style={{ background }} />
      {children}
    </li>
  )
}
