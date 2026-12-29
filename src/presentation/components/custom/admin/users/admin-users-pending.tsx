import type { JSX } from "react"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"

import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"
import { PagePending } from "~/src/presentation/components/custom/page/page-pending"

import { ROUTES } from "~/src/routes"

export const AdminUsersPending = (): JSX.Element => (
  <div className="flex min-h-0 w-full flex-1 flex-col">
    <PageHeaderPending tabs={ADMIN_NAVIGATION.USER_TABS.length} />
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8">
      <PagePending layout={ROUTES.ADMIN.USERS.INDEX} />
    </div>
  </div>
)
