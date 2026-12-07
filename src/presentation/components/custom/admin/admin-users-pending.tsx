import type { JSX } from "react"

import { usePagePending } from "~/src/hooks/use-page-pending"

import type { NavigationEntry } from "~/src/data/navigation.constants"

import { AdminPageHeaderPending } from "~/src/presentation/components/custom/admin/admin-page-header"

import { ROUTES } from "~/src/routes"

export const USER_TABS: readonly NavigationEntry[] = [
  { label: "navigation.auth.userTabs.allUsers", to: ROUTES.ADMIN.USERS.ALL },
  { label: "navigation.payments.userTabs.customers", to: ROUTES.ADMIN.USERS.CUSTOMERS },
  { label: "navigation.team.userTabs.invitations", to: ROUTES.ADMIN.USERS.INVITATIONS },
  { label: "navigation.auth.userTabs.auditLog", to: ROUTES.ADMIN.USERS.AUDIT_LOG },
]

export const AdminUsersPending = (): JSX.Element => {
  const Page = usePagePending("/admin/users")

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <AdminPageHeaderPending tabs={USER_TABS.length} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8">{Page && <Page />}</div>
    </div>
  )
}
