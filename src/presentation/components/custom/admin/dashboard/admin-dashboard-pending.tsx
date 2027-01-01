import type { JSX } from "react"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"

import { useCanOpen } from "~/src/hooks/auth/use-can-open"

import { DashboardChartsPending } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { DashboardPanelsPending } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { DashboardStatsPending } from "~/src/presentation/components/custom/admin/dashboard/stats-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminDashboardPending = (): JSX.Element => {
  const canOpen = useCanOpen()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending actions={ADMIN_NAVIGATION.DASHBOARD_ACTIONS.filter(({ to }) => canOpen(to)).length + 1} />
      <div className="flex flex-col gap-6">
        <DashboardStatsPending />
        <DashboardChartsPending />
      </div>
      <DashboardPanelsPending />
    </div>
  )
}
