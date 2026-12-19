import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const AppSidebarLinkPending = (): JSX.Element => (
  <div className="flex h-9 items-center gap-2.5 px-2 text-body-sm">
    <Skeleton className="size-4 shrink-0" />
    <Skeleton className="h-lh w-24 scale-y-70" />
  </div>
)
