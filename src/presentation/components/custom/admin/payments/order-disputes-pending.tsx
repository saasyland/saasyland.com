import type { JSX } from "react"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PaymentsCardHeaderPending } from "~/src/presentation/components/custom/admin/payments/payments-card-header-pending"

export const OrderDisputesPending = (): JSX.Element => (
  <Card>
    <PaymentsCardHeaderPending />
    <CardContent>
      <Skeleton className="h-lh w-56 max-w-full scale-y-70 text-sm" />
    </CardContent>
  </Card>
)
