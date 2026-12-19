import type { DragEvent, JSX } from "react"

import type { Row } from "@tanstack/react-table"

import { REORDER_COLUMN_ID, pinningOf } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_ALIGN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { DATA_GRID_PINNED_CELL } from "~/src/presentation/theme/data-grid"

import { cn } from "~/src/lib/cn"
import { acceptMove } from "~/src/lib/drag-and-drop"

import { TableCell, TableRow } from "~/src/presentation/components/shadcn/table"

import { DataGridRowHandle } from "~/src/presentation/components/custom/data-grid/data-grid-row-handle"

const SELECTED_ROW = { "data-state": "selected" } as const

export const DataGridBodyRow = ({
  index,
  row,
  rowIndex,
}: {
  readonly index: number
  readonly row: Row<DataGridFeatures, DataGridRow>
  readonly rowIndex: number
}): JSX.Element => {
  const {
    meta: { drag },
    table,
  } = useDataGridTable()

  return (
    <TableRow
      aria-rowindex={rowIndex}
      className={cn("group/row", { "opacity-40": drag.dragged === row.original })}
      {...(row.getIsSelected() && SELECTED_ROW)}
      onDragEnter={(event: DragEvent<HTMLTableRowElement>) => {
        if (drag.isDragging()) {
          acceptMove(event)
        }

        drag.onDragOver(row.original)
      }}
      onDragOver={(event: DragEvent<HTMLTableRowElement>) => {
        if (drag.isDragging()) {
          acceptMove(event)
        }
      }}
      onDrop={(event: DragEvent<HTMLTableRowElement>) => {
        event.preventDefault()
      }}
    >
      {row.getVisibleCells().map((cell) => {
        const pinning = pinningOf(cell.column)

        return (
          <TableCell
            className={cn(
              "truncate border-b border-b-border/70 text-sm group-last/row:border-b-0 group-data-[density=compact]/grid:py-1.5",
              pinning.className,
              {
                "px-1 py-1.5": cell.column.id === REORDER_COLUMN_ID,
                "text-right tabular-nums": cell.column.columnDef.meta?.align === DATA_GRID_ALIGN.END,
                "z-10 bg-card group-hover/row:bg-[color-mix(in_oklab,var(--muted)_45%,var(--card))] group-data-[state=selected]/row:bg-muted":
                  pinning.isPinned,
              },
            )}
            key={cell.id}
            {...(pinning.isPinned && DATA_GRID_PINNED_CELL)}
            style={pinning.style}
          >
            {cell.column.id === REORDER_COLUMN_ID && <DataGridRowHandle index={index} row={row.original} />}
            {cell.column.id !== REORDER_COLUMN_ID && <table.FlexRender cell={cell} />}
          </TableCell>
        )
      })}
    </TableRow>
  )
}
