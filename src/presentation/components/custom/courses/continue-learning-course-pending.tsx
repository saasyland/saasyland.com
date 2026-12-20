import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const ContinueLearningCoursePending = (): JSX.Element => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
    <Skeleton className="aspect-video w-full rounded-md sm:w-36" />
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <Skeleton className="h-lh w-48 max-w-full scale-y-70 text-body" />
        <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-body-sm" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-lh w-40 scale-y-70 text-spec" />
        <Skeleton className="h-1 w-full rounded-full" />
      </div>
    </div>
    <Skeleton className="h-7 w-20 rounded-md" />
  </div>
)
