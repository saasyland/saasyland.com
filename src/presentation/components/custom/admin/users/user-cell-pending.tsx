import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const UserCellPending = (): JSX.Element => (
  <div className="flex items-center gap-3">
    <Skeleton className="size-8 shrink-0 rounded-full" />
    <div className="flex min-w-0 flex-col">
      <Skeleton className="h-lh w-24 scale-y-70" />
      <Skeleton className="h-lh w-40 scale-y-70 text-spec" />
    </div>
  </div>
)
