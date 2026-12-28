import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { DataGridActionsHeader } from "~/src/presentation/components/custom/data-grid/data-grid-actions-header"
import { DataGridReorderHeader } from "~/src/presentation/components/custom/data-grid/data-grid-reorder-header"
import { DataGridSelectAllHeader } from "~/src/presentation/components/custom/data-grid/data-grid-select-all-header"
import { DataGridSelectRowCell } from "~/src/presentation/components/custom/data-grid/data-grid-select-row-cell"

const SELECT_COLUMN_SIZE = 44

const REORDER_COLUMN_SIZE = 40

const FIXED_COLUMN = { enableHiding: false, enablePinning: false, enableResizing: false, enableSorting: false }

export const useDataGridColumns = <TData extends Table["row"]>({
  columns,
  fixed,
}: {
  readonly columns: readonly Table<TData>["columnDef"][]
  readonly fixed: Table["fixedColumns"]
}): Table<TData>["columnDef"][] =>
  useMemo(() => {
    const helper = createColumnHelper<Table["features"], TData>()
    const completed = columns.map((column): Table<TData>["columnDef"] => {
      if (column.id === TABLE.ACTIONS_COLUMN_ID) {
        return {
          ...FIXED_COLUMN,
          ...(typeof column.cell === "function" && { cell: column.cell }),
          header: DataGridActionsHeader,
          id: TABLE.ACTIONS_COLUMN_ID,
          maxSize: TABLE.ACTIONS_SIZE,
          minSize: TABLE.ACTIONS_SIZE,
          size: TABLE.ACTIONS_SIZE,
        }
      }

      const filter = column.meta?.filter

      return { ...column, ...(filter && { filterFn: TABLE.FILTER_FNS[filter.kind] }) }
    })
    const select = helper.display({
      ...FIXED_COLUMN,
      cell: DataGridSelectRowCell,
      header: DataGridSelectAllHeader,
      id: TABLE.SELECT_COLUMN_ID,
      maxSize: SELECT_COLUMN_SIZE,
      minSize: SELECT_COLUMN_SIZE,
      size: SELECT_COLUMN_SIZE,
    })
    const reorder = helper.display({
      ...FIXED_COLUMN,
      header: DataGridReorderHeader,
      id: TABLE.REORDER_COLUMN_ID,
      maxSize: REORDER_COLUMN_SIZE,
      minSize: REORDER_COLUMN_SIZE,
      size: REORDER_COLUMN_SIZE,
    })

    return [...(fixed.selectable ? [select] : []), ...(fixed.reorderable ? [reorder] : []), ...completed]
  }, [columns, fixed])
