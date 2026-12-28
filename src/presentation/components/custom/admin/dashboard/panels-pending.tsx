import type { JSX } from "react"

import { DASHBOARD } from "~/src/modules/_core/constants/dashboard"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { Dashboard } from "~/src/modules/_core/types/dashboard"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { CourseProgressPending } from "~/src/presentation/components/custom/admin/courses/course-progress-pending"
import { NewestUsersPending } from "~/src/presentation/components/custom/admin/dashboard/newest-users-pending"
import { RecentActivityPending } from "~/src/presentation/components/custom/admin/dashboard/recent-activity-pending"
import { LicenseCountsPending } from "~/src/presentation/components/custom/admin/license/license-counts-pending"
import { UnlicensedOrdersPending } from "~/src/presentation/components/custom/admin/license/unlicensed-orders-pending"

import { DASHBOARD_PANELS_CLASS } from "~/src/presentation/styles/classes/dashboard"

export const DASHBOARD_PANELS = [
  {
    Pending: RecentActivityPending,
    key: DASHBOARD.PANEL.ACTIVITY,
    permission: { auditLog: ["read"] },

    prefetch: ({ queryClient }) =>
      queryClient.query({ ...getAuditLogPageQuery({ pageSize: PAGINATION.PAGE_SIZE.PREVIEW }), staleTime: "static" }),
  },
  {
    Pending: NewestUsersPending,
    key: DASHBOARD.PANEL.USERS,
    permission: { user: ["list"] },

    prefetch: ({ queryClient }) =>
      queryClient.query({ ...getUsersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.PREVIEW }), staleTime: "static" }),
  },
  {
    Pending: UnlicensedOrdersPending,
    key: DASHBOARD.PANEL.UNLICENSED_ORDERS,
    permission: { order: ["read"] },
    prefetch: ({ queryClient }) => queryClient.query({ ...unlicensedOrdersQuery, staleTime: "static" }),
  },
  {
    Pending: LicenseCountsPending,
    key: DASHBOARD.PANEL.LICENSES,
    permission: { analytics: ["read"] },
    prefetch: ({ queryClient }) => queryClient.query({ ...licenseCountsQuery, staleTime: "static" }),
  },
  {
    Pending: CourseProgressPending,
    key: DASHBOARD.PANEL.PROGRESS,
    permission: { course: ["read"] },
    prefetch: ({ queryClient }) => queryClient.query({ ...courseProgressQuery, staleTime: "static" }),
  },
] as const satisfies readonly Dashboard["panel"][]

export const DashboardPanelsPending = (): JSX.Element => {
  const can = usePermission()

  return (
    <div className={DASHBOARD_PANELS_CLASS}>
      {DASHBOARD_PANELS.filter(({ permission }) => can(permission)).map(({ Pending, key }) => (
        <Pending key={key} />
      ))}
    </div>
  )
}
