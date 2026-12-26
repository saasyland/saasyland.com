import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { AccountDeletionRecords } from "~/src/presentation/components/custom/settings/account-deletion-records"
import { LicenseDeletionNotice } from "~/src/presentation/components/custom/settings/license-deletion-notice"

interface AccountDeletionNotice {
  readonly key: string
  readonly load: (context: { readonly queryClient: QueryClient }) => Promise<unknown>
  readonly Notice: () => JSX.Element | undefined
}

export const ACCOUNT_DELETION_NOTICES: readonly AccountDeletionNotice[] = [
  { Notice: AccountDeletionRecords, key: "records", load: () => Promise.resolve() },
  {
    Notice: LicenseDeletionNotice,
    key: "license",
    load: ({ queryClient }) => queryClient.query({ ...currentLicenseQuery, staleTime: "static" }),
  },
]

export const AccountDeletionConsequences = (): JSX.Element => {
  const t = useTranslations("auth.security.delete")

  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-pretty text-muted-foreground">
      <li>{t("consequences")}</li>
      {ACCOUNT_DELETION_NOTICES.map(({ key, Notice }) => (
        <Notice key={key} />
      ))}
    </ul>
  )
}
