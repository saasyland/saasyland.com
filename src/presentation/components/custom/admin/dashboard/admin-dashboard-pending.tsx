import type { JSX } from "react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { useRole } from "~/src/hooks/use-role"

import { ADMIN_DASHBOARD_ACTIONS } from "~/src/data/navigation"

import { DashboardChartsPending } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { DashboardPanelsPending } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { DashboardStatsPending } from "~/src/presentation/components/custom/admin/dashboard/stats-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminDashboardPending = (): JSX.Element => {
  const role = useRole()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending actions={ADMIN_DASHBOARD_ACTIONS.filter(({ permission }) => hasPermission({ permission, role })).length + 1} />
      <div className="flex flex-col gap-6">
        <DashboardStatsPending />
        <DashboardChartsPending />
      </div>
      <DashboardPanelsPending />
    </div>
  )
}
