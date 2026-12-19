import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const FieldPending = (): JSX.Element => (
  <div className="flex w-full flex-col gap-2">
    <Skeleton className="h-lh w-28 scale-y-70 text-sm leading-snug" />
    <Skeleton className="h-8 w-full rounded-md" />
  </div>
)
