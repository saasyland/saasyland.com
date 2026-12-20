import { type JSX, Suspense } from "react"

import { CatchBoundary } from "@tanstack/react-router"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import type { Period } from "~/src/modules/_core/constants/time-series"

import { useRole } from "~/src/hooks/use-role"

import { DASHBOARD_CHARTS, type DashboardChartKey } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { SignupsChart } from "~/src/presentation/components/custom/admin/dashboard/signups-chart"
import { UnavailablePanel } from "~/src/presentation/components/custom/admin/dashboard/unavailable-panel"
import { RevenueChart } from "~/src/presentation/components/custom/admin/payments/revenue-chart"

const CHARTS: Readonly<Record<DashboardChartKey, (props: { readonly period: Period }) => JSX.Element>> = {
  revenue: RevenueChart,
  signups: SignupsChart,
}

export const DashboardCharts = ({ period }: { readonly period: Period }): JSX.Element => {
  const role = useRole()

  return (
    <div className="flex flex-col gap-6 empty:hidden">
      {DASHBOARD_CHARTS.filter(({ permission }) => hasPermission({ permission, role })).map(({ key, Pending }) => {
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
