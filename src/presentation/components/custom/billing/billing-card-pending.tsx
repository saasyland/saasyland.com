import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

interface BillingCardPendingProps {
  readonly hasAction?: boolean
  readonly rows: readonly string[]
}

export const BillingCardPending = ({ hasAction = false, rows }: BillingCardPendingProps): JSX.Element => (
  <Card>
    <CardHeader>
      <Skeleton className="h-lh w-28 scale-y-70 text-base leading-snug" />
      <Skeleton className="h-lh w-72 max-w-full scale-y-70 text-sm" />
    </CardHeader>
    <CardContent className="flex flex-col gap-4">
      {rows.length === 0 && <Skeleton className="h-lh w-56 scale-y-70 text-sm" />}
      <div className="flex flex-col divide-y divide-border empty:hidden">
        {rows.map((row) => (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 first:pt-0 last:pb-0" key={row}>
            <div className="flex min-w-0 flex-col gap-0.5">
              <Skeleton className="h-lh w-40 scale-y-70 text-sm" />
              <Skeleton className="h-lh w-24 scale-y-70 text-spec" />
            </div>
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-end gap-1">
                <Skeleton className="h-lh w-16 scale-y-70 text-sm" />
                <Skeleton className="h-5.5 w-14 rounded-md" />
              </div>
              {hasAction && <Skeleton className="h-7 w-20 rounded-md" />}
            </div>
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
)
