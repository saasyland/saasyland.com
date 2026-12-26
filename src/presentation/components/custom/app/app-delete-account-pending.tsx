import type { JSX } from "react"

import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"
import { DeleteAccountCardPending } from "~/src/presentation/components/custom/settings/delete-account-card-pending"

export const AppDeleteAccountPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
    <PageHeaderPending />
    <div className="max-w-2xl">
      <DeleteAccountCardPending />
    </div>
  </div>
)
