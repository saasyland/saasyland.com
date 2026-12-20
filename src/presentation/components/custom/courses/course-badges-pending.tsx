import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const CourseBadgesPending = (): JSX.Element => (
  <div className="flex gap-2">
    <Skeleton className="h-5.5 w-16 rounded-md" />
    <Skeleton className="h-5.5 w-24 rounded-md" />
  </div>
)
