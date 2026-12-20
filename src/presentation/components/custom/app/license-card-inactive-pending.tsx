import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const LicenseCardInactivePending = (): JSX.Element => (
  <>
    <Skeleton className="h-lh w-3/4 scale-y-70 text-sm" />
    <div className="flex flex-wrap items-center gap-3">
      <Skeleton className="h-7 w-36 rounded-md" />
      <Skeleton className="h-7 w-28 rounded-md" />
    </div>
  </>
)
