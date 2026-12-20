import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const AnalyticsFigurePending = (): JSX.Element => (
  <div>
    <Skeleton className="h-lh w-24 scale-y-70 text-label" />
    <Skeleton className="mt-1 h-lh w-20 scale-y-70 text-headline-support" />
  </div>
)
