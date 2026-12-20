import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"

import type { Period } from "~/src/modules/_core/constants/time-series"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { useRole } from "~/src/hooks/use-role"

import { SignupsChartPending } from "~/src/presentation/components/custom/admin/dashboard/signups-chart-pending"
import { RevenueChartPending } from "~/src/presentation/components/custom/admin/payments/revenue-chart-pending"

interface DashboardChart {
  readonly key: string
  readonly Pending: () => JSX.Element
  readonly permission: Permission
  readonly prefetch: (input: { readonly period: Period; readonly queryClient: QueryClient }) => Promise<unknown>
}

export const DASHBOARD_CHARTS = [
  {
    Pending: RevenueChartPending,
    key: "revenue",
    permission: { order: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
  },
  {
    Pending: SignupsChartPending,
    key: "signups",
    permission: { user: ["list"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...userSignupsQuery({ period }), staleTime: "static" }),
  },
] as const satisfies readonly DashboardChart[]

export type DashboardChartKey = (typeof DASHBOARD_CHARTS)[number]["key"]

export const DashboardChartsPending = (): JSX.Element => {
  const role = useRole()

  return (
    <div className="flex flex-col gap-6 empty:hidden">
      {DASHBOARD_CHARTS.filter(({ permission }) => hasPermission({ permission, role })).map(({ Pending, key }) => (
        <Pending key={key} />
      ))}
    </div>
  )
}
