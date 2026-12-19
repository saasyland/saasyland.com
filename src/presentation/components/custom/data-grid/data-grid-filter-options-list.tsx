import type { JSX } from "react"

import type { Selection } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { FOCUS_STRATEGY } from "~/src/integrations/react-aria/react-aria.constants"
import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_FILTER } from "~/src/integrations/tanstack-table/table.features"
import { type DataGridFilterColumn, type DataGridOptionsFilter, valuesOf } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { DATA_GRID_OPTION_SEARCH_MIN } from "~/src/presentation/theme/data-grid"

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
      onSelectionChange={(keys: Selection) => {
        const values = keys === "all" ? filter.options.map(({ value }) => value) : [...keys].map(String)
        if (isMultiple) {
          column.setFilterValue(values)

          return
        }

        column.setFilterValue(values[0])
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
