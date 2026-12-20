import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const SettingsRowTitlePending = ({ hasBadge = false }: { readonly hasBadge?: boolean }): JSX.Element => (
  <div className="flex flex-1 flex-col gap-0.5">
    <div className="flex items-center gap-2">
      <Skeleton className="h-lh w-28 scale-y-70 text-sm" />
      {hasBadge && <Skeleton className="h-5.5 w-16 rounded-md" />}
    </div>
    <Skeleton className="h-lh w-full max-w-72 scale-y-70 text-sm" />
  </div>
)
