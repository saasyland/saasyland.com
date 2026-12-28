import { type JSX, Suspense } from "react"

import { CatchBoundary } from "@tanstack/react-router"

import { DASHBOARD } from "~/src/modules/_core/constants/dashboard"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { DASHBOARD_CHARTS } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { SignupsChart } from "~/src/presentation/components/custom/admin/dashboard/signups-chart"
import { UnavailablePanel } from "~/src/presentation/components/custom/admin/dashboard/unavailable-panel"
import { RevenueChart } from "~/src/presentation/components/custom/admin/payments/revenue-chart"

const CHARTS: Readonly<
  Record<(typeof DASHBOARD_CHARTS)[number]["key"], (props: { readonly period: TimeSeries["period"] }) => JSX.Element>
> = {
  [DASHBOARD.CHART.REVENUE]: RevenueChart,
  [DASHBOARD.CHART.SIGNUPS]: SignupsChart,
}

export const DashboardCharts = ({ period }: { readonly period: TimeSeries["period"] }): JSX.Element => {
  const can = usePermission()

  return (
    <div className="flex flex-col gap-6 empty:hidden">
      {DASHBOARD_CHARTS.filter(({ permission }) => can(permission)).map(({ key, Pending }) => {
        const Chart = CHARTS[key]

        return (
          <CatchBoundary errorComponent={UnavailablePanel} getResetKey={() => `${key}:${period}`} key={key}>
            <Suspense fallback={<Pending />}>
              <Chart period={period} />
            </Suspense>
          </CatchBoundary>
        )
      })}
    </div>
  )
}
