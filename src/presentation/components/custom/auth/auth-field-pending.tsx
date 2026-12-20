import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const AuthFieldPending = (): JSX.Element => (
  <div className="flex flex-col gap-2">
    <Skeleton className="h-lh w-20 scale-y-70 text-body-sm" />
    <Skeleton className="h-11 w-full rounded-md" />
  </div>
)
