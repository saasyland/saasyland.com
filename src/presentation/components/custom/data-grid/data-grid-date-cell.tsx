import type { JSX, ReactNode } from "react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

type DataGridDateCellProps =
  | { readonly date: Date; readonly fallback?: never }
  | { readonly date: Date | null; readonly fallback: ReactNode }

export const DataGridDateCell = ({ date, fallback }: DataGridDateCellProps): JSX.Element => {
  const format = useFormat()

  if (date) {
    return (
      <time className="text-sm text-muted-foreground" dateTime={date.toISOString()} title={format.date({ value: date })}>
        {format.date({ format: I18N.FORMATS.dateTime.date, value: date })}
      </time>
    )
  }

  return <span className="text-sm text-muted-foreground">{fallback}</span>
}
