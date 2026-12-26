import type { JSX } from "react"

import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"
import { SettingsSectionsPending } from "~/src/presentation/components/custom/settings/settings-pending"

export const AppSettingsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
    <PageHeaderPending />
    <SettingsSectionsPending hasBusiness={false} />
  </div>
)
