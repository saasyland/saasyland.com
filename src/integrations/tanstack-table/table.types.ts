import type { ReactNode } from "react"

import type { UseQueryOptions } from "@tanstack/react-query"
import type { Column, ColumnDef, ColumnFilter, ReactTable, SortingState } from "@tanstack/react-table"
import type * as zod from "zod"

import type { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { dataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { tableZodSchemas } from "~/src/integrations/tanstack-table/table.zod"

import type { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import type { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

export interface Table<TData extends { readonly id: string } = { readonly id: string }> {
  address: { readonly id: string; readonly tables?: zod.infer<ReturnType<typeof searchParamsZodSchemas.tables>> }
  column: Column<Table["features"], TData>
  columnDef: ColumnDef<Table["features"], TData>
  dateRange: zod.infer<typeof fieldsZodSchemas.dateRange>
  density: (typeof TABLE.DENSITIES)[number]
  features: typeof dataGridFeatures
  filter:
    | { readonly kind: typeof TABLE.FILTER.DATE_RANGE }
    | { readonly kind: typeof TABLE.FILTER.MULTI_SELECT; readonly options: readonly Table["filterOption"][] }
    | { readonly kind: typeof TABLE.FILTER.NUMBER_RANGE }
    | { readonly kind: typeof TABLE.FILTER.SELECT; readonly options: readonly Table["filterOption"][] }
    | { readonly kind: typeof TABLE.FILTER.TEXT }
  filterOption: { readonly label: string; readonly value: string }
  filterableColumn: { readonly column: Table<TData>["column"]; readonly filter: Table["filter"] }
  fixedColumns: { readonly actions: boolean; readonly reorderable: boolean; readonly selectable: boolean }
  instance: ReactTable<Table["features"], TData>
  move: { readonly offset: number; readonly row: TData }
  numberRange: zod.infer<typeof fieldsZodSchemas.numberRange>
  options: {
    readonly bulkActions?: ReactNode
    readonly columns: readonly Table<TData>["columnDef"][]
    readonly data?: readonly TData[]
    readonly empty?: string
    readonly emptyDescription?: string
    readonly id: string
    readonly label: string
    readonly onReorder?: (move: Table<TData>["move"]) => Promise<void>
    readonly query?: Table<TData>["query"]
    readonly search?: string
    readonly selectable?: boolean
  }
  page: { readonly rows: TData[]; readonly total: number }
  preferences: zod.infer<typeof tableZodSchemas.preferences>
  query: (request: Table["request"]) => Pick<UseQueryOptions<Table<TData>["page"]>, "queryFn" | "queryKey">
  request: {
    readonly filters: Readonly<Record<string, ColumnFilter["value"]>>
    readonly pageIndex: number
    readonly pageSize: number
    readonly search?: string
    readonly sorting: SortingState
  }
  row: { readonly id: string }
  rowDrag: {
    readonly dragged: TData | undefined
    readonly followed: TData | undefined
    readonly isDragging: () => boolean
    readonly isEnabled: boolean
    readonly onDragEnd: (end: { readonly isDropped: boolean; readonly row: TData }) => void
    readonly onDragOver: (row: TData) => void
    readonly onDragStart: (row: TData) => void
    readonly onStep: (move: Table<TData>["move"]) => void
    readonly unfollow: () => void
  }
  view: zod.infer<typeof tableZodSchemas.view>
}
