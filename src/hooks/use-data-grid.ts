import { useMemo } from "react"

import { useQueryClient } from "@tanstack/react-query"

import { narrowGridVisibility } from "~/src/integrations/tanstack-table/table.columns"
import { ACTIONS_COLUMN_ID } from "~/src/integrations/tanstack-table/table.constants"
import { useAppTable } from "~/src/integrations/tanstack-table/table.hook"
import { fetchEveryPage } from "~/src/integrations/tanstack-table/table.pages"
import type { DataGridOptions, DataGridRequest, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridLayout } from "~/src/hooks/use-data-grid-layout"
import { useDataGridPage } from "~/src/hooks/use-data-grid-page"
import { useDataGridRowDrag } from "~/src/hooks/use-data-grid-row-drag"
import { useDataGridRowOrder } from "~/src/hooks/use-data-grid-row-order"
import { type DataGridQueryState, useDataGridState } from "~/src/hooks/use-data-grid-state"

import { useDataGridColumns } from "~/src/presentation/components/custom/data-grid/data-grid-columns"

const NO_ROWS: never[] = []

const requestOf = ({
  pageSize,
  queryState: { columnFilters, globalFilter, pageIndex, sorting },
}: {
  readonly pageSize: number
  readonly queryState: DataGridQueryState
}): DataGridRequest => ({
  filters: Object.fromEntries(columnFilters.map(({ id, value }) => [id, value])),
  pageIndex,
  pageSize,
  search: globalFilter,
  sorting,
})

export const useDataGrid = <TData extends DataGridRow>({
  announce,
  options: { bulkActions, columns, data = NO_ROWS, empty, emptyDescription, id, label, onReorder, query, search, selectable = false },
  width,
}: {
  readonly announce: (message: string) => void
  readonly options: DataGridOptions<TData>
  readonly width: number
}) => {
  const queryClient = useQueryClient()
  const hasActions = columns.some((column) => column.id === ACTIONS_COLUMN_ID)
  const reorderable = Boolean(onReorder)
  const fixed = useMemo(() => ({ actions: hasActions, reorderable, selectable }), [hasActions, reorderable, selectable])
  const layout = useDataGridLayout({ columns, fixed, id })
  const grid = useDataGridState({ pageSize: layout.pageSize, setPageSize: layout.setPageSize })
  const request = requestOf({ pageSize: layout.pageSize, queryState: grid.state })
  const page = useDataGridPage({ data, query, request })
  const order = useDataGridRowOrder({ pageIndex: grid.state.pageIndex, rows: page.rows })
  const isServer = Boolean(query)
  const isFiltered = grid.state.globalFilter !== "" || grid.state.columnFilters.length > 0
  const tableColumns = useDataGridColumns({ columns, fixed })
  const drag = useDataGridRowDrag({
    announce,
    isEnabled: !isFiltered && grid.state.sorting.length === 0,
    isServer,
    onPaginationChange: grid.onPaginationChange,
    onReorder,
    order,
    pagination: grid.pagination,
    total: page.total ?? order.rows.length,
  })

  const table = useAppTable({
    columns: tableColumns,
    data: order.rows,
    enableRowSelection: selectable,
    getRowId: (row) => row.id,
    manualFiltering: isServer,
    manualPagination: isServer,
    manualSorting: isServer,
    meta: {
      announce,
      bulkActions,
      clear: grid.clear,

      collectRows: async (instance) => {
        if (query) {
          return fetchEveryPage({ query, queryClient, request: { ...request, pageIndex: 0 } })
        }

        return instance.getPrePaginatedRowModel().rows.map((row) => row.original)
      },

      commitSizing: layout.commitSizing,
      density: layout.density,
      drag,
      empty,
      emptyDescription,
      id,
      isChanged: layout.isChanged,
      isFiltered,
      isLoading: page.isLoading,
      isRefreshing: page.isRefreshing,
      label,
      onDensityChange: layout.setDensity,
      onSearch: grid.onSearch,
      reset: layout.reset,
      search: grid.search,
      searchLabel: search,
    },
    onColumnFiltersChange: grid.onColumnFiltersChange,
    onColumnOrderChange: layout.onColumnOrderChange,
    onColumnPinningChange: layout.onColumnPinningChange,
    onColumnResizingChange: layout.onColumnResizingChange,
    onColumnSizingChange: layout.onColumnSizingChange,
    onColumnVisibilityChange: layout.onColumnVisibilityChange,
    onPaginationChange: grid.onPaginationChange,
    onRowSelectionChange: grid.onRowSelectionChange,
    onSortingChange: grid.onSortingChange,
    ...(isServer && { rowCount: page.total ?? 0 }),
    state: {
      ...layout.state,
      ...grid.state,
      columnVisibility: { ...layout.state.columnVisibility, ...narrowGridVisibility({ columns, width }) },
      pagination: grid.pagination,
    },
  })
  const lastPage = Math.max(table.getPageCount() - 1, 0)

  if (grid.state.pageIndex > lastPage) {
    table.setPageIndex(lastPage)
  }

  return table
}
