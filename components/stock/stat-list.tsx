import { TextSkeleton } from "@/components/loading"
import { Term } from "@/components/term"
import type { TermId } from "@/lib/market/glossary"

export interface Stat {
  label: string
  value: string
  /** Makes the label explain itself. */
  term?: TermId
  /** The value before formatting, to put the explanation in practical terms. */
  raw?: number | null
}

/** Label and value pairs, one to a line. */
export function StatList({ stats }: { stats: Stat[] }) {
  return (
    <dl className="flex flex-col">
      {stats.map(({ label, value, term, raw }) => (
        <div
          key={label}
          className="flex items-baseline justify-between gap-4 border-b py-2.5 last:border-b-0"
        >
          <dt className="text-muted-foreground">
            {term ? (
              <Term id={term} value={raw}>
                {label}
              </Term>
            ) : (
              label
            )}
          </dt>
          <dd className="text-right font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function StatListSkeleton({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex justify-between gap-4 border-b py-2.5 last:border-b-0"
        >
          <TextSkeleton className={index % 3 === 1 ? "w-32" : "w-24"} />
          <TextSkeleton className={index % 2 ? "w-14" : "w-18"} />
        </div>
      ))}
    </div>
  )
}
