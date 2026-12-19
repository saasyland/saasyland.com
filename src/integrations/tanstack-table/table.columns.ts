import type { CSSProperties } from "react"

import type { Column, ColumnDef, ColumnPinningState, ColumnVisibilityState, RowData, Table } from "@tanstack/react-table"

import { DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import { cn } from "~/src/lib/cn"
import { csvOf } from "~/src/lib/csv"

export const SELECT_COLUMN_ID = "select"

export const REORDER_COLUMN_ID = "reorder"

export const ACTIONS_COLUMN_ID = "actions"

const FIXED_COLUMN_IDS = new Set([SELECT_COLUMN_ID, REORDER_COLUMN_ID, ACTIONS_COLUMN_ID])

export const isDataColumn = (id: string): boolean => !FIXED_COLUMN_IDS.has(id)

const NESTED_KEY_SEPARATOR = "."

const NESTED_ID_SEPARATOR = "_"

export const columnIdOf = <TData extends RowData>(column: ColumnDef<DataGridFeatures, TData>): string => {
  if (typeof column.id === "string") {
    return column.id
  }

  if ("accessorKey" in column) {
    return String(column.accessorKey).replaceAll(NESTED_KEY_SEPARATOR, NESTED_ID_SEPARATOR)
  }

  return String(column.header)
}

export const columnLabel = <TData extends RowData>(column: Column<DataGridFeatures, TData>): string => {
  const { header } = column.columnDef

  return typeof header === "string" ? header : column.id
}

export const defaultVisibility = <TData extends RowData>(columns: readonly ColumnDef<DataGridFeatures, TData>[]): ColumnVisibilityState =>
  Object.fromEntries(columns.filter((column) => column.meta?.hidden === true).map((column) => [columnIdOf(column), false]))

export const narrowGridVisibility = <TData extends RowData>({
  columns,
  width,
}: {
  readonly columns: readonly ColumnDef<DataGridFeatures, TData>[]
  readonly width: number
}): ColumnVisibilityState =>
  Object.fromEntries(
    columns.filter((column) => width > 0 && (column.meta?.minGridWidth ?? 0) > width).map((column) => [columnIdOf(column), false]),
  )

export const defaultPinning = <TData extends RowData>(columns: readonly ColumnDef<DataGridFeatures, TData>[]): ColumnPinningState => ({
  [DATA_GRID_PIN.END]: columns.filter((column) => column.meta?.pinned === DATA_GRID_PIN.END).map((column) => columnIdOf(column)),
  [DATA_GRID_PIN.START]: columns.filter((column) => column.meta?.pinned === DATA_GRID_PIN.START).map((column) => columnIdOf(column)),
})

export interface FixedColumns {
  readonly actions: boolean
  readonly reorderable: boolean
  readonly selectable: boolean
}

export const NO_FIXED_COLUMNS: FixedColumns = { actions: false, reorderable: false, selectable: false }

export const withFixedColumnsPinned = ({
  fixedColumns: { actions, reorderable, selectable },
  pinning,
}: {
  readonly fixedColumns: FixedColumns
  readonly pinning: ColumnPinningState
}): ColumnPinningState => {
  const start = pinning.start.filter((id) => isDataColumn(id))
  const end = pinning.end.filter((id) => isDataColumn(id))

  return {
    end: actions ? [...end, ACTIONS_COLUMN_ID] : end,
    start: [...(selectable ? [SELECT_COLUMN_ID] : []), ...(reorderable ? [REORDER_COLUMN_ID] : []), ...start],
  }
}

type PinnedStyle = CSSProperties & Record<`--${string}`, string>

export const pinnedStyle = <TData extends RowData>(column: Column<DataGridFeatures, TData>): PinnedStyle => {
  const pinned = column.getIsPinned()

  if (pinned === DATA_GRID_PIN.START) {
    return { "--grid-pin-inset": `${String(column.getStart(DATA_GRID_PIN.START))}px` }
  }

  if (pinned === DATA_GRID_PIN.END) {
    return { "--grid-pin-inset": `${String(column.getAfter(DATA_GRID_PIN.END))}px` }
  }

  return {}
}

interface Pinning {
  readonly className: string
  readonly isPinned: boolean
  readonly style: PinnedStyle
}

export const pinningOf = <TData extends RowData>(column: Column<DataGridFeatures, TData>): Pinning => {
  const pinned = column.getIsPinned()

  const isEndEdge = pinned === DATA_GRID_PIN.END && column.getIsFirstColumn(DATA_GRID_PIN.END)
  const isStartEdge = pinned === DATA_GRID_PIN.START && column.getIsLastColumn(DATA_GRID_PIN.START)

  return {
    className: cn({
      "end-(--grid-pin-inset)": pinned === DATA_GRID_PIN.END,
      "grid-end-edge border-l border-l-border": isEndEdge,
      "grid-start-edge border-r border-r-border": isStartEdge,
      "start-(--grid-pin-inset)": pinned === DATA_GRID_PIN.START,
      sticky: pinned !== false,
    }),
    isPinned: pinned !== false,
    style: pinnedStyle(column),
  }
}

export const columnRegion = <TData extends RowData>({
  column,
  table,
}: {
  readonly column: Column<DataGridFeatures, TData>
  readonly table: Table<DataGridFeatures, TData>
}): Column<DataGridFeatures, TData>[] => {
  const pinned = column.getIsPinned()

  if (pinned === DATA_GRID_PIN.START) {
    return table.getStartVisibleLeafColumns().filter(({ id }) => isDataColumn(id))
  }

  if (pinned === DATA_GRID_PIN.END) {
    return table.getEndVisibleLeafColumns().filter(({ id }) => isDataColumn(id))
  }

  return table.getCenterVisibleLeafColumns()
}

export const moveColumn = ({
  columnId,
  order,
  targetId,
}: {
  readonly columnId: string
  readonly order: readonly string[]
  readonly targetId: string
}): string[] => {
  const rest = order.filter((id) => id !== columnId)
  const target = rest.indexOf(targetId)
  const from = order.indexOf(columnId)
  const offset = from <= target ? 1 : 0

  return [...rest.slice(0, target + offset), columnId, ...rest.slice(target + offset)]
}

const COLUMN_MOVE = {
  AFTER: "movedAfter",
  BEFORE: "movedBefore",
} as const

type ColumnMove = (typeof COLUMN_MOVE)[keyof typeof COLUMN_MOVE]

const directionOf = ({
  columnId,
  ids,
  targetId,
}: {
  readonly columnId: string
  readonly ids: readonly string[]
  readonly targetId: string
}): ColumnMove => (ids.indexOf(columnId) < ids.indexOf(targetId) ? COLUMN_MOVE.AFTER : COLUMN_MOVE.BEFORE)

export const reorderColumn = <TData extends RowData>({
  column,
  table,
  target,
}: {
  readonly column: Column<DataGridFeatures, TData>
  readonly table: Table<DataGridFeatures, TData>
  readonly target: Column<DataGridFeatures, TData>
}): ColumnMove => {
  const pinned = column.getIsPinned()

  if (pinned === false) {
    const order = table.getAllLeafColumns().map(({ id }) => id)
    table.setColumnOrder(moveColumn({ columnId: column.id, order, targetId: target.id }))

    return directionOf({ columnId: column.id, ids: order, targetId: target.id })
  }

  const pinning = table.atoms.columnPinning.get()
  table.setColumnPinning({ ...pinning, [pinned]: moveColumn({ columnId: column.id, order: pinning[pinned], targetId: target.id }) })

  return directionOf({ columnId: column.id, ids: pinning[pinned], targetId: target.id })
}

export const exportValueOf = <TData extends RowData>({
  column,
  row,
  value,
}: {
  readonly column: Column<DataGridFeatures, TData>
  readonly row: TData
  readonly value: unknown
}): string => {
  const exported = column.columnDef.meta?.export

  if (exported) {
    return exported(row)
  }

  if (value instanceof Date) {
    return value.toISOString()
  }

  return typeof value === "string" || typeof value === "number" ? String(value) : ""
}

export const csvOfRows = <TData extends RowData>({
  rows,
  table,
}: {
  readonly rows: readonly TData[]
  readonly table: Table<DataGridFeatures, TData>
}): string => {
  const columns = table.getVisibleLeafColumns().filter((column) => isDataColumn(column.id))

  return csvOf([
    columns.map((column) => columnLabel(column)),
    ...rows.map((row, index) => columns.map((column) => exportValueOf({ column, row, value: column.accessorFn?.(row, index) }))),
  ])
}
