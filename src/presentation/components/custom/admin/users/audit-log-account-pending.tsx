import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const AuditLogAccountPending = (): JSX.Element => (
  <div className="flex flex-col">
    <Skeleton className="h-lh w-28 scale-y-70 text-sm" />
    <Skeleton className="h-lh w-40 scale-y-70 text-spec" />
  </div>
)
