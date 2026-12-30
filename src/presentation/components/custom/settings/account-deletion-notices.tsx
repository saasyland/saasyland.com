import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"

import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { USER } from "~/src/modules/user/user.constants"

import { AccountDeletionRecords } from "~/src/presentation/components/custom/settings/account-deletion-records"
import { LicenseDeletionNotice } from "~/src/presentation/components/custom/settings/license-deletion-notice"

export const ACCOUNT_DELETION_NOTICES: readonly {
  readonly key: (typeof USER.ACCOUNT_DELETION_NOTICE)[keyof typeof USER.ACCOUNT_DELETION_NOTICE]
  readonly load: (context: { readonly queryClient: QueryClient }) => Promise<void>
  readonly Notice: () => JSX.Element | undefined
}[] = [
  { Notice: AccountDeletionRecords, key: USER.ACCOUNT_DELETION_NOTICE.RECORDS, load: () => Promise.resolve() },
  {
    Notice: LicenseDeletionNotice,
    key: USER.ACCOUNT_DELETION_NOTICE.LICENSE,

    load: async ({ queryClient }) => {
      await queryClient.query({ ...currentLicenseQuery, staleTime: "static" })
    },
  },
]
