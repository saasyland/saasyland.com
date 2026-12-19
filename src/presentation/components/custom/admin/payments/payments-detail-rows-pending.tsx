import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const PaymentsDetailRowsPending = ({ rows }: { readonly rows: readonly string[] }): JSX.Element => (
  <div className="divide-y divide-border text-sm">
    {rows.map((row) => (
      <div className="flex items-center justify-between gap-4 py-2.5" key={row}>
        <Skeleton className="h-lh w-28 scale-y-70" />
        <Skeleton className="h-lh w-20 scale-y-70" />
      </div>
    ))}
  </div>
)
