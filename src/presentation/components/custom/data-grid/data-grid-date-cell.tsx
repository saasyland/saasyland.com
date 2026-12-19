import type { JSX, ReactNode } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

type DataGridDateCellProps =
  | { readonly date: Date; readonly fallback?: never }
  | { readonly date: Date | null; readonly fallback: ReactNode }

export const DataGridDateCell = ({ date, fallback }: DataGridDateCellProps): JSX.Element => {
  const t = useTranslations("auth.dates")
  const format = useFormatter()

  if (date === null) {
    return <span className="text-sm text-muted-foreground">{fallback}</span>
  }

  return (
    <time className="text-sm text-muted-foreground" dateTime={date.toISOString()} title={t("dateTime", { value: date })}>
      {format.dateTime(date, "date")}
    </time>
  )
}
