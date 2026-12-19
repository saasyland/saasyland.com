import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

export const CustomerNoAccount = (): JSX.Element => {
  const t = useTranslations("pages.admin.customers.table")

  return <span className="text-sm text-muted-foreground">{t("noAccount")}</span>
}
