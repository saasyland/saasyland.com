import type { JSX } from "react"

import { USER_TABS } from "~/src/data/navigation"

import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"
import { PagePending } from "~/src/presentation/components/custom/page/page-pending"

export const AdminUsersPending = (): JSX.Element => (
  <div className="flex min-h-0 w-full flex-1 flex-col">
    <PageHeaderPending tabs={USER_TABS.length} />
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8">
      <PagePending layout="/admin/users" />
    </div>
  </div>
)
