import type { JSX } from "react"

import type { Column } from "@tanstack/react-table"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { isDataColumn, pinningOf } from "~/src/integrations/tanstack-table/table.columns"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"
import { TableCell, TableRow } from "~/src/presentation/components/shadcn/table"

const SKELETON_ROWS = Array.from({ length: PAGINATION.PAGE_SIZE.DEFAULT }, (_, index) => index)

export const DataGridTableSkeletonRows = <TData extends Table["row"]>({
  columns,
}: {
  readonly columns: readonly Column<Table["features"], TData>[]
}): JSX.Element[] =>
  SKELETON_ROWS.map((row) => (
    <TableRow className="hover:bg-transparent" key={row}>
      {columns.map((column) => {
        const pinning = pinningOf(column)

        return (
          <TableCell
            className={cn("border-b border-b-border/70 group-data-[density=compact]/grid:py-1.5", pinning.className, {
              "z-10 bg-card": pinning.isPinned,
            })}
            key={column.id}
            {...(pinning.isPinned && TABLE.PINNED_CELL)}
            style={pinning.style}
          >
            <Skeleton
              className={cn("h-lh scale-y-70", {
                "ml-auto size-7 scale-y-100 rounded-md": column.id === TABLE.ACTIONS_COLUMN_ID,
                "mx-auto size-4 scale-y-100 rounded-sm": column.id === TABLE.REORDER_COLUMN_ID,
                "size-4 scale-y-100 rounded-sm": column.id === TABLE.SELECT_COLUMN_ID,
                "w-3/4": isDataColumn(column.id),
              })}
            />
          </TableCell>
        )
      })}
    </TableRow>
  ))
