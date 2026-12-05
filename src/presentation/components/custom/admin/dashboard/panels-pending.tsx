import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"

import type { Permission } from "~/src/integrations/better-auth/auth.access"

import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { usePermits } from "~/src/hooks/use-permissions"

import { CourseProgressPending } from "~/src/presentation/components/custom/admin/courses/course-progress-pending"
import { SignupsChartPending } from "~/src/presentation/components/custom/admin/dashboard/signups-chart-pending"
import { LicenseCountsPending } from "~/src/presentation/components/custom/admin/license/license-counts-pending"
import { UnlicensedOrdersPending } from "~/src/presentation/components/custom/admin/license/unlicensed-orders-pending"
import { RevenueChartPending } from "~/src/presentation/components/custom/admin/payments/revenue-chart-pending"

interface DashboardPanel {
  readonly key: string
  readonly Pending: () => JSX.Element
  readonly permission: Permission
  readonly prefetch: (queryClient: QueryClient) => Promise<unknown>
}

export const DASHBOARD_USERS_PERMISSION: Permission = { user: ["list"] }

export const DASHBOARD_PANELS = [
  {
    Pending: UnlicensedOrdersPending,
    key: "unlicensedOrders",
    permission: { order: ["read"] },
    prefetch: (queryClient) => queryClient.query({ ...unlicensedOrdersQuery, staleTime: "static" }),
  },
  {
    Pending: LicenseCountsPending,
    key: "licenses",
    permission: { order: ["read"] },
    prefetch: (queryClient) => queryClient.query({ ...licenseCountsQuery, staleTime: "static" }),
  },
  {
    Pending: RevenueChartPending,
    key: "revenue",
    permission: { order: ["read"] },
    prefetch: (queryClient) => queryClient.query({ ...revenueQuery(), staleTime: "static" }),
  },
  {
    Pending: SignupsChartPending,
    key: "signups",
    permission: { user: ["list"] },
    prefetch: (queryClient) => queryClient.query({ ...userSignupsQuery(), staleTime: "static" }),
  },
  {
    Pending: CourseProgressPending,
    key: "progress",
    permission: { course: ["read"] },
    prefetch: (queryClient) => queryClient.query({ ...courseProgressQuery, staleTime: "static" }),
  },
] as const satisfies readonly DashboardPanel[]

export type DashboardPanelKey = (typeof DASHBOARD_PANELS)[number]["key"]

export const DashboardPanelsPending = (): JSX.Element => {
  const permits = usePermits()

  return (
    <>
      {DASHBOARD_PANELS.filter(({ permission }) => permits(permission)).map(({ Pending, key }) => (
        <Pending key={key} />
      ))}
    </>
  )
}
