import { useMemo } from "react"

import { type QueryClient, useQueryClient } from "@tanstack/react-query"
import { useTable } from "@tanstack/react-table"

import { narrowGridVisibility } from "~/src/integrations/tanstack-table/table.columns"
import { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridOptions, DataGridQuery, DataGridRequest, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { MAX_PAGE_SIZE, MAX_SORTED_COLUMNS } from "~/src/modules/_core/constants/pagination"

import { useDataGridLayout } from "~/src/hooks/use-data-grid-layout"
import { useDataGridPage } from "~/src/hooks/use-data-grid-page"
import { useDataGridRowDrag } from "~/src/hooks/use-data-grid-row-drag"
import { useDataGridRowOrder } from "~/src/hooks/use-data-grid-row-order"
import { type DataGridQueryState, useDataGridState } from "~/src/hooks/use-data-grid-state"

import { useDataGridColumns } from "~/src/presentation/components/custom/data-grid/data-grid-columns"

const NO_ROWS: never[] = []

const DEFAULT_COLUMN = { maxSize: 640, minSize: 96, size: 176 }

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

interface PagesRequest<TData extends DataGridRow> {
  readonly collected: readonly TData[]
  readonly query: DataGridQuery<TData>
  readonly request: DataGridRequest
}

const fetchEveryPage = async <TData extends DataGridRow>({
  pagesRequest: { collected, query, request },
  queryClient,
}: {
  readonly pagesRequest: PagesRequest<TData>
  readonly queryClient: QueryClient
}): Promise<readonly TData[]> => {
  const page = await queryClient.query({ ...query({ ...request, pageSize: MAX_PAGE_SIZE }) })
  const rows = [...collected, ...page.rows]

  if (rows.length >= page.total || page.rows.length === 0) {
    return rows
  }

  return fetchEveryPage({
    pagesRequest: { collected: rows, query, request: { ...request, pageIndex: request.pageIndex + 1 } },
    queryClient,
  })
}

export const useDataGrid = <TData extends DataGridRow>({
  announce,
  options: { columns, data = NO_ROWS, id, onReorder, query, rowActions, selectable = false },
  width,
}: {
  readonly announce: (message: string) => void
  readonly options: DataGridOptions<TData>
  readonly width: number
}) => {
  const queryClient = useQueryClient()
  const hasActions = rowActions !== undefined
  const reorderable = onReorder !== undefined
  const fixed = useMemo(() => ({ actions: hasActions, reorderable, selectable }), [hasActions, reorderable, selectable])
  const layout = useDataGridLayout({ columns, fixed, id })
  const grid = useDataGridState({ pageSize: layout.pageSize, setPageSize: layout.setPageSize })
  const request = requestOf({ pageSize: layout.pageSize, queryState: grid.state })
  const page = useDataGridPage({ data, query, request })
  const order = useDataGridRowOrder({ pageIndex: grid.state.pageIndex, rows: page.rows })
  const isServer = query !== undefined
  const isStoredOrder = grid.state.sorting.length === 0 && grid.state.columnFilters.length === 0 && grid.state.globalFilter.length === 0
  const tableColumns = useDataGridColumns({ columns, fixed, rowActions })
  const table = useTable({
    autoResetPageIndex: false,
    columnResizeMode: "onChange",
    columns: tableColumns,
    data: order.rows,
    defaultColumn: DEFAULT_COLUMN,
    enableMultiSort: true,
    enableRowSelection: selectable,
    features: dataGridFeatures,
    getRowId: (row) => row.id,
    globalFilterFn: "includesString",
    manualFiltering: isServer,
    manualPagination: isServer,
    manualSorting: isServer,
    maxMultiSortColCount: MAX_SORTED_COLUMNS,
    meta: { commitSizing: layout.commitSizing },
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
  const drag = useDataGridRowDrag({ announce, isEnabled: isStoredOrder, isServer, onReorder, order, table })

  return {
    collectRows: (): Promise<readonly TData[]> => {
      if (query === undefined) {
        return Promise.resolve(table.getPrePaginatedRowModel().rows.map((row) => row.original))
      }

      return fetchEveryPage({ pagesRequest: { collected: [], query, request: { ...request, pageIndex: 0 } }, queryClient })
    },

    drag,
    grid,
    layout,
    page,
    table,
  }
}
