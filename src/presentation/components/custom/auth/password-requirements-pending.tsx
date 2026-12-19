import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const PasswordRequirementsPending = (): JSX.Element => (
  <div className="flex flex-col gap-2 text-body-sm">
    <div className="flex items-start gap-2.5">
      <Skeleton className="mt-0.5 size-4 shrink-0 rounded-sm" />
      <Skeleton className="h-lh w-52 scale-y-70" />
    </div>
    <Skeleton className="h-lh w-4/5 scale-y-70" />
  </div>
)
