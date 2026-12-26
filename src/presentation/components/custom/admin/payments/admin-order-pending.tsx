import type { JSX } from "react"

import { ORDER_MIRROR_DETAILS } from "~/src/modules/order/order.constants"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { OrderDisputesPending } from "~/src/presentation/components/custom/admin/payments/order-disputes-pending"
import { OrderPolarPending } from "~/src/presentation/components/custom/admin/payments/order-polar-pending"
import { PaymentsCardHeaderPending } from "~/src/presentation/components/custom/admin/payments/payments-card-header-pending"
import { PaymentsDetailRowsPending } from "~/src/presentation/components/custom/admin/payments/payments-detail-rows-pending"
import { PaymentsNamePending } from "~/src/presentation/components/custom/admin/payments/payments-name-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminOrderPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col gap-6 pb-6">
    <PageHeaderPending actions={1} hasBack>
      <Skeleton className="h-lh w-56 max-w-full scale-y-70 font-mono text-spec" />
    </PageHeaderPending>
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-6">
        <Card>
          <PaymentsCardHeaderPending />
          <CardContent>
            <PaymentsDetailRowsPending rows={ORDER_MIRROR_DETAILS} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="border-b">
            <Skeleton className="h-lh w-24 scale-y-70 text-base leading-snug" />
          </CardHeader>
          <CardContent>
            <PaymentsNamePending />
          </CardContent>
        </Card>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <OrderPolarPending />
        <OrderDisputesPending />
      </div>
    </div>
  </div>
)
