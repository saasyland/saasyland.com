import type { JSX } from "react"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PaymentsBadgePending } from "~/src/presentation/components/custom/admin/payments/payments-badge-pending"

const ROWS: readonly string[] = ["first", "second"]

export const UserOrdersPending = (): JSX.Element => (
  <Card>
    <CardHeader className="border-b">
      <Skeleton className="h-lh w-20 scale-y-70 text-base leading-snug" />
    </CardHeader>
    <CardContent className="flex flex-col gap-4 text-sm">
      <div className="flex items-start justify-between gap-4">
        <Skeleton className="h-lh w-32 scale-y-70" />
        <Skeleton className="h-lh w-20 scale-y-70" />
      </div>
      <div className="divide-y divide-border border-t border-border">
        {ROWS.map((row) => (
          <div className="flex items-center justify-between gap-4 py-2.5" key={row}>
            <div className="flex flex-col">
              <Skeleton className="h-lh w-32 scale-y-70" />
              <Skeleton className="h-lh w-28 scale-y-70 text-spec" />
            </div>
            <div className="flex flex-col items-end gap-1">
              <Skeleton className="h-lh w-16 scale-y-70" />
              <PaymentsBadgePending />
            </div>
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
)
