import { type JSX, Suspense } from "react"

import { CatchBoundary } from "@tanstack/react-router"

import { useDashboardPeriod } from "~/src/hooks/admin/use-dashboard-period"
import { usePermission } from "~/src/hooks/auth/use-permission"

import { DASHBOARD_STATS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-stats"
import { StatFiguresPending } from "~/src/presentation/components/custom/admin/dashboard/stat-figures-pending"
import { StatTile } from "~/src/presentation/components/custom/admin/dashboard/stat-tile"
import { StatUnavailable } from "~/src/presentation/components/custom/admin/dashboard/stat-unavailable"

import { DASHBOARD_STATS_CLASS } from "~/src/presentation/styles/classes/dashboard"

export const DashboardStats = (): JSX.Element => {
  const can = usePermission()
  const period = useDashboardPeriod()

  return (
    <dl className={DASHBOARD_STATS_CLASS}>
      {DASHBOARD_STATS.filter(({ permission }) => can(permission)).map((stat) => (
        <StatTile icon={<stat.icon className="size-4" strokeWidth={1.75} />} key={stat.label} label={stat.label} to={stat.to}>
          <CatchBoundary errorComponent={StatUnavailable} getResetKey={() => `${stat.label}:${period}`}>
            <Suspense fallback={<StatFiguresPending />}>
              <stat.Value />
            </Suspense>
          </CatchBoundary>
        </StatTile>
      ))}
    </dl>
  )
}
