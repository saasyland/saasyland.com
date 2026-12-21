import { type JSX, Suspense } from "react"

import { CatchBoundary } from "@tanstack/react-router"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { useRole } from "~/src/hooks/use-role"

import { CourseProgress } from "~/src/presentation/components/custom/admin/courses/course-progress"
import { DASHBOARD_PANELS_CLASS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-styles"
import { NewestUsers } from "~/src/presentation/components/custom/admin/dashboard/newest-users"
import { DASHBOARD_PANELS, type DashboardPanelKey } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { RecentActivity } from "~/src/presentation/components/custom/admin/dashboard/recent-activity"
import { UnavailablePanel } from "~/src/presentation/components/custom/admin/dashboard/unavailable-panel"
import { LicenseCounts } from "~/src/presentation/components/custom/admin/license/license-counts"
import { UnlicensedOrders } from "~/src/presentation/components/custom/admin/license/unlicensed-orders"

const PANELS: Readonly<Record<DashboardPanelKey, () => JSX.Element>> = {
  activity: RecentActivity,
  licenses: LicenseCounts,
  progress: CourseProgress,
  unlicensedOrders: UnlicensedOrders,
  users: NewestUsers,
}

export const DashboardPanels = (): JSX.Element => {
  const role = useRole()

  return (
    <div className={DASHBOARD_PANELS_CLASS}>
      {DASHBOARD_PANELS.filter(({ permission }) => hasPermission({ permission, role })).map(({ key, Pending }) => {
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
