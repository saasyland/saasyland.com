import type { JSX } from "react"

import { ORDER } from "~/src/modules/order/order.constants"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PaymentsCardHeaderPending } from "~/src/presentation/components/custom/admin/payments/payments-card-header-pending"
import { PaymentsDetailRowsPending } from "~/src/presentation/components/custom/admin/payments/payments-detail-rows-pending"

export const OrderPolarPending = (): JSX.Element => (
  <Card>
    <PaymentsCardHeaderPending />
    <CardContent className="flex flex-col gap-4">
      <PaymentsDetailRowsPending rows={ORDER.POLAR_AMOUNTS} />
      <PaymentsDetailRowsPending rows={ORDER.POLAR_DETAILS} />
      <Skeleton className="h-7 w-32 rounded-md" />
    </CardContent>
  </Card>
)
