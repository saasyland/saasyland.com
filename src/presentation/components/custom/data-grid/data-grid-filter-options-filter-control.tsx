import type { JSX } from "react"

import { Autocomplete, useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import type { DataGridFilterColumn, DataGridOptionsFilter } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { DATA_GRID_OPTION_SEARCH_MIN } from "~/src/presentation/theme/data-grid"

import { SelectInput } from "~/src/presentation/components/shadcn/select"

import { DataGridFilterOptionsList } from "~/src/presentation/components/custom/data-grid/data-grid-filter-options-list"

export const DataGridFilterOptionsFilterControl = <TData extends DataGridRow>({
  column,
  filter,
  label,
}: {
  readonly column: DataGridFilterColumn<TData>
  readonly filter: DataGridOptionsFilter
  readonly label: string
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters.options")
  const { contains } = useFilter({ sensitivity: "base" })

  if (filter.options.length < DATA_GRID_OPTION_SEARCH_MIN) {
    return <DataGridFilterOptionsList column={column} filter={filter} label={label} />
  }

  return (
    <Autocomplete filter={contains}>
      <SelectInput aria-label={t("search")} autoFocus className="p-0 pb-1" />
      <DataGridFilterOptionsList column={column} filter={filter} label={label} />
    </Autocomplete>
  )
}
