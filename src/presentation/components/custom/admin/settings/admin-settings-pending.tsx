import type { JSX } from "react"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"
import { SettingsSectionsPending } from "~/src/presentation/components/custom/settings/settings-pending"

export const AdminSettingsPending = (): JSX.Element => {
  const can = usePermission()
  const canManageBusiness = can({ settings: ["manage"] })

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending />
      <SettingsSectionsPending hasBusiness={canManageBusiness} />
    </div>
  )
}
