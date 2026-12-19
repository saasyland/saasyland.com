import { type JSX, type PropsWithChildren, useCallback, useId, useState } from "react"

import { isDataColumn } from "~/src/integrations/tanstack-table/table.columns"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { cn } from "~/src/lib/cn"
import { narrowGridRule, pinningMinWidth } from "~/src/lib/data-grid-pinning"

import { Table, TableBody, TableContainer, TableHeader, TableRow } from "~/src/presentation/components/shadcn/table"

import { DataGridBodyRow } from "~/src/presentation/components/custom/data-grid/data-grid-body-row"
import { DataGridHead } from "~/src/presentation/components/custom/data-grid/data-grid-head"
import { DataGridTableSkeletonRows } from "~/src/presentation/components/custom/data-grid/data-grid-table-skeleton-rows"

const HEADER_ROW_INDEX = 1

const FIRST_BODY_ROW_INDEX = 2

export const DataGridTable = ({ children, onWidth }: PropsWithChildren<{ readonly onWidth: (width: number) => void }>): JSX.Element => {
  const {
    meta: { density, isLoading, isRefreshing, label },
    table,
  } = useDataGridTable()
  const [dragged, setDragged] = useState<string>()
  const columns = table.getVisibleLeafColumns()
  const { rows } = table.getRowModel()
  const { pageIndex, pageSize } = table.state.pagination
  const stretched = columns.findLast((column) => isDataColumn(column.id))
  const gridId = useId()
  const minWidth = pinningMinWidth({ end: table.getEndTotalSize(), start: table.getStartTotalSize(), total: table.getTotalSize() })

  const observeWidth = useCallback(
    (scroller: HTMLDivElement) => {
      const observer = new ResizeObserver((entries) => {
        for (const { contentRect } of entries) {
          onWidth(contentRect.width)
        }
      })
      observer.observe(scroller)

      return () => {
        observer.disconnect()
      }
    },
    [onWidth],
  )

  return (
    <TableContainer
      ref={observeWidth}
      className="group/grid grid-scroller @container/grid max-h-[max(24rem,calc(100dvh-16rem))] overflow-auto overscroll-x-contain"
      data-density={density}
      data-grid-id={gridId}
    >
      <style>{narrowGridRule({ gridId, minWidth })}</style>
      <Table
        aria-busy={isLoading || isRefreshing}
        aria-label={label}
        aria-rowcount={table.getRowCount() + HEADER_ROW_INDEX}
        className="table-fixed border-separate border-spacing-0"
        style={{ width: `max(100%, ${String(table.getTotalSize())}px)` }}
      >
        <colgroup>
          {columns.map((column) => (
            <col key={column.id} {...(column !== stretched && { style: { width: column.getSize() } })} />
          ))}
        </colgroup>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow aria-rowindex={HEADER_ROW_INDEX} className="hover:bg-transparent" key={group.id}>
              {group.headers.map((header) => (
                <DataGridHead dragging={{ dragged, setDragged }} header={header} key={header.id} />
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className={cn("transition-opacity duration-200", { "opacity-60": isRefreshing })}>
          {isLoading && <DataGridTableSkeletonRows columns={columns} />}
          {!isLoading &&
            rows.map((row, index) => (
              <DataGridBodyRow index={index} key={row.id} row={row} rowIndex={pageIndex * pageSize + index + FIRST_BODY_ROW_INDEX} />
            ))}
        </TableBody>
      </Table>
      {!isLoading && rows.length === 0 && children}
    </TableContainer>
  )
}
