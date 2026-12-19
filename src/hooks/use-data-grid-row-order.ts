import { useState } from "react"

import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

interface RowOrder<TData> {
  readonly pageIndex: number
  readonly rows: readonly TData[]
  readonly source: readonly TData[]
}

export const useDataGridRowOrder = <TData extends DataGridRow>({
  pageIndex,
  rows,
}: {
  readonly pageIndex: number
  readonly rows: readonly TData[]
}) => {
  const [order, setOrder] = useState<RowOrder<TData>>()
  const [moving, setMoving] = useState(0)
  const [dragged, setDragged] = useState<TData>()
  const isMoved = order !== undefined && (order.source === rows || (moving > 0 && order.pageIndex === pageIndex))

  return {
    dragged,

    place: (moved: readonly TData[]) => {
      setOrder({ pageIndex, rows: moved, source: rows })
    },

    rows: isMoved ? order.rows : rows,
    setDragged,
    setMoving,
    setOrder,
  }
}
