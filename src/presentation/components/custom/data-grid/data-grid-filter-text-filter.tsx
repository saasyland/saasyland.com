import type { JSX } from "react"

import { TextField } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { textOf } from "~/src/integrations/tanstack-table/table.filters"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { useDebouncedCallback } from "~/src/hooks/browser/use-debounced-callback"

import { Input } from "~/src/presentation/components/shadcn/input"

export const DataGridFilterTextFilter = <TData extends Table["row"]>({
  column,
}: {
  readonly column: Table<TData>["column"]
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters.text")
  const { schedule } = useDebouncedCallback({
    delay: TABLE.TYPING_DELAY_MS,

    onSettled: (value: string) => {
      column.setFilterValue(value.trim())
    },
  })

  return (
    <TextField aria-label={columnLabel(column)} autoFocus defaultValue={textOf(column)} onChange={schedule}>
      <Input maxLength={PAGINATION.SEARCH_MAX_LENGTH} placeholder={t("placeholder")} />
    </TextField>
  )
}
