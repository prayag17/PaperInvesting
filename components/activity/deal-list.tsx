import Link from "@/components/link"

import { TextSkeleton } from "@/components/loading"
import { Term } from "@/components/term"
import {
  formatDate,
  formatPercent,
  formatPrice,
  formatRupees,
} from "@/lib/format"
import { getStockNewsHref } from "@/lib/market/symbol"
import type { DealGroup, DealParty } from "@/lib/market/types"

const MAX_PARTIES = 4

/** Who bought and who sold, with same-day traders left out. */
export function DealList({
  deals,
  showCompany = false,
}: {
  deals: DealGroup[]
  showCompany?: boolean
}) {
  return (
    <ul className="flex flex-col gap-5">
      {deals.map((deal) => (
        <li
          key={`${deal.day} ${deal.symbol}`}
          className="flex flex-col gap-3 border-t pt-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h3 className="text-base font-semibold">
              {showCompany ? (
                <Link
                  href={getStockNewsHref(deal.symbol)}
                  className="underline-offset-4 hover:underline"
                >
                  {deal.name}
                </Link>
              ) : (
                formatDate(deal.day)
              )}
            </h3>
            <p className="text-muted-foreground tabular-nums">
              <span className="font-semibold text-foreground">
                {formatRupees(deal.value)}
              </span>{" "}
              at about {formatPrice(deal.price)} a share
              {deal.shareOfCompany !== null && deal.shareOfCompany >= 0.0005
                ? `, ${formatPercent(roundShare(deal.shareOfCompany))} of the company`
                : null}
            </p>
          </div>
          <div className="grid gap-x-10 gap-y-3 sm:grid-cols-2">
            <Parties
              label="Bought"
              parties={deal.buyers}
              emptyMessage="No single big buyer: many smaller ones"
            />
            <Parties
              label="Sold"
              parties={deal.sellers}
              emptyMessage="No single big seller: many smaller ones"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {deal.kinds.map((kind, index) => (
              <span key={kind}>
                {index > 0 ? " and " : null}
                <Term
                  id={kind === "block" ? "blockDeal" : "bulkDeal"}
                  className="text-xs"
                >
                  {kind === "block" ? "Block deal" : "Bulk deal"}
                </Term>
              </span>
            ))}
            {showCompany ? ` on ${formatDate(deal.day)}` : null}
            {deal.dayTraders > 0
              ? `. Left out ${deal.dayTraders} ${
                  deal.dayTraders === 1 ? "trader" : "traders"
                } who bought and sold the same day`
              : null}
          </p>
        </li>
      ))}
    </ul>
  )
}

function roundShare(share: number) {
  return Math.round(share * 1000) / 1000
}

function Parties({
  label,
  parties,
  emptyMessage,
}: {
  label: string
  parties: DealParty[]
  emptyMessage: string
}) {
  const hidden = parties.length - MAX_PARTIES

  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-xs text-muted-foreground">{label}</h4>
      {parties.length === 0 ? (
        <p className="text-muted-foreground">{emptyMessage}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {parties
            .slice(0, MAX_PARTIES)
            .map(({ name, isInstitution, value }) => (
              <li key={name} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">
                  {name}
                  {isInstitution ? (
                    <span className="text-muted-foreground">
                      {" "}
                      (fund or bank)
                    </span>
                  ) : null}
                </span>
                <span className="font-medium whitespace-nowrap tabular-nums">
                  {formatRupees(value)}
                </span>
              </li>
            ))}
          {hidden > 0 ? (
            <li className="text-muted-foreground">and {hidden} more</li>
          ) : null}
        </ul>
      )}
    </div>
  )
}

export function DealListSkeleton({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-5">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex flex-col gap-3 border-t pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <span className="text-base">
              <TextSkeleton className={index % 2 ? "w-44" : "w-56"} />
            </span>
            <TextSkeleton className="w-64" />
          </div>
          <div className="grid gap-x-10 gap-y-3 sm:grid-cols-2">
            {["Bought", "Sold"].map((label) => (
              <div key={label} className="flex flex-col gap-1">
                <span className="text-xs">
                  <TextSkeleton className="w-12" />
                </span>
                <div className="flex justify-between gap-4">
                  <TextSkeleton className="w-52" />
                  <TextSkeleton className="w-14" />
                </div>
              </div>
            ))}
          </div>
          <span className="text-xs">
            <TextSkeleton className="w-36" />
          </span>
        </div>
      ))}
    </div>
  )
}
