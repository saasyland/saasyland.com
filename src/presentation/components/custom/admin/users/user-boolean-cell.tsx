import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

export const UserBooleanCell = ({ value }: { readonly value: boolean }): JSX.Element => {
  const t = useTranslations("pages.admin.users.table.booleans")

  return <span className="text-sm text-muted-foreground">{value ? t("yes") : t("no")}</span>
}
