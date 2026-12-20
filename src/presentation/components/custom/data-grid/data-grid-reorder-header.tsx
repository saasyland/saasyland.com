import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

export const DataGridReorderHeader = (): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.rows")

  return <span className="sr-only">{t("header")}</span>
}
