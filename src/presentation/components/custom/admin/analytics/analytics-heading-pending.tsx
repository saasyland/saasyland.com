import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const AnalyticsHeadingPending = (): JSX.Element => (
  <div className="max-w-2xl">
    <Skeleton className="h-lh w-40 scale-y-70 text-title" />
    <div className="mt-1 flex flex-col text-body-sm">
      <Skeleton className="h-lh w-120 max-w-full scale-y-70" />
      <Skeleton className="h-lh w-80 max-w-full scale-y-70" />
    </div>
  </div>
)
