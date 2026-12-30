import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { ACCOUNT_DELETION_NOTICES } from "~/src/presentation/components/custom/settings/account-deletion-notices"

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
