import "@tanstack/react-table"

import type { CellData, RowData, TableFeatures } from "@tanstack/react-table"

import type { DataGridAlign, DataGridFilter, DataGridPin } from "~/src/integrations/tanstack-table/table.features"

declare module "@tanstack/react-table" {
  interface TableMeta<in out TFeatures extends TableFeatures, in out TData extends RowData> {
    readonly commitSizing: () => void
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
