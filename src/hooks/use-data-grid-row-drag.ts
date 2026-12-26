import { useRef } from "react"

import type { PaginationState, Updater } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { DataGridMove, DataGridRow, DataGridRowDrag } from "~/src/integrations/tanstack-table/table.types"

import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"

import type { useDataGridRowOrder } from "~/src/hooks/use-data-grid-row-order"

import { attemptAsync } from "~/src/lib/errors/result"

const moveRow = <TData extends DataGridRow>({
  index,
  row,
  rows,
}: {
  readonly index: number
  readonly row: TData
  readonly rows: readonly TData[]
}): TData[] => {
  const rest = rows.filter((entry) => entry !== row)

  return [...rest.slice(0, index), row, ...rest.slice(index)]
}

export const useDataGridRowDrag = <TData extends DataGridRow>({
  announce,
  isEnabled,
  isServer,
  onPaginationChange,
  onReorder,
  order,
  pagination: { pageIndex, pageSize },
  total,
}: {
  readonly announce: (message: string) => void
  readonly isEnabled: boolean
  readonly isServer: boolean
  readonly onPaginationChange: (updater: Updater<PaginationState>) => void
  readonly onReorder: ((move: DataGridMove<TData>) => Promise<unknown>) | undefined
  readonly order: ReturnType<typeof useDataGridRowOrder<TData>>
  readonly pagination: PaginationState
  readonly total: number
}): DataGridRowDrag<TData> => {
  const t = useTranslations("components.custom.data-grid.rows")
  const draggedFrom = useRef(0)
  const draggedRow = useRef<TData>(undefined)
  const draggedRows = useRef<readonly TData[]>([])
  const start = pageIndex * pageSize
  const firstRow = isServer ? 0 : start

  const persist = async ({
    offset,
    position,
    row,
  }: {
    readonly offset: number
    readonly position: number
    readonly row: TData
  }): Promise<void> => {
    announce(t("moved", { position, total }))
    order.setMoving((count) => count + 1)

    const moved = await attemptAsync(async () => {
      await onReorder?.({ offset, row })
    })

    order.setMoving((count) => count - 1)
    if (moved.ok) {
      return
    }

    order.setOrder(undefined)
  }

  return {
    dragged: order.dragged,
    isDragging: () => Boolean(draggedRow.current),
    isEnabled,

    onDragEnd: ({ isDropped, row }) => {
      const from = draggedFrom.current
      const rows = draggedRows.current
      draggedRow.current = undefined
      order.setDragged(undefined)
      if (isDropped) {
        const index = rows.indexOf(row)
        if (index !== from) {
          void persist({ offset: index - from, position: start + index - firstRow + FIRST_POSITION, row })
        }

        return
      }

      order.place(moveRow({ index: from, row, rows }))
    },

    onDragOver: (row) => {
      const dragged = draggedRow.current
      if (!dragged || dragged === row) {
        return
      }

      draggedRows.current = moveRow({ index: order.rows.indexOf(row), row: dragged, rows: draggedRows.current })
      order.place(draggedRows.current)
    },

    onDragStart: (row) => {
      draggedFrom.current = order.rows.indexOf(row)
      draggedRow.current = row
      draggedRows.current = order.rows
      order.setDragged(row)
    },

    onStep: ({ offset, row }) => {
      const index = order.rows.indexOf(row) + offset

      const position = start + index - firstRow + FIRST_POSITION
      if (position < FIRST_POSITION || position > total) {
        return
      }

      const target = Math.floor((position - FIRST_POSITION) / pageSize)
      order.place(moveRow({ index: Math.max(index, 0), row, rows: order.rows }))
      if (target !== pageIndex) {
        onPaginationChange({ pageIndex: target, pageSize })
      }

      void persist({ offset, position, row })
    },
  }
}
