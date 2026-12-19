import type { JSX } from "react"

import { DATA_GRID_FILTER, type DataGridFilter } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridFilterColumn } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { DataGridFilterDateRangeFilter } from "~/src/presentation/components/custom/data-grid/data-grid-filter-date-range-filter"
import { DataGridFilterNumberRangeFilter } from "~/src/presentation/components/custom/data-grid/data-grid-filter-number-range-filter"
import { DataGridFilterOptionsFilterControl } from "~/src/presentation/components/custom/data-grid/data-grid-filter-options-filter-control"
import { DataGridFilterTextFilter } from "~/src/presentation/components/custom/data-grid/data-grid-filter-text-filter"

export const DataGridFilterControl = <TData extends DataGridRow>({
  column,
  filter,
  label,
}: {
  readonly column: DataGridFilterColumn<TData>
  readonly filter: DataGridFilter
  readonly label: string
}): JSX.Element => {
  if (filter.kind === DATA_GRID_FILTER.TEXT) {
    return <DataGridFilterTextFilter column={column} label={label} />
  }

  if (filter.kind === DATA_GRID_FILTER.NUMBER_RANGE) {
    return <DataGridFilterNumberRangeFilter column={column} />
  }

  if (filter.kind === DATA_GRID_FILTER.DATE_RANGE) {
    return <DataGridFilterDateRangeFilter column={column} label={label} />
  }

  return <DataGridFilterOptionsFilterControl column={column} filter={filter} label={label} />
}
