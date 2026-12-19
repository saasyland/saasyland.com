import { type JSX, useState } from "react"

import type { DataGridOptions, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGrid } from "~/src/hooks/use-data-grid"

import { DataGridEmpty } from "~/src/presentation/components/custom/data-grid/data-grid-empty"
import { DataGridPagination } from "~/src/presentation/components/custom/data-grid/data-grid-pagination"
import { DataGridSelection } from "~/src/presentation/components/custom/data-grid/data-grid-selection"
import { DataGridTable } from "~/src/presentation/components/custom/data-grid/data-grid-table"
import { DataGridToolbar } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar"

export interface DataGridProps<TData extends DataGridRow> extends DataGridOptions<TData> {
  readonly empty?: string
  readonly emptyDescription?: string
  readonly isCompact?: boolean
}

export const DataGrid = <TData extends DataGridRow>(props: DataGridProps<TData>): JSX.Element => {
  const { empty, emptyDescription, isCompact = false } = props
  const [announcement, setAnnouncement] = useState("")
  const [width, setWidth] = useState(0)
  const { grid, table } = useDataGrid({ announce: setAnnouncement, options: props, width })
  const { clear, state } = grid
  const isFiltered = state.globalFilter.length > 0 || state.columnFilters.length > 0

  return (
    <table.AppTable>
      <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card" data-slot="data-grid">
        {!isCompact && <DataGridToolbar />}
        <DataGridSelection />
        <DataGridTable onWidth={setWidth}>
          <DataGridEmpty description={emptyDescription} empty={empty} isFiltered={isFiltered} onClear={clear} />
        </DataGridTable>
        {(!isCompact || table.getPageCount() > 1) && <DataGridPagination />}
        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>
      </div>
    </table.AppTable>
  )
}
