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

import {
  type FixedColumns,
  defaultPinning,
  defaultVisibility,
  withFixedColumnsPinned,
} from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_DENSITY, NO_FIXED_COLUMNS } from "~/src/integrations/tanstack-table/table.constants"
import { type DataGridDensity, dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn, DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { DEFAULT_PAGE_SIZE, type PageSize } from "~/src/modules/_core/constants/pagination"

import { useDataGridPreferences } from "~/src/hooks/use-data-grid-preferences"

const NO_ORDER: ColumnOrderState = []

const NO_SIZING: ColumnSizingState = {}

const NOT_RESIZING = getInitialTableState(dataGridFeatures).columnResizing

export const useDataGridLayout = <TData extends DataGridRow>({
  columns,
  fixed,
  id,
}: {
  readonly columns: readonly DataGridColumn<TData>[]
  readonly fixed: FixedColumns
  readonly id: string
}) => {
  const { commit, preferences, preview, reset, update } = useDataGridPreferences(id)
  const [columnResizing, setColumnResizing] = useState(NOT_RESIZING)
  const defaults = useMemo(() => ({ columnPinning: defaultPinning(columns), columnVisibility: defaultVisibility(columns) }), [columns])
  const columnPinning = useMemo(
    () => withFixedColumnsPinned({ fixedColumns: fixed, pinning: preferences.columnPinning ?? defaults.columnPinning }),
    [defaults, fixed, preferences.columnPinning],
  )
  const columnVisibility = useMemo(
    () => ({ ...defaults.columnVisibility, ...preferences.columnVisibility }),
    [defaults, preferences.columnVisibility],
  )
  const columnOrder = preferences.columnOrder ?? NO_ORDER
  const columnSizing = preferences.columnSizing ?? NO_SIZING

  return {
    commitSizing: commit,
    density: preferences.density ?? DATA_GRID_DENSITY.COMFORTABLE,
    isChanged: Object.keys(preferences).length > 0,

    onColumnOrderChange: (updater: Updater<ColumnOrderState>) => {
      update({ columnOrder: functionalUpdate(updater, columnOrder) })
    },

    onColumnPinningChange: (updater: Updater<ColumnPinningState>) => {
      update({
        columnPinning: withFixedColumnsPinned({ fixedColumns: NO_FIXED_COLUMNS, pinning: functionalUpdate(updater, columnPinning) }),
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

    pageSize: preferences.pageSize ?? DEFAULT_PAGE_SIZE,
    reset,

    setDensity: (density: DataGridDensity) => {
      update({ density })
    },

    setPageSize: (pageSize: PageSize) => {
      update({ pageSize })
    },

    state: { columnOrder, columnPinning, columnResizing, columnSizing, columnVisibility },
  }
}
