import { useMemo } from "react"

import { useQueryClient } from "@tanstack/react-query"

import { narrowGridVisibility } from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { useAppTable } from "~/src/integrations/tanstack-table/table.hook"
import { fetchEveryPage } from "~/src/integrations/tanstack-table/table.pages"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridLayout } from "~/src/hooks/data-grid/use-data-grid-layout"
import { useDataGridPage } from "~/src/hooks/data-grid/use-data-grid-page"
import { useDataGridRowDrag } from "~/src/hooks/data-grid/use-data-grid-row-drag"
import { useDataGridState } from "~/src/hooks/data-grid/use-data-grid-state"

import { useDataGridColumns } from "~/src/presentation/components/custom/data-grid/data-grid-columns"

const NO_ROWS: never[] = []

const requestOf = ({
  pageSize,
  queryState: { columnFilters, globalFilter, pageIndex, sorting },
}: {
  readonly pageSize: number
  readonly queryState: Table["queryState"]
}): Table["request"] => ({
  filters: Object.fromEntries(columnFilters.map(({ id, value }) => [id, value])),
  pageIndex,
  pageSize,
  sorting,
  ...(Boolean(globalFilter) && { search: globalFilter }),
})

export const useDataGrid = <TData extends Table["row"]>({
  announce,
  options: { bulkActions, columns, data = NO_ROWS, empty, emptyDescription, id, label, onReorder, query, search, selectable = false },
  width,
}: {
  readonly announce: (message: string) => void
  readonly options: Table<TData>["options"]
  readonly width: number
}) => {
  const queryClient = useQueryClient()
  const hasActions = columns.some((column) => column.id === TABLE.ACTIONS_COLUMN_ID)
  const reorderable = Boolean(onReorder)
  const fixed = useMemo(() => ({ actions: hasActions, reorderable, selectable }), [hasActions, reorderable, selectable])
  const layout = useDataGridLayout({ columns, fixed, id })
  const grid = useDataGridState({ pageSize: layout.pageSize, setPageSize: layout.setPageSize })
  const request = requestOf({ pageSize: layout.pageSize, queryState: grid.state })
  const page = useDataGridPage({ data, query, request })
  const isServer = Boolean(query)
  const [columnFilter] = grid.state.columnFilters
  const isFiltered = Boolean(grid.state.globalFilter) || Boolean(columnFilter)
  const tableColumns = useDataGridColumns({ columns, fixed })
  const { drag, rows } = useDataGridRowDrag({
    announce,
    isEnabled: !isFiltered && grid.state.sorting.length === 0,
    isServer,
    onPaginationChange: grid.onPaginationChange,
    onReorder,
    pagination: grid.pagination,
    rows: page.rows,
    total: page.total ?? page.rows.length,
  })

  const table = useAppTable({
    columns: tableColumns,
    data: rows,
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
