import { type JSX, Suspense } from "react"

import { CatchBoundary } from "@tanstack/react-router"

import { DASHBOARD } from "~/src/modules/_core/constants/dashboard"

import { useDashboardPeriod } from "~/src/hooks/admin/use-dashboard-period"
import { usePermission } from "~/src/hooks/auth/use-permission"

import { DASHBOARD_CHARTS } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { SignupsChart } from "~/src/presentation/components/custom/admin/dashboard/signups-chart"
import { UnavailablePanel } from "~/src/presentation/components/custom/admin/dashboard/unavailable-panel"
import { RevenueChart } from "~/src/presentation/components/custom/admin/payments/revenue-chart"

const CHARTS: Readonly<Record<(typeof DASHBOARD_CHARTS)[number]["key"], () => JSX.Element>> = {
  [DASHBOARD.CHART.REVENUE]: RevenueChart,
  [DASHBOARD.CHART.SIGNUPS]: SignupsChart,
}

export const DashboardCharts = (): JSX.Element => {
  const can = usePermission()
  const period = useDashboardPeriod()

  return (
    <div className="flex flex-col gap-6 empty:hidden">
      {DASHBOARD_CHARTS.filter(({ permission }) => can(permission)).map(({ key, Pending }) => {
        const Chart = CHARTS[key]

        return (
          <CatchBoundary errorComponent={UnavailablePanel} getResetKey={() => `${key}:${period}`} key={key}>
            <Suspense fallback={<Pending />}>
              <Chart />
            </Suspense>
          </CatchBoundary>
        )
      })}
    </div>
  )
}
