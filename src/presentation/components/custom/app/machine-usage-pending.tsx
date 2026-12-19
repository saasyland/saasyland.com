import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const MachineUsagePending = (): JSX.Element => (
  <div className="flex flex-col gap-2">
    <div className="flex justify-between text-body-sm">
      <Skeleton className="h-lh w-20 scale-y-70" />
      <Skeleton className="h-lh w-12 scale-y-70" />
    </div>
    <Skeleton className="h-1 w-full rounded-full" />
  </div>
)
