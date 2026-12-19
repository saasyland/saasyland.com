import type { JSX } from "react"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

import type { NavigationEntry } from "~/src/data/navigation.constants"

import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

export const USER_TABS = [
  { label: "navigation.auth.userTabs.allUsers", to: ROUTES.ADMIN.USERS.ALL },
  { label: "navigation.payments.userTabs.customers", to: ROUTES.ADMIN.USERS.CUSTOMERS },
  { label: "navigation.team.userTabs.invitations", to: ROUTES.ADMIN.USERS.INVITATIONS },
  { label: "navigation.auth.userTabs.auditLog", to: ROUTES.ADMIN.USERS.AUDIT_LOG },
] as const satisfies readonly NavigationEntry[]

export const AdminUsersPending = (): JSX.Element => {
  const Page = usePendingRoute("/admin/users")?.options.pendingComponent

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <PageHeaderPending tabs={USER_TABS.length} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8">{Page && <Page />}</div>
    </div>
  )
}
