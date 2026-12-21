import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"

import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

import { useRole } from "~/src/hooks/use-role"

import { CourseProgressPending } from "~/src/presentation/components/custom/admin/courses/course-progress-pending"
import { DASHBOARD_PANELS_CLASS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-styles"
import { NewestUsersPending } from "~/src/presentation/components/custom/admin/dashboard/newest-users-pending"
import { RecentActivityPending } from "~/src/presentation/components/custom/admin/dashboard/recent-activity-pending"
import { LicenseCountsPending } from "~/src/presentation/components/custom/admin/license/license-counts-pending"
import { UnlicensedOrdersPending } from "~/src/presentation/components/custom/admin/license/unlicensed-orders-pending"

interface DashboardPanel {
  readonly key: string
  readonly Pending: () => JSX.Element
  readonly permission: Permission
  readonly prefetch: (input: { readonly queryClient: QueryClient }) => Promise<unknown>
}

export const DASHBOARD_PANELS = [
  {
    Pending: RecentActivityPending,
    key: "activity",
    permission: { auditLog: ["read"] },
    prefetch: ({ queryClient }) => queryClient.query({ ...getAuditLogPageQuery({ pageSize: PREVIEW_PAGE_SIZE }), staleTime: "static" }),
  },
  {
    Pending: NewestUsersPending,
    key: "users",
    permission: { user: ["list"] },
    prefetch: ({ queryClient }) => queryClient.query({ ...getUsersPageQuery({ pageSize: PREVIEW_PAGE_SIZE }), staleTime: "static" }),
  },
  {
    Pending: UnlicensedOrdersPending,
    key: "unlicensedOrders",
    permission: { order: ["read"] },
    prefetch: ({ queryClient }) => queryClient.query({ ...unlicensedOrdersQuery, staleTime: "static" }),
  },
  {
    Pending: LicenseCountsPending,
    key: "licenses",
    permission: { analytics: ["read"] },
    prefetch: ({ queryClient }) => queryClient.query({ ...licenseCountsQuery, staleTime: "static" }),
  },
  {
    Pending: CourseProgressPending,
    key: "progress",
    permission: { course: ["read"] },
    prefetch: ({ queryClient }) => queryClient.query({ ...courseProgressQuery, staleTime: "static" }),
  },
] as const satisfies readonly DashboardPanel[]

export type DashboardPanelKey = (typeof DASHBOARD_PANELS)[number]["key"]

export const DashboardPanelsPending = (): JSX.Element => {
  const role = useRole()

  return (
    <div className={DASHBOARD_PANELS_CLASS}>
      {DASHBOARD_PANELS.filter(({ permission }) => hasPermission({ permission, role })).map(({ Pending, key }) => (
        <Pending key={key} />
      ))}
    </div>
  )
}
