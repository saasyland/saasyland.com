import type { JSX } from "react"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

import { USER_TABS } from "~/src/data/navigation"

import { PageHeaderPending } from "~/src/presentation/components/custom/page-header-pending"

export const AdminUsersPending = (): JSX.Element => {
  const Page = usePendingRoute("/admin/users")?.options.pendingComponent

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <PageHeaderPending tabs={USER_TABS.length} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8">{Page && <Page />}</div>
    </div>
  )
}
