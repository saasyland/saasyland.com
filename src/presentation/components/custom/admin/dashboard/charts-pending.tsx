import type { JSX } from "react"

import { DASHBOARD } from "~/src/modules/_core/constants/dashboard"
import type { Dashboard } from "~/src/modules/_core/types/dashboard"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { SignupsChartPending } from "~/src/presentation/components/custom/admin/dashboard/signups-chart-pending"
import { RevenueChartPending } from "~/src/presentation/components/custom/admin/payments/revenue-chart-pending"

export const DASHBOARD_CHARTS = [
  {
    Pending: RevenueChartPending,
    key: DASHBOARD.CHART.REVENUE,
    permission: { order: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
  },
  {
    Pending: SignupsChartPending,
    key: DASHBOARD.CHART.SIGNUPS,
    permission: { user: ["list"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...userSignupsQuery({ period }), staleTime: "static" }),
  },
] as const satisfies readonly Dashboard["panel"][]

export const DashboardChartsPending = (): JSX.Element => {
  const can = usePermission()

  return (
    <div className="flex flex-col gap-6 empty:hidden">
      {DASHBOARD_CHARTS.filter(({ permission }) => can(permission)).map(({ Pending, key }) => (
        <Pending key={key} />
      ))}
    </div>
  )
}
