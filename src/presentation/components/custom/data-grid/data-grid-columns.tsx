import { type ComponentType, createElement, useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"

import type { FixedColumns } from "~/src/integrations/tanstack-table/table.columns"
import {
  ACTIONS_COLUMN_ID,
  DATA_GRID_FILTER_FNS,
  REORDER_COLUMN_ID,
  SELECT_COLUMN_ID,
} from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { DATA_GRID_ACTIONS_SIZE } from "~/src/modules/_core/constants/data-grid"

import { DataGridActionsHeader } from "~/src/presentation/components/custom/data-grid/data-grid-actions-header"
import { DataGridReorderHeader } from "~/src/presentation/components/custom/data-grid/data-grid-reorder-header"
import { DataGridSelectAllHeader } from "~/src/presentation/components/custom/data-grid/data-grid-select-all-header"
import { DataGridSelectRowCell } from "~/src/presentation/components/custom/data-grid/data-grid-select-row-cell"

const SELECT_COLUMN_SIZE = 44

const REORDER_COLUMN_SIZE = 40

const FIXED_COLUMN = { enableHiding: false, enablePinning: false, enableResizing: false, enableSorting: false }

export const useDataGridColumns = <TData extends DataGridRow>({
  columns,
  fixed,
  rowActions,
}: {
  readonly columns: readonly DataGridColumn<TData>[]
  readonly fixed: FixedColumns
  readonly rowActions: ComponentType<{ readonly row: TData }> | undefined
}): DataGridColumn<TData>[] =>
  useMemo(() => {
    const helper = createColumnHelper<DataGridFeatures, TData>()
    const filterable = columns.map((column): DataGridColumn<TData> => {
      const filter = column.meta?.filter

      return { ...column, ...(filter && { filterFn: DATA_GRID_FILTER_FNS[filter.kind] }) }
    })
    const select = helper.display({
      ...FIXED_COLUMN,
      cell: DataGridSelectRowCell,
      header: DataGridSelectAllHeader,
      id: SELECT_COLUMN_ID,
      maxSize: SELECT_COLUMN_SIZE,
      minSize: SELECT_COLUMN_SIZE,
      size: SELECT_COLUMN_SIZE,
    })
    const reorder = helper.display({
      ...FIXED_COLUMN,
      header: DataGridReorderHeader,
      id: REORDER_COLUMN_ID,
      maxSize: REORDER_COLUMN_SIZE,
      minSize: REORDER_COLUMN_SIZE,
      size: REORDER_COLUMN_SIZE,
    })

    const leading = [...(fixed.selectable ? [select] : []), ...(fixed.reorderable ? [reorder] : []), ...filterable]

    if (rowActions) {
      return [
        ...leading,
        helper.display({
          ...FIXED_COLUMN,
          cell: ({ row }) => createElement(rowActions, { row: row.original }),
          header: DataGridActionsHeader,
          id: ACTIONS_COLUMN_ID,
          maxSize: DATA_GRID_ACTIONS_SIZE,
          minSize: DATA_GRID_ACTIONS_SIZE,
          size: DATA_GRID_ACTIONS_SIZE,
        }),
      ]
    }

    return leading
  }, [columns, fixed, rowActions])
