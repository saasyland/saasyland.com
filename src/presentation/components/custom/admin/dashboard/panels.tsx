import { type JSX, Suspense } from "react"

import { CatchBoundary } from "@tanstack/react-router"

import { usePermits } from "~/src/hooks/use-permissions"

import { CourseProgress } from "~/src/presentation/components/custom/admin/courses/course-progress"
import { DASHBOARD_PANELS, type DashboardPanelKey } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { SignupsChart } from "~/src/presentation/components/custom/admin/dashboard/signups-chart"
import { UnavailablePanel } from "~/src/presentation/components/custom/admin/dashboard/unavailable-panel"
import { LicenseCounts } from "~/src/presentation/components/custom/admin/license/license-counts"
import { UnlicensedOrders } from "~/src/presentation/components/custom/admin/license/unlicensed-orders"
import { RevenueChart } from "~/src/presentation/components/custom/admin/payments/revenue-chart"

const PANELS: Readonly<Record<DashboardPanelKey, () => JSX.Element>> = {
  licenses: LicenseCounts,
  progress: CourseProgress,
  revenue: RevenueChart,
  signups: SignupsChart,
  unlicensedOrders: UnlicensedOrders,
}

export const DashboardPanels = (): JSX.Element => {
  const permits = usePermits()

  return (
    <>
      {DASHBOARD_PANELS.filter(({ permission }) => permits(permission)).map(({ key, Pending }) => {
        const Panel = PANELS[key]

        return (
          <CatchBoundary errorComponent={UnavailablePanel} getResetKey={() => key} key={key}>
            <Suspense fallback={<Pending />}>
              <Panel />
            </Suspense>
          </CatchBoundary>
        )
      })}
    </>
  )
}
