import { type DragEvent, type JSX, useState } from "react"

import type { Header } from "@tanstack/react-table"
import { Button as ButtonPrimitive } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { columnLabel, isDataColumn, pinningOf, reorderColumn } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_ALIGN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { DROP_EFFECT } from "~/src/modules/_core/constants/drag-and-drop"

import { DATA_GRID_PINNED_CELL } from "~/src/presentation/theme/data-grid"

import { cn } from "~/src/lib/cn"
import { acceptMove } from "~/src/lib/drag-and-drop"

import { TableHead } from "~/src/presentation/components/shadcn/table"

import { DataGridColumnMenu } from "~/src/presentation/components/custom/data-grid/data-grid-column-menu"
import { DataGridTableColumnResizer } from "~/src/presentation/components/custom/data-grid/data-grid-table-column-resizer"
import { DataGridTableSortIndicator } from "~/src/presentation/components/custom/data-grid/data-grid-table-sort-indicator"

const COLUMN_DRAG_TYPE = "application/x-data-grid-column"

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const

interface ColumnDragging {
  readonly dragged: string | undefined
  readonly setDragged: (columnId: string | undefined) => void
}

export const DataGridHead = <TData extends DataGridRow>({
  announce,
  dragging,
  header,
  table,
}: {
  readonly announce: (message: string) => void
  readonly dragging: ColumnDragging
  readonly header: Header<DataGridFeatures, TData>
  readonly table: DataGridTableInstance<TData>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.column")
  const [isDropTarget, setIsDropTarget] = useState(false)
  const { column } = header
  const label = columnLabel(column)
  const pinning = pinningOf(column)
  const sorted = column.getIsSorted()
  const isMovable = isDataColumn(column.id)
  const isEnd = column.columnDef.meta?.align === DATA_GRID_ALIGN.END
  const draggedColumn = table.getAllLeafColumns().find(({ id }) => id === dragging.dragged)
  const accepts =
    isMovable && draggedColumn !== undefined && draggedColumn.id !== column.id && draggedColumn.getIsPinned() === column.getIsPinned()

  const acceptColumn = (event: DragEvent<HTMLTableCellElement>): void => {
    if (accepts) {
      acceptMove(event)
      setIsDropTarget(true)
    }
  }

  return (
    <TableHead
      {...(column.getCanSort() && sorted !== false && { "aria-sort": ARIA_SORT[sorted] })}
      className={cn(
        "group/head sticky top-0 z-20 h-10 border-b border-b-border/70 bg-(--grid-head) py-1.5 text-spec leading-snug font-medium tracking-normal whitespace-normal normal-case transition-colors duration-150",
        pinning.className,
        {
          "bg-muted": isDropTarget,
          "opacity-50": dragging.dragged === column.id,
          "text-foreground": sorted !== false,
          "text-right": isEnd,
          "z-30": pinning.isPinned,
        },
      )}
      draggable={isMovable}
      onDragEnd={() => {
        dragging.setDragged(undefined)
      }}
      onDragEnter={acceptColumn}
      onDragLeave={() => {
        setIsDropTarget(false)
      }}
      onDragOver={acceptColumn}
      onDragStart={(event: DragEvent<HTMLTableCellElement>) => {
        event.dataTransfer.effectAllowed = DROP_EFFECT.MOVE
        event.dataTransfer.setData(COLUMN_DRAG_TYPE, column.id)
        dragging.setDragged(column.id)
      }}
      onDrop={(event: DragEvent<HTMLTableCellElement>) => {
        event.preventDefault()
        setIsDropTarget(false)
        dragging.setDragged(undefined)
        if (draggedColumn === undefined) {
          return
        }

        announce(t(reorderColumn({ column: draggedColumn, table, target: column }), { column: columnLabel(draggedColumn), target: label }))
      }}
      {...(pinning.isPinned && DATA_GRID_PINNED_CELL)}
      style={pinning.style}
    >
      <div className={cn("flex min-w-0 items-center gap-1", { "flex-row-reverse": isEnd })}>
        {column.getCanSort() && (
          <ButtonPrimitive
            className={cn(
              "-mx-1 flex min-w-0 cursor-pointer items-center gap-1.5 rounded-sm px-1 py-0.5 text-left transition-colors duration-200 ease-exp outline-none hover:text-foreground data-focus-visible:ring-2 data-focus-visible:ring-ring/50",
              { "flex-row-reverse text-right": isEnd },
            )}
            onPress={(event) => {
              column.toggleSorting(undefined, event.shiftKey)
            }}
          >
            <span className="line-clamp-2 min-w-0" data-slot="data-grid-header-label">
              <table.FlexRender header={header} />
            </span>
            <DataGridTableSortIndicator column={column} sorts={table.state.sorting.length} />
          </ButtonPrimitive>
        )}
        {!column.getCanSort() && typeof column.columnDef.header === "string" && (
          <span className="line-clamp-2 min-w-0" data-slot="data-grid-header-label">
            {label}
          </span>
        )}
        {!column.getCanSort() && typeof column.columnDef.header !== "string" && <table.FlexRender header={header} />}
        {isMovable && <DataGridColumnMenu announce={announce} column={column} table={table} />}
      </div>
      {column.getCanResize() && <DataGridTableColumnResizer header={header} label={label} table={table} />}
    </TableHead>
  )
}
