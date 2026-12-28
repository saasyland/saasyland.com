import type { ReactNode } from "react"

import type { CellData, ReactTable, RowData, TableFeatures } from "@tanstack/react-table"

import type { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

declare module "@tanstack/react-table" {
  interface TableMeta<in out TFeatures extends TableFeatures, in out TData extends RowData> {
    readonly announce: (message: string) => void
    readonly bulkActions: ReactNode
    readonly clear: () => void
    readonly collectRows: (table: ReactTable<TFeatures, TData>) => Promise<readonly TData[]>
    readonly commitSizing: () => void
    readonly density: Table["density"]
    readonly drag: Table<Table["row"] & TData>["rowDrag"]
    readonly empty: string | undefined
    readonly emptyDescription: string | undefined
    readonly id: string
    readonly isChanged: boolean
    readonly isFiltered: boolean
    readonly isLoading: boolean
    readonly isRefreshing: boolean
    readonly label: string
    readonly onDensityChange: (density: Table["density"]) => void
    readonly onSearch: (text: string) => void
    readonly reset: () => void
    readonly search: string
    readonly searchLabel: string | undefined
  }

  interface ColumnMeta<in out TFeatures extends TableFeatures, in out TData extends RowData, TValue extends CellData = CellData> {
    readonly align?: (typeof TABLE.ALIGN)[keyof typeof TABLE.ALIGN]
    readonly export?: (row: TData) => string
    readonly filter?: Table["filter"]
    readonly hidden?: boolean
    readonly minGridWidth?: number
    readonly pinned?: (typeof TABLE.PIN)[keyof typeof TABLE.PIN]
  }
}
