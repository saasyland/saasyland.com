import type { CSSProperties } from "react"

import type { ColumnPinningState, ColumnVisibilityState } from "@tanstack/react-table"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { csvOf } from "~/src/integrations/tanstack-table/table.csv"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

const FIXED_COLUMN_IDS = new Set<string>([TABLE.SELECT_COLUMN_ID, TABLE.REORDER_COLUMN_ID, TABLE.ACTIONS_COLUMN_ID])

export const isDataColumn = (id: string): boolean => !FIXED_COLUMN_IDS.has(id)

export const columnIdOf = <TData extends Table["row"]>(column: Table<TData>["columnDef"]): string => {
  if (column.id) {
    return column.id
  }

  if ("accessorKey" in column) {
    return String(column.accessorKey).replaceAll(TABLE.NESTED_KEY_SEPARATOR, TABLE.NESTED_ID_SEPARATOR)
  }

  return String(column.header)
}

export const columnLabel = <TData extends Table["row"]>(column: Table<TData>["column"]): string => {
  const { header } = column.columnDef

  return typeof header === "string" ? header : column.id
}

export const defaultVisibility = <TData extends Table["row"]>(columns: readonly Table<TData>["columnDef"][]): ColumnVisibilityState =>
  Object.fromEntries(columns.filter((column) => column.meta?.hidden === true).map((column) => [columnIdOf(column), false]))

export const narrowGridVisibility = <TData extends Table["row"]>({
  columns,
  width,
}: {
  readonly columns: readonly Table<TData>["columnDef"][]
  readonly width: number
}): ColumnVisibilityState =>
  Object.fromEntries(
    columns.filter((column) => width > 0 && (column.meta?.minGridWidth ?? 0) > width).map((column) => [columnIdOf(column), false]),
  )

export const defaultPinning = <TData extends Table["row"]>(columns: readonly Table<TData>["columnDef"][]): ColumnPinningState => ({
  [TABLE.PIN.END]: columns.filter((column) => column.meta?.pinned === TABLE.PIN.END).map((column) => columnIdOf(column)),
  [TABLE.PIN.START]: columns.filter((column) => column.meta?.pinned === TABLE.PIN.START).map((column) => columnIdOf(column)),
})

export const withFixedColumnsPinned = ({
  fixedColumns: { actions, reorderable, selectable },
  pinning,
}: {
  readonly fixedColumns: Table["fixedColumns"]
  readonly pinning: ColumnPinningState
}): ColumnPinningState => {
  const start = pinning.start.filter((id) => isDataColumn(id))
  const end = pinning.end.filter((id) => isDataColumn(id))

  return {
    end: actions ? [...end, TABLE.ACTIONS_COLUMN_ID] : end,
    start: [...(selectable ? [TABLE.SELECT_COLUMN_ID] : []), ...(reorderable ? [TABLE.REORDER_COLUMN_ID] : []), ...start],
  }
}

export const pinnedStyle = <TData extends Table["row"]>(column: Table<TData>["column"]): CSSProperties => {
  const pinned = column.getIsPinned()

  if (pinned === TABLE.PIN.START) {
    return { "--grid-pin-inset": `${column.getStart(TABLE.PIN.START)}px` }
  }

  if (pinned === TABLE.PIN.END) {
    return { "--grid-pin-inset": `${column.getAfter(TABLE.PIN.END)}px` }
  }

  return {}
}

export const pinningOf = <TData extends Table["row"]>(column: Table<TData>["column"]) => {
  const pinned = column.getIsPinned()

  const isEndEdge = pinned === TABLE.PIN.END && column.getIsFirstColumn(TABLE.PIN.END)
  const isStartEdge = pinned === TABLE.PIN.START && column.getIsLastColumn(TABLE.PIN.START)

  return {
    className: cn({
      "grid-end-edge border-l border-l-border": isEndEdge,
      "grid-start-edge border-r border-r-border": isStartEdge,
      "inset-e-(--grid-pin-inset)": pinned === TABLE.PIN.END,
      "inset-s-(--grid-pin-inset)": pinned === TABLE.PIN.START,
      sticky: pinned !== false,
    }),
    isPinned: pinned !== false,
    style: pinnedStyle(column),
  }
}

export const columnRegion = <TData extends Table["row"]>({
  column,
  table,
}: {
  readonly column: Table<TData>["column"]
  readonly table: Table<TData>["instance"]
}): Table<TData>["column"][] => {
  const pinned = column.getIsPinned()

  if (pinned === TABLE.PIN.START) {
    return table.getStartVisibleLeafColumns().filter(({ id }) => isDataColumn(id))
  }

  if (pinned === TABLE.PIN.END) {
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

type ColumnMove = (typeof TABLE.COLUMN_MOVE)[keyof typeof TABLE.COLUMN_MOVE]

const directionOf = ({
  columnId,
  ids,
  targetId,
}: {
  readonly columnId: string
  readonly ids: readonly string[]
  readonly targetId: string
}): ColumnMove => (ids.indexOf(columnId) < ids.indexOf(targetId) ? TABLE.COLUMN_MOVE.AFTER : TABLE.COLUMN_MOVE.BEFORE)

export const reorderColumn = <TData extends Table["row"]>({
  column,
  table,
  target,
}: {
  readonly column: Table<TData>["column"]
  readonly table: Table<TData>["instance"]
  readonly target: Table<TData>["column"]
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

const exportValueOf = <TData extends Table["row"]>({
  column,
  index,
  row,
}: {
  readonly column: Table<TData>["column"]
  readonly index: number
  readonly row: TData
}): string => {
  const exported = column.columnDef.meta?.export

  if (exported) {
    return exported(row)
  }

  const value = column.accessorFn?.(row, index)

  if (value instanceof Date) {
    return value.toISOString()
  }

  return typeof value === "string" || typeof value === "number" ? String(value) : ""
}

export const csvOfRows = <TData extends Table["row"]>({
  rows,
  table,
}: {
  readonly rows: readonly TData[]
  readonly table: Table<TData>["instance"]
}): string => {
  const columns = table.getVisibleLeafColumns().filter((column) => isDataColumn(column.id))

  return csvOf([
    columns.map((column) => columnLabel(column)),
    ...rows.map((row, index) => columns.map((column) => exportValueOf({ column, index, row }))),
  ])
}
