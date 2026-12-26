import { type JSX, useState } from "react"

import { TextField } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_TYPING_DELAY_MS } from "~/src/integrations/tanstack-table/table.constants"
import { type DataGridFilterColumn, textOf } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { SEARCH_MAX_LENGTH } from "~/src/modules/_core/constants/pagination"

import { useDebouncedCallback } from "~/src/hooks/use-debounced-callback"

import { Input } from "~/src/presentation/components/shadcn/input"

export const DataGridFilterTextFilter = <TData extends DataGridRow>({
  column,
}: {
  readonly column: DataGridFilterColumn<TData>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters.text")
  const [text, setText] = useState(() => textOf(column))
  const applying = useDebouncedCallback({
    callback: (value: string) => {
      column.setFilterValue(value.trim())
    },

    delay: DATA_GRID_TYPING_DELAY_MS,
  })

  return (
    <TextField
      aria-label={columnLabel(column)}
      autoFocus
      onChange={(value) => {
        setText(value)
        applying.schedule(value)
      }}
      value={text}
    >
      <Input maxLength={SEARCH_MAX_LENGTH} placeholder={t("placeholder")} />
    </TextField>
  )
}
