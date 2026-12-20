import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const ContinueLearningEmptyPending = (): JSX.Element => (
  <div className="flex flex-col items-center gap-4 rounded-lg border p-6">
    <Skeleton className="mb-2 size-14 rounded-lg" />
    <Skeleton className="h-lh w-40 scale-y-70 text-base" />
    <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-sm" />
    <Skeleton className="h-7 w-32 rounded-md" />
  </div>
)
