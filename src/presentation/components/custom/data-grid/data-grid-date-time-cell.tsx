import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

export const DataGridDateTimeCell = ({ date }: { readonly date: Date }): JSX.Element => {
  const t = useTranslations("dates")

  return <span className="text-sm text-muted-foreground">{t("dateTime", { value: date })}</span>
}
