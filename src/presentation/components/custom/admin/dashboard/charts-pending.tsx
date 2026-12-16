import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"

import type { Permission } from "~/src/integrations/better-auth/auth.access"

import type { Period } from "~/src/modules/_core/constants/time-series"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { usePermits } from "~/src/hooks/use-permissions"

import { SignupsChartPending } from "~/src/presentation/components/custom/admin/dashboard/signups-chart-pending"
import { RevenueChartPending } from "~/src/presentation/components/custom/admin/payments/revenue-chart-pending"

interface DashboardChart {
  readonly key: string
  readonly Pending: () => JSX.Element
  readonly permission: Permission
  readonly prefetch: (queryClient: QueryClient, period: Period) => Promise<unknown>
}

export const DASHBOARD_CHARTS = [
  {
    Pending: RevenueChartPending,
    key: "revenue",
    permission: { order: ["read"] },
    prefetch: (queryClient, period) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
  },
  {
    Pending: SignupsChartPending,
    key: "signups",
    permission: { user: ["list"] },
    prefetch: (queryClient, period) => queryClient.query({ ...userSignupsQuery({ period }), staleTime: "static" }),
  },
] as const satisfies readonly DashboardChart[]

export type DashboardChartKey = (typeof DASHBOARD_CHARTS)[number]["key"]

export const DashboardChartsPending = (): JSX.Element => {
  const permits = usePermits()

  return (
    <div className="flex flex-col gap-6 empty:hidden">
      {DASHBOARD_CHARTS.filter(({ permission }) => permits(permission)).map(({ Pending, key }) => (
        <Pending key={key} />
      ))}
    </div>
  )
}
