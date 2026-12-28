import { type JSX, Suspense } from "react"

import { CatchBoundary } from "@tanstack/react-router"

import { DASHBOARD } from "~/src/modules/_core/constants/dashboard"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { CourseProgress } from "~/src/presentation/components/custom/admin/courses/course-progress"
import { NewestUsers } from "~/src/presentation/components/custom/admin/dashboard/newest-users"
import { DASHBOARD_PANELS } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { RecentActivity } from "~/src/presentation/components/custom/admin/dashboard/recent-activity"
import { UnavailablePanel } from "~/src/presentation/components/custom/admin/dashboard/unavailable-panel"
import { LicenseCounts } from "~/src/presentation/components/custom/admin/license/license-counts"
import { UnlicensedOrders } from "~/src/presentation/components/custom/admin/license/unlicensed-orders"

import { DASHBOARD_PANELS_CLASS } from "~/src/presentation/styles/classes/dashboard"

const PANELS: Readonly<Record<(typeof DASHBOARD_PANELS)[number]["key"], () => JSX.Element>> = {
  [DASHBOARD.PANEL.ACTIVITY]: RecentActivity,
  [DASHBOARD.PANEL.LICENSES]: LicenseCounts,
  [DASHBOARD.PANEL.PROGRESS]: CourseProgress,
  [DASHBOARD.PANEL.UNLICENSED_ORDERS]: UnlicensedOrders,
  [DASHBOARD.PANEL.USERS]: NewestUsers,
}

export const DashboardPanels = (): JSX.Element => {
  const can = usePermission()

  return (
    <div className={DASHBOARD_PANELS_CLASS}>
      {DASHBOARD_PANELS.filter(({ permission }) => can(permission)).map(({ key, Pending }) => {
        const Panel = PANELS[key]

        return (
          <CatchBoundary errorComponent={UnavailablePanel} getResetKey={() => key} key={key}>
            <Suspense fallback={<Pending />}>
              <Panel />
            </Suspense>
          </CatchBoundary>
        )
      })}
    </div>
  )
}
