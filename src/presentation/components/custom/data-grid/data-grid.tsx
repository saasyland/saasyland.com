import { type JSX, type ReactNode, useState } from "react"

import type { DataGridOptions, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGrid } from "~/src/hooks/use-data-grid"

import { DataGridPagination } from "~/src/presentation/components/custom/data-grid/data-grid-pagination"
import { DataGridSelection } from "~/src/presentation/components/custom/data-grid/data-grid-selection"
import { DataGridTable } from "~/src/presentation/components/custom/data-grid/data-grid-table"
import { DataGridToolbar } from "~/src/presentation/components/custom/data-grid/data-grid-toolbar"

export interface DataGridProps<TData extends DataGridRow> extends DataGridOptions<TData> {
  readonly bulkActions?: (rows: readonly TData[]) => ReactNode
  readonly empty?: string
  readonly emptyDescription?: string
  readonly isCompact?: boolean
  readonly label: string
  readonly search?: string
}

export const DataGrid = <TData extends DataGridRow>(props: DataGridProps<TData>): JSX.Element => {
  const { bulkActions, empty, emptyDescription, id, isCompact = false, label, search } = props
  const [announcement, setAnnouncement] = useState("")
  const [width, setWidth] = useState(0)
  const { collectRows, drag, grid, layout, page, table } = useDataGrid({ announce: setAnnouncement, options: props, width })
  const { clear, onSearch } = grid
  const { reset, setDensity } = layout
  const isFiltered = grid.state.globalFilter.length > 0 || grid.state.columnFilters.length > 0

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card" data-slot="data-grid">
      {!isCompact && (
        <DataGridToolbar
          announce={setAnnouncement}
          collectRows={collectRows}
          density={layout.density}
          id={id}
          isChanged={layout.isChanged}
          onDensityChange={setDensity}
          onReset={reset}
          onSearch={onSearch}
          search={grid.search}
          searchLabel={search}
          table={table}
        />
      )}
      <DataGridSelection bulkActions={bulkActions} id={id} table={table} />
      <DataGridTable
        announce={setAnnouncement}
        density={layout.density}
        drag={drag}
        empty={empty}
        emptyDescription={emptyDescription}
        isFiltered={isFiltered}
        isLoading={page.isLoading}
        isRefreshing={page.isRefreshing}
        label={label}
        onClear={clear}
        onWidth={setWidth}
        table={table}
      />
      {(!isCompact || table.getPageCount() > 1) && <DataGridPagination isRefreshing={page.isRefreshing} table={table} />}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  )
}
