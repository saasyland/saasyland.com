import type { JSX } from "react"

import { useCanOpen } from "~/src/hooks/use-permissions"

import { ADMIN_DASHBOARD_ACTIONS } from "~/src/data/navigation"

import { DashboardChartsPending } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { DashboardPanelsPending } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { DashboardStatsPending } from "~/src/presentation/components/custom/admin/dashboard/stats"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

export const AdminDashboardPending = (): JSX.Element => {
  const canOpen = useCanOpen()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending actions={ADMIN_DASHBOARD_ACTIONS.filter((action) => canOpen(action.to)).length + 1} />
      <div className="flex flex-col gap-6">
        <DashboardStatsPending />
        <DashboardChartsPending />
      </div>
      <DashboardPanelsPending />
    </div>
  )
}
