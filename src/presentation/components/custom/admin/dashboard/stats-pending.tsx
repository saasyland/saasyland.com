import type { JSX } from "react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { useRole } from "~/src/hooks/use-role"

import { DASHBOARD_STATS_CLASS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-styles"
import { StatTilePending } from "~/src/presentation/components/custom/admin/dashboard/stat-tile-pending"
import { DASHBOARD_STATS } from "~/src/presentation/components/custom/admin/dashboard/stats"

export const DashboardStatsPending = (): JSX.Element => {
  const role = useRole()

  return (
    <dl className={DASHBOARD_STATS_CLASS}>
      {DASHBOARD_STATS.filter(({ permission }) => hasPermission({ permission, role })).map(({ label }) => (
        <StatTilePending key={label} />
      ))}
    </dl>
  )
}
