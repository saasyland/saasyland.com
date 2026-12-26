import { type DragEvent, type JSX, useState } from "react"

import type { Header } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { columnLabel, isDataColumn, pinningOf, reorderColumn } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_ALIGN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { DATA_GRID_PINNED_CELL } from "~/src/modules/_core/constants/data-grid"
import { DROP_EFFECT } from "~/src/modules/_core/constants/drag-and-drop"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { acceptMove } from "~/src/lib/browser/drag-and-drop"

import { TableHead } from "~/src/presentation/components/shadcn/table"

import { DataGridColumnMenu } from "~/src/presentation/components/custom/data-grid/data-grid-column-menu"
import { DataGridHeadLabel } from "~/src/presentation/components/custom/data-grid/data-grid-head-label"
import { DataGridTableColumnResizer } from "~/src/presentation/components/custom/data-grid/data-grid-table-column-resizer"

const COLUMN_DRAG_TYPE = "application/x-data-grid-column"

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const

interface ColumnDragging {
  readonly dragged: string
  readonly setDragged: (columnId: string) => void
}

const NO_COLUMN = ""

export const DataGridHead = ({
  dragging,
  header,
}: {
  readonly dragging: ColumnDragging
  readonly header: Header<DataGridFeatures, DataGridRow>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.column")
  const {
    meta: { announce },
    table,
  } = useDataGridTable()
  const [isDropTarget, setIsDropTarget] = useState(false)
  const { column } = header
  const label = columnLabel(column)
  const pinning = pinningOf(column)
  const sorted = column.getIsSorted()
  const isMovable = isDataColumn(column.id)
  const isEnd = column.columnDef.meta?.align === DATA_GRID_ALIGN.END
  const draggedColumn = table.getAllLeafColumns().find(({ id }) => id === dragging.dragged)

  const acceptColumn = (event: DragEvent<HTMLTableCellElement>): void => {
    if (isMovable && draggedColumn && draggedColumn.id !== column.id && draggedColumn.getIsPinned() === column.getIsPinned()) {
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
        dragging.setDragged(NO_COLUMN)
      }}
      onDragEnter={acceptColumn}
      onDragLeave={() => {
        setIsDropTarget(false)
      }}
      onDragOver={acceptColumn}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = DROP_EFFECT.MOVE
        event.dataTransfer.setData(COLUMN_DRAG_TYPE, column.id)
        dragging.setDragged(column.id)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setIsDropTarget(false)
        dragging.setDragged(NO_COLUMN)
        if (draggedColumn) {
          announce(
            t(reorderColumn({ column: draggedColumn, table, target: column }), { column: columnLabel(draggedColumn), target: label }),
          )
        }
      }}
      {...(pinning.isPinned && DATA_GRID_PINNED_CELL)}
      style={pinning.style}
    >
      <div className={cn("flex min-w-0 items-center gap-1", { "flex-row-reverse": isEnd })}>
        <DataGridHeadLabel header={header} />
        {isMovable && <DataGridColumnMenu column={column} />}
      </div>
      {column.getCanResize() && <DataGridTableColumnResizer header={header} label={label} />}
    </TableHead>
  )
}
