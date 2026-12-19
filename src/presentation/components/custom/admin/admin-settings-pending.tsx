import type { JSX } from "react"

import { BUSINESS_PROFILE_PERMISSION } from "~/src/modules/business-profile/business-profile.constants"

import { usePermits } from "~/src/hooks/use-permissions"

import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"
import { SettingsSectionsPending } from "~/src/presentation/components/custom/settings/settings-pending"

export const AdminSettingsPending = (): JSX.Element => {
  const permits = usePermits()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending />
      <SettingsSectionsPending hasBusiness={permits(BUSINESS_PROFILE_PERMISSION)} />
    </div>
  )
}
