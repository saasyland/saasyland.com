import type { JSX } from "react"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { DataGridBodyRow } from "~/src/presentation/components/custom/data-grid/data-grid-body-row"
import { DataGridTableSkeletonRows } from "~/src/presentation/components/custom/data-grid/data-grid-table-skeleton-rows"

const FIRST_BODY_ROW_INDEX = 2

export const DataGridTableBodyRows = (): JSX.Element => {
  const {
    meta: { isLoading },
    table,
  } = useDataGridTable()
  const { pageIndex, pageSize } = table.state.pagination

  if (isLoading) {
    return <DataGridTableSkeletonRows columns={table.getVisibleLeafColumns()} />
  }

  return (
    <>
      {table.getRowModel().rows.map((row, index) => (
        <DataGridBodyRow key={row.id} row={row} rowIndex={pageIndex * pageSize + index + FIRST_BODY_ROW_INDEX} />
      ))}
    </>
  )
}
