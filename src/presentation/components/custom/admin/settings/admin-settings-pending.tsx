import type { JSX } from "react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { useRole } from "~/src/hooks/use-role"

import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"
import { SettingsSectionsPending } from "~/src/presentation/components/custom/settings/settings-pending"

export const AdminSettingsPending = (): JSX.Element => {
  const role = useRole()
  const canManageBusiness = hasPermission({ permission: { settings: ["manage"] }, role })

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending />
      <SettingsSectionsPending hasBusiness={canManageBusiness} />
    </div>
  )
}
