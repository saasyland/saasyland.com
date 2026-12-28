import { useRef, useState } from "react"

import type { PaginationState, Updater } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { ORDERING } from "~/src/modules/_core/constants/ordering"

import { attemptAsync } from "~/src/lib/errors/result"

const moveRow = <TData extends Table["row"]>({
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

export const useDataGridRowDrag = <TData extends Table["row"]>({
  announce,
  isEnabled,
  isServer,
  onPaginationChange,
  onReorder,
  pagination: { pageIndex, pageSize },
  rows,
  total,
}: {
  readonly announce: (message: string) => void
  readonly isEnabled: boolean
  readonly isServer: boolean
  readonly onPaginationChange: (updater: Updater<PaginationState>) => void
  readonly onReorder: ((move: Table<TData>["move"]) => Promise<unknown>) | undefined
  readonly pagination: PaginationState
  readonly rows: readonly TData[]
  readonly total: number
}): { readonly drag: Table<TData>["rowDrag"]; readonly rows: readonly TData[] } => {
  const t = useTranslations("components.custom.data-grid.rows")
  const draggedFrom = useRef(0)
  const draggedRow = useRef<TData>(undefined)
  const draggedRows = useRef<readonly TData[]>([])
  const [order, setOrder] = useState<{
    readonly pageIndex: number
    readonly rows: readonly TData[]
    readonly source: readonly TData[]
  }>()
  const [moving, setMoving] = useState(0)
  const [dragged, setDragged] = useState<TData>()
  const [followed, setFollowed] = useState<TData>()
  const isMoved = order?.source === rows || (moving > 0 && order?.pageIndex === pageIndex)
  const shownRows = isMoved ? order.rows : rows
  const start = pageIndex * pageSize
  const firstRow = isServer ? 0 : start

  const place = (moved: readonly TData[]): void => {
    setOrder({ pageIndex, rows: moved, source: rows })
  }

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
    setMoving((count) => count + 1)

    const moved = await attemptAsync(async () => {
      await onReorder?.({ offset, row })
    })

    setMoving((count) => count - 1)
    if (moved.ok) {
      return
    }

    setOrder(undefined)
  }

  return {
    drag: {
      dragged,
      followed,
      isDragging: () => Boolean(draggedRow.current),
      isEnabled,

      onDragEnd: ({ isDropped, row }) => {
        const from = draggedFrom.current
        const placed = draggedRows.current
        draggedRow.current = undefined
        setDragged(undefined)
        if (isDropped) {
          const index = placed.indexOf(row)
          if (index !== from) {
            void persist({ offset: index - from, position: start + index - firstRow + ORDERING.FIRST_POSITION, row })
          }

          return
        }

        place(moveRow({ index: from, row, rows: placed }))
      },

      onDragOver: (row) => {
        const picked = draggedRow.current
        if (!picked || picked === row) {
          return
        }

        draggedRows.current = moveRow({ index: shownRows.indexOf(row), row: picked, rows: draggedRows.current })
        place(draggedRows.current)
      },

      onDragStart: (row) => {
        draggedFrom.current = shownRows.indexOf(row)
        draggedRow.current = row
        draggedRows.current = shownRows
        setDragged(row)
      },

      onStep: ({ offset, row }) => {
        const index = shownRows.indexOf(row) + offset

        const position = start + index - firstRow + ORDERING.FIRST_POSITION
        if (position < ORDERING.FIRST_POSITION || position > total) {
          return
        }

        const target = Math.floor((position - ORDERING.FIRST_POSITION) / pageSize)
        place(moveRow({ index: Math.max(index, 0), row, rows: shownRows }))
        if (target !== pageIndex) {
          setFollowed(row)
          onPaginationChange({ pageIndex: target, pageSize })
        }

        void persist({ offset, position, row })
      },

      unfollow: () => {
        setFollowed(undefined)
      },
    },

    rows: shownRows,
  }
}
