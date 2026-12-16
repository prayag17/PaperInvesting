import { Loading, ParagraphSkeleton, TextSkeleton } from "@/components/loading"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { SessionLegend } from "./market-banner"

export function MarketBannerSkeleton() {
  return (
    <Card className="gap-0 py-0">
      <Loading
        label="market hours"
        className="grid lg:grid-cols-[20rem_minmax(0,1fr)]"
      >
        <div className="flex flex-col justify-center gap-3 p-5">
          <span className="text-base">
            <TextSkeleton className="w-36" />
          </span>
          <div className="flex flex-col">
            <TextSkeleton className="w-16" />
            <span className="text-4xl">
              <TextSkeleton className="w-48" />
            </span>
          </div>
          <div className="leading-relaxed">
            <ParagraphSkeleton lines={3} />
          </div>
          <span className="text-xs">
            <TextSkeleton className="w-52" />
          </span>
        </div>
        <div className="flex flex-col">
          <Skeleton className="h-40 sm:h-44 lg:h-auto lg:min-h-44 lg:flex-1" />
          <div className="mt-2 flex h-8 items-center justify-between px-3 text-xs">
            <TextSkeleton className="w-28" />
            <TextSkeleton className="w-28" />
          </div>
        </div>
      </Loading>
      <SessionLegend />
    </Card>
  )
}
