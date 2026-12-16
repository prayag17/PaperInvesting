import { Term } from "@/components/term"
import type { TermId } from "@/lib/market/glossary"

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

/** How one amount turns into another, step by step, from top to bottom. */
export function Waterfall({ steps }: { steps: WaterfallStep[] }) {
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

  return (
    <ol className="flex flex-col gap-3.5">
      {steps.map(({ label, term, type, color, display, note }, index) => {
        const from = type === "total" ? 0 : (ends[index - 1] ?? 0)
        const start = toPercent(Math.min(from, ends[index]))
        const end = toPercent(Math.max(from, ends[index]))

        return (
          <li key={label} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-4">
              <span className={type === "total" ? "font-semibold" : undefined}>
                {term ? <Term id={term}>{label}</Term> : label}
              </span>
              <span className="flex items-baseline gap-2 text-right whitespace-nowrap tabular-nums">
                {note ? (
                  <span className="text-xs text-muted-foreground">{note}</span>
                ) : null}
                <span className="min-w-14 font-semibold">{display}</span>
              </span>
            </div>
            <div aria-hidden className="relative h-3 bg-muted/60">
              <div
                className="absolute inset-y-0 min-w-0.5 rounded-xs transition-[left,width] duration-300 motion-reduce:transition-none"
                style={{
                  left: `${start}%`,
                  width: `${end - start}%`,
                  background: color,
                }}
              />
              {low < 0 ? (
                <div
                  className="absolute -inset-y-1 w-px bg-foreground/60"
                  style={{ left: `${toPercent(0)}%` }}
                />
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
