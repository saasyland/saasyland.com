import type { JSX } from "react"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { DASHBOARD_STATS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-stats"
import { StatTilePending } from "~/src/presentation/components/custom/admin/dashboard/stat-tile-pending"

import { DASHBOARD_STATS_CLASS } from "~/src/presentation/styles/classes/dashboard"

export const DashboardStatsPending = (): JSX.Element => {
  const can = usePermission()

  return (
    <dl className={DASHBOARD_STATS_CLASS}>
      {DASHBOARD_STATS.filter(({ permission }) => can(permission)).map(({ label }) => (
        <StatTilePending key={label} />
      ))}
    </dl>
  )
}
