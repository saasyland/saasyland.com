import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { FOCUS_STRATEGY } from "~/src/integrations/react-aria/react-aria.constants"
import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_FILTER } from "~/src/integrations/tanstack-table/table.constants"
import { type DataGridFilterColumn, type DataGridOptionsFilter, valuesOf } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { DATA_GRID_OPTION_SEARCH_MIN } from "~/src/modules/_core/constants/data-grid"

import { SelectItem, SelectList } from "~/src/presentation/components/shadcn/select"

export const DataGridFilterOptionsList = <TData extends DataGridRow>({
  column,
  filter,
}: {
  readonly column: DataGridFilterColumn<TData>
  readonly filter: DataGridOptionsFilter
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters.options")
  const isMultiple = filter.kind === DATA_GRID_FILTER.MULTI_SELECT

  return (
    <SelectList
      aria-label={columnLabel(column)}
      autoFocus={filter.options.length < DATA_GRID_OPTION_SEARCH_MIN && FOCUS_STRATEGY.FIRST}
      className="max-h-64"
      escapeKeyBehavior="none"
      onSelectionChange={(keys) => {
        const values = keys === "all" ? filter.options.map(({ value }) => value) : [...keys].map(String)
        const [chosenValue] = values

        column.setFilterValue(isMultiple ? values : chosenValue)
      }}
      renderEmptyState={() => <p className="px-1.5 py-2 text-sm text-muted-foreground">{t("none")}</p>}
      selectedKeys={valuesOf(column)}
      selectionMode={isMultiple ? "multiple" : "single"}
    >
      {filter.options.map((option) => (
        <SelectItem id={option.value} key={option.value} textValue={option.label}>
          {option.label}
        </SelectItem>
      ))}
    </SelectList>
  )
}
