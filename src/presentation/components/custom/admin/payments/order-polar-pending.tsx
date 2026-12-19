import type { JSX } from "react"

import { ORDER_POLAR_AMOUNTS, ORDER_POLAR_DETAILS } from "~/src/modules/order/order.constants"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PaymentsCardHeaderPending } from "~/src/presentation/components/custom/admin/payments/payments-card-header-pending"
import { PaymentsDetailRowsPending } from "~/src/presentation/components/custom/admin/payments/payments-detail-rows-pending"

export const OrderPolarPending = (): JSX.Element => (
  <Card>
    <PaymentsCardHeaderPending />
    <CardContent className="flex flex-col gap-4">
      <PaymentsDetailRowsPending rows={ORDER_POLAR_AMOUNTS} />
      <PaymentsDetailRowsPending rows={ORDER_POLAR_DETAILS} />
      <Skeleton className="h-7 w-32 rounded-md" />
    </CardContent>
  </Card>
)
