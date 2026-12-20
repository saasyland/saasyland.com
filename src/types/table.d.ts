import "@tanstack/react-table"

import type { ComponentType } from "react"

import type { CellData, ReactTable, RowData, TableFeatures } from "@tanstack/react-table"

import type { DataGridAlign, DataGridDensity, DataGridFilter, DataGridPin } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRowDrag } from "~/src/integrations/tanstack-table/table.types"

declare module "@tanstack/react-table" {
  interface TableMeta<in out TFeatures extends TableFeatures, in out TData extends RowData> {
    readonly announce: (message: string) => void
    readonly bulkActions: ComponentType<{ readonly rows: readonly TData[] }> | undefined
    readonly clear: () => void
    readonly collectRows: (table: ReactTable<TFeatures, TData>) => Promise<readonly TData[]>
    readonly commitSizing: () => void
    readonly density: DataGridDensity
    readonly drag: DataGridRowDrag<TData>
    readonly empty: string | undefined
    readonly emptyDescription: string | undefined
    readonly id: string
    readonly isChanged: boolean
    readonly isFiltered: boolean
    readonly isLoading: boolean
    readonly isRefreshing: boolean
    readonly label: string
    readonly onDensityChange: (density: DataGridDensity) => void
    readonly onSearch: (text: string) => void
    readonly reset: () => void
    readonly search: string
    readonly searchLabel: string | undefined
  }

  interface ColumnMeta<in out TFeatures extends TableFeatures, in out TData extends RowData, TValue extends CellData = CellData> {
    readonly align?: DataGridAlign
    readonly export?: (row: TData) => string
    readonly filter?: DataGridFilter
    readonly hidden?: boolean
    readonly minGridWidth?: number
    readonly pinned?: DataGridPin
  }
}
