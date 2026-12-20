import type { ComponentType } from "react"

import type { UseQueryOptions } from "@tanstack/react-query"
import type { ColumnDef, ReactTable, SortingState } from "@tanstack/react-table"

import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

export interface DataGridRow {
  readonly id: string
}

export type DataGridColumn<TData extends DataGridRow> = ColumnDef<DataGridFeatures, TData>

export type DataGridTableInstance<TData extends DataGridRow> = ReactTable<DataGridFeatures, TData>

export interface DataGridPage<TData> {
  readonly rows: TData[]
  readonly total: number
}

export interface DataGridRequest {
  readonly filters: Readonly<Record<string, unknown>>
  readonly pageIndex: number
  readonly pageSize: number
  readonly search: string
  readonly sorting: SortingState
}

export type DataGridQuery<TData extends DataGridRow> = (
  request: DataGridRequest,
) => Pick<UseQueryOptions<DataGridPage<TData>>, "queryFn" | "queryKey">

export interface DataGridMove<TData> {
  readonly offset: number
  readonly row: TData
}

export interface DataGridOptions<TData extends DataGridRow> {
  readonly bulkActions?: ComponentType<{ readonly rows: readonly TData[] }>
  readonly columns: readonly DataGridColumn<TData>[]
  readonly data?: readonly TData[]
  readonly empty?: string
  readonly emptyDescription?: string
  readonly id: string
  readonly label: string
  readonly onReorder?: (move: DataGridMove<TData>) => Promise<unknown>
  readonly query?: DataGridQuery<TData>
  readonly rowActions?: ComponentType<{ readonly row: TData }>
  readonly search?: string
  readonly selectable?: boolean
}

export interface DataGridRowDrag<TData> {
  readonly dragged: TData | undefined
  readonly isDragging: () => boolean
  readonly isEnabled: boolean
  readonly onDragEnd: (end: { readonly isDropped: boolean; readonly row: TData }) => void
  readonly onDragOver: (row: TData) => void
  readonly onDragStart: (row: TData) => void
  readonly onStep: (move: DataGridMove<TData>) => void
}
