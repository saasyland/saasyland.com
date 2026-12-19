import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

export const DataGridActionsHeader = (): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.actions")

  return <span className="sr-only">{t("header")}</span>
}
