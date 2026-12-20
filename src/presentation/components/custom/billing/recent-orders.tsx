import { type JSX, Suspense } from "react"

import { RecentOrdersCard } from "~/src/presentation/components/custom/billing/recent-orders-card"
import { RecentOrdersPending } from "~/src/presentation/components/custom/billing/recent-orders-pending"

export const RecentOrders = (): JSX.Element => (
  <Suspense fallback={<RecentOrdersPending />}>
    <RecentOrdersCard />
  </Suspense>
)
