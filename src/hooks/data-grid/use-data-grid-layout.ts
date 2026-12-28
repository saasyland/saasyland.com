import { useMemo, useState } from "react"

import {
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type Updater,
  type columnResizingState,
  functionalUpdate,
  getInitialTableState,
} from "@tanstack/react-table"

import { defaultPinning, defaultVisibility, withFixedColumnsPinned } from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { Pagination } from "~/src/modules/_core/types/pagination"

import { useDataGridPreferences } from "~/src/hooks/data-grid/use-data-grid-preferences"

const NO_ORDER: ColumnOrderState = []

const NO_SIZING: ColumnSizingState = {}

const NOT_RESIZING = getInitialTableState(dataGridFeatures).columnResizing

export const useDataGridLayout = <TData extends Table["row"]>({
  columns,
  fixed,
  id,
}: {
  readonly columns: readonly Table<TData>["columnDef"][]
  readonly fixed: Table["fixedColumns"]
  readonly id: string
}) => {
  const { commit, preferences, preview, reset, update } = useDataGridPreferences(id)
  const [columnResizing, setColumnResizing] = useState(NOT_RESIZING)
  const columnPinning = useMemo(
    () => withFixedColumnsPinned({ fixedColumns: fixed, pinning: preferences.columnPinning ?? defaultPinning(columns) }),
    [columns, fixed, preferences.columnPinning],
  )
  const columnVisibility = { ...defaultVisibility(columns), ...preferences.columnVisibility }
  const columnOrder = preferences.columnOrder ?? NO_ORDER
  const columnSizing = preferences.columnSizing ?? NO_SIZING

  return {
    commitSizing: commit,
    density: preferences.density ?? TABLE.DENSITY.COMFORTABLE,
    isChanged: Object.keys(preferences).length > 0,

    onColumnOrderChange: (updater: Updater<ColumnOrderState>) => {
      update({ columnOrder: functionalUpdate(updater, columnOrder) })
    },

    onColumnPinningChange: (updater: Updater<ColumnPinningState>) => {
      update({
        columnPinning: withFixedColumnsPinned({ fixedColumns: TABLE.NO_FIXED_COLUMNS, pinning: functionalUpdate(updater, columnPinning) }),
      })
    },

    onColumnResizingChange: (updater: Updater<columnResizingState>) => {
      const next = functionalUpdate(updater, columnResizing)
      setColumnResizing(next)
      if (columnResizing.isResizingColumn !== false && next.isResizingColumn === false) {
        commit()
      }
    },

    onColumnSizingChange: (updater: Updater<ColumnSizingState>) => {
      preview({ columnSizing: functionalUpdate(updater, columnSizing) })
    },

    onColumnVisibilityChange: (updater: Updater<ColumnVisibilityState>) => {
      update({ columnVisibility: functionalUpdate(updater, columnVisibility) })
    },

    pageSize: preferences.pageSize ?? PAGINATION.PAGE_SIZE.DEFAULT,
    reset,

    setDensity: (density: Table["density"]) => {
      update({ density })
    },

    setPageSize: (pageSize: Pagination["pageSize"]) => {
      update({ pageSize })
    },

    state: { columnOrder, columnPinning, columnResizing, columnSizing, columnVisibility },
  }
}
