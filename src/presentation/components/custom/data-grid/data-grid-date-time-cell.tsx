import type { JSX } from "react"

import { useFormat } from "~/src/hooks/intl/use-format"

export const DataGridDateTimeCell = ({ date }: { readonly date: Date | string }): JSX.Element => {
  const format = useFormat()

  return <span className="text-sm text-muted-foreground">{format.date({ value: date })}</span>
}
